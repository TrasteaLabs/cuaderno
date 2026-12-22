import { Icon } from '../../ui/icons/Icon'
import { useEffect, useRef, useState } from 'react'
import { useChild } from '../child'
import { useServices } from '../services'
import { useNav, useParams, useScreenActive } from '../router'
import { useBackHandler } from '../../ui/back'
import { useLayer } from '../../ui/layers'
import { useFeedback } from '../../ui/feedback'
import { useFileUrl, useFiles } from '../../ui/photos'
import { haptic } from '../../native/haptics'
import { today } from '../../domain/dates'
import { monthRange } from '../../domain/memories'
import type { Entry } from '../../domain/types'
import { saveToGallery } from '../../native/media'
import { attachGeo } from './geo'
import { dailyCover, dailyDays, dateOfDay } from '../../domain/daily'
import { galleryName } from '../../ui/photos'
import { ARCHIVE, saveEncoded } from '../../store/media'
import { encodeImage, type Encoded } from '../../store/imageEncode'
import { META_AUTHOR } from './parts'
import { photoReceiver } from './cameraReturn'
import { photoTitle } from './photoTitle'
import { to } from '../../domain/paths'

/** Cuánto tiene que dar imagen la cámara para contar como arrancada (los reintentos vuelven a cero). */
const LIVED_MS = 5000
/** Espera antes de pedir otra vez una cámara ocupada. */
const BUSY_RETRY_MS = 400

/** Proporción del encuadre (retrato 3:4), la misma de la foto del mes en la app. */
const RATIO = 3 / 4

/** Ancho que se pide al sensor: de sobra para los 2560 px del archivo, sin llegar a los 50 MP. */
const PHOTO_WIDTH = 4096

/**
 * Formato del vídeo: 4:3, el del sensor entero. En 16:9 (y sobre todo en 4K) muchos móviles recortan
 * el sensor y, al pasar a retrato 3:4, la imagen salía con demasiado zoom. En vertical, Android
 * entrega este formato girado: 3:4, justo el recuadro.
 */
const FORMAT = { aspectRatio: { ideal: 4 / 3 }, width: { ideal: 2560 }, height: { ideal: 1920 } }

/**
 * La cámara trasera principal, si el navegador ha abierto otra. En Android se llaman «camera2 N,
 * facing back»; la principal es la de número más bajo. null si ya es esa o no se sabe.
 */
async function mainBackCamera(s: MediaStream): Promise<string | null> {
  try {
    const current = s.getVideoTracks()[0]?.getSettings().deviceId
    const back = (await navigator.mediaDevices.enumerateDevices())
      .filter((d) => d.kind === 'videoinput' && /back|trasera|environment/i.test(d.label))
      .map((d) => ({ id: d.deviceId, n: Number(/camera2 (\d+)/.exec(d.label)?.[1] ?? NaN) }))
      .filter((d) => !Number.isNaN(d.n))
      .sort((a, b) => a.n - b.n)
    return back.length > 1 && back[0].id !== current ? back[0].id : null
  } catch {
    return null
  }
}

/**
 * Las cámaras traseras, en el orden de Android. En algunos móviles (un OPPO con ColorOS) el
 * navegador abre el teleobjetivo y su nombre no dice cuál es cuál: se deja elegir el objetivo y se
 * recuerda en este móvil (R-19).
 */
async function backCameras(): Promise<string[]> {
  try {
    const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && !/front|frontal|user/i.test(d.label))
    const num = (l: string) => Number(/camera2 (\d+)/.exec(l)?.[1] ?? NaN)
    return all.sort((a, b) => (num(a.label) || 0) - (num(b.label) || 0)).map((d) => d.deviceId)
  } catch {
    return []
  }
}

const LENS_KEY = 'cuaderno.camera.lens'
const savedLens = () => {
  try {
    return localStorage.getItem(LENS_KEY)
  } catch {
    return null
  }
}
const saveLens = (id: string) => {
  try {
    localStorage.setItem(LENS_KEY, id)
  } catch {
    // Sin almacenamiento, se elige cada vez.
  }
}

type ZoomCaps = { min: number; max: number }
const zoomCaps = (s: MediaStream) => ((s.getVideoTracks()[0]?.getCapabilities?.() as (MediaTrackCapabilities & { zoom?: ZoomCaps }) | undefined)?.zoom ?? null)

/** Pone el zoom (1× de partida, o el mínimo si es mayor). Devuelve el que queda, o null si no se puede elegir. */
async function setZoom(s: MediaStream, want = 1): Promise<number | null> {
  const caps = zoomCaps(s)
  if (!caps) return null
  const z = Math.min(caps.max, Math.max(caps.min, want))
  try {
    await s.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: z } as MediaTrackConstraintSet] })
    return z
  } catch {
    return null
  }
}

/** Datos de la cámara, para saber por qué sale ampliada en un móvil concreto (se ven manteniendo pulsado el recuadro). */
async function cameraInfo(s: MediaStream | null, v: HTMLVideoElement | null): Promise<string> {
  const t = s?.getVideoTracks()[0]
  if (!t) return 'Sin cámara abierta'
  const st = t.getSettings() as MediaTrackSettings & { zoom?: number }
  const caps = zoomCaps(s!)
  const backs = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'videoinput').map((d) => d.label || '¿?')
  type Caps = { imageWidth?: { max?: number }; imageHeight?: { max?: number } }
  const IC = (window as unknown as { ImageCapture?: new (t: MediaStreamTrack) => { getPhotoCapabilities(): Promise<Caps> } }).ImageCapture
  let photo: Caps | null
  try {
    photo = IC ? await new IC(t).getPhotoCapabilities() : null
  } catch {
    photo = null
  }
  return [
    t.label,
    `vídeo ${v?.videoWidth ?? st.width}×${v?.videoHeight ?? st.height}`,
    caps ? `zoom ${st.zoom ?? '?'} (de ${caps.min} a ${caps.max})` : 'zoom fijo',
    photo?.imageWidth?.max ? `foto hasta ${photo.imageWidth.max}×${photo.imageHeight?.max ?? '?'}` : 'sin foto a resolución completa',
    `cámaras: ${backs.join(' / ')}`,
  ].join(' · ')
}

/**
 * La foto del mes con el encuadre del mes anterior (D32, M8): la cámara dentro de la app, con la
 * foto anterior superpuesta y semitransparente. Lo que se ve en el recuadro es lo que se guarda.
 * Con `?dia=n`, la foto del día de su primer mes (U3-05), con la del día anterior encima.
 */
export function CameraScreen() {
  const child = useChild()
  const nav = useNav()
  const params = useParams()
  const services = useServices()
  const { toast } = useFeedback()
  const n = Number(params.mes ?? 0)
  const dia = params.dia != null ? Number(params.dia) : null
  const what = photoTitle(n, dia)
  const toForm = () => (params.formulario ? photoReceiver() : null)
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [error, setError] = useState<string | null>(null)
  const [guide, setGuide] = useState(35)
  const [shot, setShot] = useState<{ img: Encoded; original: Blob | null } | null>(null)
  const taking = useRef(false)
  const [shotUrl, setShotUrl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [prev, setPrev] = useState<{ fileId: string; label: string } | null>(null)
  const [existing, setExisting] = useState<Entry<'monthly'> | null>(null)
  const [existingDay, setExistingDay] = useState<Entry<'daily'> | null>(null)
  // Si la cámara deja abrir más que 1× (el gran angular), se ofrece como en la cámara del móvil.
  const [zoom, setZoomState] = useState<{ value: number; min: number } | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [lenses, setLenses] = useState<string[]>([])
  const [lens, setLens] = useState<string | null>(null)
  const [activeLens, setActiveLens] = useState<string | null>(null)
  const hold = useRef<number | null>(null)
  // La cámara solo se tiene mientras la pantalla está delante: al salir con «atrás» se suelta ya, sin esperar a que
  // acabe de bajar, y se vuelve a pedir al volver (encargo 003). `restart` la pide otra vez si Android la ha cortado.
  const active = useScreenActive()
  const [restart, setRestart] = useState(0)
  const retries = useRef(0)

  useBackHandler(true, () => nav.back())
  const root = useRef<HTMLDivElement>(null)
  useLayer(true, [root], () => nav.back())

  // La foto de guía: la del mes (o el día) anterior más cercano que tenga foto.
  useEffect(() => {
    if (dia != null) {
      void services.store.list<'daily'>({ types: ['daily'], childId: child.id }).then((all) => {
        const days = dailyDays(all)
        setExistingDay(days.get(dia) ?? null)
        const before = [...days.values()].filter((d) => d.data.day < dia).sort((a, b) => b.data.day - a.data.day)[0]
        if (before) setPrev({ fileId: dailyCover(before)!, label: `Foto del día ${before.data.day}` })
      })
      return
    }
    void services.store.list<'monthly'>({ types: ['monthly'], childId: child.id }).then((all) => {
      setExisting(all.find((m) => m.data.month === n) ?? null)
      const before = all.filter((m) => m.data.month < n && m.data.files.length).sort((a, b) => b.data.month - a.data.month)[0]
      if (before) setPrev({ fileId: before.data.coverFileId && before.data.files.includes(before.data.coverFileId) ? before.data.coverFileId : before.data.files[0], label: photoTitle(before.data.month, null) })
    })
  }, [services.store, child.id, n, dia])
  const { data: prevMeta } = useFiles(prev ? [prev.fileId] : [])
  const prevUrl = useFileUrl(prevMeta?.[0], true)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    setError(null)
    const fail = () => setError('No se puede abrir la cámara. Revisad su permiso en los ajustes del móvil.')
    // Cortada por Android (la app al fondo, otra app con la cámara): se pide otra vez, hasta tres veces seguidas. Una
    // cámara que ha dado imagen unos segundos cuenta como arrancada: el siguiente corte empieza de cero.
    let shownAt = 0
    const again = () => {
      if (cancelled) return
      if (shownAt && performance.now() - shownAt > LIVED_MS) retries.current = 0
      if (retries.current >= 3) return setError('La cámara se ha cortado. Cerrad la cámara y volved a abrirla; si sigue, cerrad la app.')
      retries.current++
      setRestart((r) => r + 1)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible' && stream.current?.getVideoTracks()[0]?.readyState === 'ended') again()
    }
    document.addEventListener('visibilitychange', onVisible)
    const show = (s: MediaStream) => {
      stream.current = s
      shownAt = performance.now()
      s.getVideoTracks()[0]?.addEventListener('ended', () => document.visibilityState === 'visible' && again())
      setActiveLens(s.getVideoTracks()[0]?.getSettings().deviceId ?? null)
      if (video.current) {
        video.current.srcObject = s
        void video.current.play().catch(() => undefined)
      }
    }
    void (async () => {
      if (!navigator.mediaDevices) return setError('Este móvil no deja usar la cámara desde la app.')
      try {
        let s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, ...FORMAT }, audio: false })
        if (facing === 'environment') {
          // El objetivo elegido (o el recordado); si no, la principal según el nombre.
          const backs = await backCameras()
          if (!cancelled) setLenses(backs.length > 1 ? backs : [])
          const want = lens ?? (backs.includes(savedLens() ?? '') ? savedLens() : null) ?? (await mainBackCamera(s))
          if (want && want !== s.getVideoTracks()[0]?.getSettings().deviceId) {
            s.getTracks().forEach((t) => t.stop())
            s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: want }, ...FORMAT }, audio: false })
          }
        }
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        const z = await setZoom(s, 1)
        const caps = zoomCaps(s)
        setZoomState(z != null && caps && caps.min < 0.95 ? { value: z, min: caps.min } : null)
        show(s)
      } catch (e) {
        console.error(e)
        if (cancelled) return
        // Al volver, la cámara puede seguir ocupada un momento (la soltaba la pantalla que salía): se pide otra vez.
        if (e instanceof DOMException && e.name === 'NotReadableError' && retries.current < 3) {
          retries.current++
          window.setTimeout(() => !cancelled && setRestart((r) => r + 1), BUSY_RETRY_MS)
          return
        }
        fail()
      }
    })()
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      stream.current?.getTracks().forEach((t) => t.stop())
      stream.current = null
    }
  }, [facing, lens, active, restart])

  // Al volver a la pantalla, los intentos empiezan de cero.
  useEffect(() => {
    if (active) retries.current = 0
  }, [active])

  useEffect(() => () => void (shotUrl && URL.revokeObjectURL(shotUrl)), [shotUrl])

  // Al «Repetir», el vídeo vuelve a montarse: hay que darle otra vez la cámara, o se queda en negro.
  useEffect(() => {
    const v = video.current
    if (shotUrl || !v || !stream.current || v.srcObject === stream.current) return
    v.srcObject = stream.current
    void v.play().catch(() => undefined)
  }, [shotUrl])

  async function take() {
    const v = video.current
    const track = stream.current?.getVideoTracks()[0]
    if (!v || !track || taking.current) return
    taking.current = true
    haptic('medium')
    try {
      let source: ImageBitmap | null = null
      let original: Blob | null = null
      let sw = v.videoWidth
      let sh = v.videoHeight
      // Con ImageCapture, la foto sale del sensor; si no, el fotograma del vídeo. Se queda con lo que
      // tenga más resolución (algunos móviles devuelven una foto pequeña). No hace falta la de 50 MP:
      // se guarda a 2560 px, así que se pide algo más que eso y se ahorran segundos (R-31).
      type Capture = { takePhoto(o?: { imageWidth?: number }): Promise<Blob>; getPhotoCapabilities?(): Promise<{ imageWidth?: { min?: number; max?: number } }> }
      const IC = (window as unknown as { ImageCapture?: new (t: MediaStreamTrack) => Capture }).ImageCapture
      if (IC) {
        try {
          const ic = new IC(track)
          const caps = await ic.getPhotoCapabilities?.().catch(() => null)
          const max = caps?.imageWidth?.max
          const want = max ? Math.max(caps?.imageWidth?.min ?? 0, Math.min(max, PHOTO_WIDTH)) : undefined
          const blob = await ic.takePhoto(want ? { imageWidth: want } : undefined).catch(() => ic.takePhoto(max ? { imageWidth: max } : undefined))
          const bmp = await createImageBitmap(blob)
          // Solo si es lo mismo que se ve (misma orientación y proporción): una foto girada o en otro
          // formato, recortada a 3:4, saldría más ampliada que la vista previa.
          const same = Math.abs(bmp.width / bmp.height - sw / sh) < 0.05
          if (same && bmp.width * bmp.height > sw * sh) {
            source = bmp
            original = blob
            sw = bmp.width
            sh = bmp.height
          } else bmp.close()
        } catch {
          source = null
        }
      }
      if (!source) source = await createImageBitmap(v)
      // Recorte central 3:4, el mismo que se ve en el recuadro.
      let cw = sw
      let ch = Math.round(sw / RATIO)
      if (ch > sh) {
        ch = sh
        cw = Math.round(sh * RATIO)
      }
      const img = await encodeImage({ source, crop: { x: (sw - cw) / 2, y: (sh - ch) / 2, w: cw, h: ch }, mirror: facing === 'user', ...ARCHIVE })
      setShot({ img, original })
      setShotUrl(URL.createObjectURL(img.fullBlob))
    } catch (e) {
      console.error(e)
      toast('No se pudo hacer la foto')
    } finally {
      taking.current = false
    }
  }

  async function keep() {
    if (!shot || saving) return
    setSaving(true)
    try {
      // La fecha cae siempre dentro de su mes (una foto atrasada no se cuela en otro mes ni en otro libro);
      // la del día, en su día.
      const range = monthRange(child.data.birthDate, n)
      const now = today()
      const date = dia != null ? dateOfDay(child.data.birthDate, dia) : now < range.from ? range.from : now > range.to ? range.to : now
      // Ya está preparada al hacerla: solo queda escribirla.
      const meta = await saveEncoded(services.store, services.files, shot.img, { name: dia != null ? `dia-${dia}-${date}.jpg` : `mes-${n}-${date}.jpg`, takenAt: new Date().toISOString() })
      // También a la galería del móvil (D36): una foto hecha en la app no depende solo de ella. La
      // del sensor entera, si la hay (sin recortar); si no, la que se guarda.
      void saveToGallery(services.files, shot.original ?? shot.img.fullBlob, galleryName({ name: 'foto.jpg', type: 'image/jpeg' }))
      const give = toForm()
      if (give) {
        give(meta.id)
        haptic()
        nav.back()
        return
      }
      const author = (await services.store.getMeta(META_AUTHOR)) ?? undefined
      let id: string
      if (dia != null) {
        if (existingDay) {
          await services.store.update<'daily'>(existingDay.id, { data: { ...existingDay.data, files: [...existingDay.data.files, meta.id], coverFileId: meta.id } })
          id = existingDay.id
        } else {
          id = (await services.store.create({ type: 'daily', childId: child.id, date, data: { day: dia, files: [meta.id], ...(author ? { author } : {}) } })).id
        }
      } else if (existing) {
        const updated = await services.store.update<'monthly'>(existing.id, { data: { ...existing.data, files: [...existing.data.files, meta.id], coverFileId: meta.id } })
        id = updated.id
      } else {
        const created = await services.store.create({ type: 'monthly', childId: child.id, date, data: { month: n, files: [meta.id], ...(author ? { author } : {}) } })
        id = created.id
      }
      // Dónde se hizo (D35): la foto del mes también lo guarda.
      void attachGeo(services.store, id, { type: dia != null ? 'daily' : 'monthly', date, data: { files: [meta.id] } }, true)
      haptic()
      nav.back()
      toast(`Guardada la ${what.replace(/^Foto/, 'foto')}`, { label: 'Ver', opens: true, run: () => nav.push(to.entry(id)) })
    } catch (e) {
      console.error(e)
      toast('No se pudo guardar la foto')
      setSaving(false)
    }
  }

  return (
    <div ref={root} className="camera" data-night="" role="dialog" aria-modal="true" aria-label={what}>
      <div className="camera__bar">
        <button className="camera__icon" onClick={() => nav.back()} aria-label="Cerrar la cámara">
          <Icon name="close" size="lg" />
        </button>
        <span className="camera__title">{what}</span>
        <button className="camera__icon" onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))} aria-label="Cambiar de cámara" disabled={!!shot}>
          <Icon name="cameraswitch" size="lg" />
        </button>
      </div>

      <div
        className="camera__frame"
        onPointerDown={() => {
          hold.current = window.setTimeout(() => void cameraInfo(stream.current, video.current).then(setInfo, (e: unknown) => setInfo(`Sin datos: ${String(e)}`)), 900)
        }}
        onPointerUp={() => hold.current != null && clearTimeout(hold.current)}
        onPointerLeave={() => hold.current != null && clearTimeout(hold.current)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {shotUrl ? (
          <img src={shotUrl} alt="La foto que acabáis de hacer" className="camera__media" />
        ) : (
          <>
            <video ref={video} className={`camera__media ${facing === 'user' ? 'is-mirror' : ''}`} playsInline muted aria-hidden />
            {prevUrl && <img src={prevUrl} alt="" className="camera__guide" style={{ opacity: guide / 100 }} aria-hidden />}
          </>
        )}
        {error && <p className="camera__error">{error}</p>}
        {!shot && facing === 'environment' && lenses.length > 1 && (
          <div className="camera__lenses" role="group" aria-label="Objetivo">
            {lenses.map((id, i) => {
              const on = activeLens === id
              return (
                <button
                  key={id}
                  className={on ? 'is-on' : ''}
                  aria-pressed={on}
                  aria-label={`Objetivo ${i + 1}`}
                  onClick={() => {
                    saveLens(id)
                    setLens(id)
                  }}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
        )}
        {!shot && zoom && (
          <div className="camera__zoom" role="group" aria-label="Zoom">
            {[zoom.min, 1].map((z) => (
              <button
                key={z}
                className={Math.abs(zoom.value - z) < 0.01 ? 'is-on' : ''}
                aria-pressed={Math.abs(zoom.value - z) < 0.01}
                onClick={() => void (stream.current && setZoom(stream.current, z).then((v) => v != null && setZoomState({ ...zoom, value: v })))}
              >
                {`${String(Math.round(z * 10) / 10).replace('.', ',')}×`}
              </button>
            ))}
          </div>
        )}
        {info && (
          <button className="camera__info" onClick={() => setInfo(null)}>
            {info}
          </button>
        )}
      </div>

      {!shot && prev && !error && (
        <label className="camera__slider">
          <span>{prev.label}</span>
          <input type="range" min={0} max={70} value={guide} onChange={(e) => setGuide(Number(e.target.value))} aria-label="Transparencia de la foto anterior" />
        </label>
      )}

      <div className="camera__actions">
        {shot ? (
          <>
            <button
              className="btn camera__secondary"
              onClick={() => {
                setShot(null)
                setShotUrl(null)
              }}
              disabled={saving}
            >
              Repetir
            </button>
            <button className="btn btn--primary" onClick={() => void keep()} disabled={saving}>
              Usar esta foto
            </button>
          </>
        ) : error ? (
          <button className="btn btn--primary" onClick={() => (toForm() ? nav.back() : nav.replace(dia != null ? to.create('daily', { day: dia }) : to.create('monthly', { month: n })))}>
            Usar la cámara del móvil
          </button>
        ) : (
          <button className="camera__shutter" onClick={() => void take()} aria-label="Hacer la foto" />
        )}
      </div>
    </div>
  )
}
