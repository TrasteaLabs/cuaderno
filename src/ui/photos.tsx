import { Icon } from './icons/Icon'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useAskBeforeLeaving } from '../app/leaving'
import { useScreenActive } from '../app/router'
import { useLive, useServices } from '../app/services'
import type { FileMeta } from '../domain/types'
import { mediaPath, NotHereYet, thumbPath, THUMB_STANDIN } from '../store/files'
import { importFile, isAudio, isImage, isVideo, MediaTooLongError, type Clip } from '../store/media'
import { useFeedback } from './feedback'
import { CropSheet } from './CropSheet'
import { VideoTrimSheet } from './VideoTrimSheet'
import { saveToGallery } from '../native/media'
import { openPicker } from './filePicker'

/**
 * Lo ya leído de las fotos, en memoria (D63): la dirección de cada archivo, sus datos y qué imágenes ya
 * están decodificadas. Así una foto vista (o preparada de antemano, al lado de la que se mira) se pinta
 * al instante, sin hueco ni fundido.
 */
const urlCache = new Map<string, string>()
const metaCache = new Map<string, FileMeta>()
const decoded = new Set<string>()

function sourceOf(file: FileMeta, full: boolean): { path: string; mime: string } | null {
  if (isImage(file)) return { path: !full && file.hasThumb ? thumbPath(file.id) : mediaPath(file.id, file.ext), mime: 'image/jpeg' }
  if (isVideo(file) || isAudio(file)) {
    if (full) return { path: mediaPath(file.id, file.ext), mime: file.mime }
    if (file.hasThumb) return { path: thumbPath(file.id), mime: 'image/jpeg' }
  }
  return null
}

/** URL de la miniatura (o del archivo completo) de un archivo. Los vídeos tienen miniatura propia. */
export function useFileUrl(file: FileMeta | null | undefined, full = false): string | null {
  const { files } = useServices()
  const src = file ? sourceOf(file, full) : null
  const [url, setUrl] = useState<string | null>(() => (src ? (urlCache.get(src.path) ?? null) : null))
  useEffect(() => {
    let cancelled = false
    if (!src) return setUrl(null)
    const known = urlCache.get(src.path)
    if (known) return setUrl(known)
    setUrl(null)
    files.url(src.path, src.mime).then(
      (u) => {
        // La miniatura que hace de grande mientras falta el original (D112) no se guarda: la próxima vez, el original.
        if (!u.endsWith(THUMB_STANDIN)) urlCache.set(src.path, u)
        if (!cancelled) setUrl(u)
      },
      () => undefined,
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- src es un objeto nuevo en cada render; lo que cuenta es su ruta
  }, [src?.path, files])
  return url
}

export function useFiles(ids: string[]) {
  const live = useLive(({ store }) => store.getFiles(ids), [ids.join(',')], ['file'])
  useEffect(() => {
    for (const f of live.data ?? []) metaCache.set(f.id, f)
  }, [live.data])
  if (live.data === undefined && ids.length && ids.every((id) => metaCache.has(id))) return { ...live, data: ids.map((id) => metaCache.get(id)!) }
  return live
}

/**
 * Prepara las fotos de un registro antes de abrirlo (el de al lado, al deslizar): lee sus datos, su
 * dirección y las decodifica, para que lleguen ya pintadas.
 */
export async function prefetchPhotos(services: ReturnType<typeof useServices>, ids: string[]) {
  const metas = await services.store.getFiles(ids)
  for (const f of metas) metaCache.set(f.id, f)
  // Como las pinta el registro (`EntryPhotos`): solo las imágenes, y en grande si es una sola.
  const images = metas.filter(isImage)
  await Promise.all(
    images.slice(0, 4).map(async (f) => {
      const src = sourceOf(f, images.length === 1)
      if (!src) return
      const url = urlCache.get(src.path) ?? (await services.files.url(src.path, src.mime))
      if (!url.endsWith(THUMB_STANDIN)) urlCache.set(src.path, url)
      if (decoded.has(url)) return
      const img = new Image()
      img.src = url
      await img.decode().then(() => decoded.add(url), () => undefined)
    }),
  )
}

const durations = new Map<string, number>()

/** Duración de un vídeo o un audio, leída del propio archivo la primera vez (no se guarda en la base). */
export function mediaDuration(files: ReturnType<typeof useServices>['files'], file: FileMeta): Promise<number | null> {
  const known = durations.get(file.id)
  if (known != null) return Promise.resolve(known)
  return new Promise((resolve) => {
    const el = document.createElement(isVideo(file) ? 'video' : 'audio')
    el.preload = 'metadata'
    const finish = (v: number | null) => {
      if (v != null) durations.set(file.id, v)
      el.removeAttribute('src')
      resolve(v)
    }
    el.onloadedmetadata = () => {
      const v = el.duration
      if (Number.isFinite(v)) return finish(v)
      // Los audios grabados en el WebView (webm) no traen la duración: hay que buscar el final.
      el.currentTime = 1e7
      el.ontimeupdate = () => {
        el.ontimeupdate = null
        finish(Number.isFinite(el.duration) ? el.duration : null)
      }
    }
    el.onerror = () => finish(null)
    // Solo si está en el móvil: no se baja un vídeo de Drive para saber cuánto dura (D40).
    files.exists(mediaPath(file.id, file.ext)).then((here) => (here ? files.url(mediaPath(file.id, file.ext), file.mime) : Promise.reject(new Error('Solo en Drive')))).then(
      (u) => (el.src = u),
      () => finish(null),
    )
  })
}

export function useMediaDuration(file: FileMeta | null | undefined): number | null {
  const { files } = useServices()
  const [d, setD] = useState<number | null>(file ? (durations.get(file.id) ?? null) : null)
  useEffect(() => {
    if (!file || !(isVideo(file) || isAudio(file))) return
    let cancelled = false
    void mediaDuration(files, file).then((v) => !cancelled && setD(v))
    return () => {
      cancelled = true
    }
  }, [file, files])
  return d
}

/** «0:24», «1:05». */
export function formatClock(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) return ''
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Foto recortada a un tamaño. Muestra un fondo mientras carga. Los vídeos llevan su duración. */
export function Photo({ file, full = false, style, className, alt = '' }: { file: FileMeta | null | undefined; full?: boolean; style?: CSSProperties; className?: string; alt?: string }) {
  const url = useFileUrl(file, full && !!file && isImage(file))
  const video = !!file && isVideo(file)
  return (
    <div className={`photo ${className ?? ''}`} style={style} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
      {url ? (
        // Si ya estaba decodificada, sin fundido: se pinta tal cual (D63).
        <img src={url} alt="" loading="lazy" decoding="async" draggable={false} className={decoded.has(url) ? 'is-ready' : undefined} onLoad={() => decoded.add(url)} />
      ) : file && !isImage(file) && !video ? (
        <DocGlyph file={file} />
      ) : null}
      {video && <VideoBadge file={file} />}
    </div>
  )
}

function VideoBadge({ file }: { file: FileMeta }) {
  const d = useMediaDuration(file)
  return (
    <span className="media-badge" aria-hidden>
      <Icon name="play_arrow" size="sm" filled />
      {formatClock(d)}
    </span>
  )
}

function DocGlyph({ file }: { file: FileMeta }) {
  if (isAudio(file)) {
    return (
      <div className="doc-glyph">
        <Icon name="mic" size="xl" />
        <span>Audio</span>
      </div>
    )
  }
  return (
    <div className="doc-glyph">
      {file.mime === 'application/pdf' ? <Icon name="picture_as_pdf" size="xl" /> : <Icon name="draft" size="xl" />}
      <span className="doc-glyph__name">{file.name}</span>
    </div>
  )
}

const WAVE_BARS = 48
const waves = new Map<string, number[]>()

/** La onda de una grabación: el volumen de cada trozo, de 0 a 1. Se calcula una vez por archivo. */
function useWave(file: FileMeta): number[] | null {
  const { files } = useServices()
  const [wave, setWave] = useState<number[] | null>(waves.get(file.id) ?? null)
  useEffect(() => {
    if (waves.has(file.id)) return
    let cancelled = false
    void (async () => {
      try {
        const bytes = await files.readBytes(mediaPath(file.id, file.ext))
        const ctx = new OfflineAudioContext(1, 1, 8000)
        const buf = await ctx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)
        const data = buf.getChannelData(0)
        const step = Math.max(1, Math.floor(data.length / WAVE_BARS))
        const rms = Array.from({ length: WAVE_BARS }, (_, i) => {
          let sum = 0
          for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j++) sum += data[j] * data[j]
          return Math.sqrt(sum / step)
        })
        const max = Math.max(...rms, 1e-6)
        // Raíz: así lo que es bajito (su respiración, un gorjeo) también se ve.
        const out = rms.map((v) => Math.sqrt(v / max))
        waves.set(file.id, out)
        if (!cancelled) setWave(out)
      } catch {
        // Si el WebView no sabe decodificarla, queda la línea lisa.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [file, files])
  return wave
}

/**
 * Reproductor de una grabación (U2-05): un botón grande y su onda, que hace de barra: se toca o se
 * arrastra para ir a cualquier punto.
 */
export function AudioPlayer({ file, label }: { file: FileMeta; label?: string }) {
  const { files } = useServices()
  const { toast } = useFeedback()
  const ref = useRef<HTMLAudioElement | null>(null)
  const trackRef = useRef<HTMLSpanElement>(null)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const [touched, setTouched] = useState(false)
  const d = useMediaDuration(file)
  const wave = useWave(file)
  useEffect(() => () => ref.current?.pause(), [])
  /** El reproductor; null si la grabación aún no ha llegado del otro móvil (D112), con su aviso. */
  async function audio(): Promise<HTMLAudioElement | null> {
    if (!ref.current) {
      let url: string
      try {
        url = await files.url(mediaPath(file.id, file.ext), file.mime)
      } catch (e) {
        if (!(e instanceof NotHereYet)) throw e
        toast(notHereText('Esta grabación'))
        return null
      }
      const a = new Audio(url)
      a.onended = () => {
        setPlaying(false)
        setPos(0)
        setTouched(false)
      }
      a.ontimeupdate = () => setPos(a.currentTime)
      ref.current = a
    }
    return ref.current
  }
  async function toggle() {
    const a = await audio()
    if (!a) return
    if (playing) {
      a.pause()
      setPlaying(false)
    } else {
      await a.play()
      setPlaying(true)
    }
  }
  async function seek(seconds: number) {
    if (!d) return
    const t = Math.min(Math.max(0, seconds), d)
    // Si la grabación aún no ha llegado, la barra no se mueve.
    const a = await audio()
    if (!a) return
    setPos(t)
    setTouched(true)
    a.currentTime = t
  }
  const seekAt = (clientX: number) => {
    const r = trackRef.current?.getBoundingClientRect()
    if (r && d) void seek(((clientX - r.left) / r.width) * d)
  }
  const progress = d ? Math.min(1, pos / d) : 0
  return (
    <div className="audio">
      <button type="button" className="audio__play" onClick={() => void toggle()} aria-label={`${playing ? 'Pausar' : 'Escuchar'}${label ? `: ${label}` : ''}`}>
        {playing ? <Icon name="pause" size="md" filled /> : <Icon name="play_arrow" size="md" filled />}
      </button>
      <span
        ref={trackRef}
        className={`audio__wave ${wave ? '' : 'is-flat'}`}
        role="slider"
        tabIndex={0}
        aria-label={`Por dónde va${label ? ` ${label}` : ''}`}
        aria-valuemin={0}
        aria-valuemax={Math.round(d ?? 0)}
        aria-valuenow={Math.round(pos)}
        aria-valuetext={`${formatClock(pos)} de ${formatClock(d)}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          seekAt(e.clientX)
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seekAt(e.clientX)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') void seek(pos + 5)
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') void seek(pos - 5)
          else return
          e.preventDefault()
        }}
      >
        {(wave ?? Array.from({ length: WAVE_BARS }, () => 0)).map((v, i) => (
          <span key={i} className={`audio__tick ${(i + 0.5) / WAVE_BARS <= progress ? 'is-played' : ''}`} style={{ height: `${Math.max(12, v * 100)}%` }} />
        ))}
        <span className="audio__head" style={{ left: `${progress * 100}%` }} aria-hidden />
      </span>
      <span className="audio__time">{playing || touched ? formatClock(pos) : formatClock(d)}</span>
    </div>
  )
}

/** Lo que se dice si un archivo aún no está en este móvil (D112): sin red puede estar ya en Drive. `what`: «Este documento». */
export const notHereText = (what: string) => (navigator.onLine ? `${what} aún no ha llegado del otro móvil` : `Sin conexión, ${what.toLowerCase()} se abrirá cuando vuelva la red`)

/** Lo que se dice si un documento no se puede abrir. */
export const openFileError = (e: unknown) => (e instanceof NotHereYet ? notHereText('Este documento') : 'No hay ninguna app para abrir este archivo')

/** Abre el visor del sistema (PDF) o comparte; en web abre en pestaña. */
export async function openFile(services: ReturnType<typeof useServices>, file: FileMeta) {
  const path = mediaPath(file.id, file.ext)
  // Si no está aquí, se trae de la carpeta; si tampoco está allí, aún no ha llegado del otro móvil (D112).
  const uri = await services.files.nativeUri(path)
  if (!(await services.files.exists(path))) throw new NotHereYet()
  if (uri) {
    const { FileOpener } = await import('@capacitor-community/file-opener')
    await FileOpener.open({ filePath: uri, contentType: file.mime, openWithDefault: true })
    return
  }
  const url = await services.files.url(path, file.mime)
  window.open(url, '_blank', 'noopener')
}

/** «Cuaderno 2026-10-16 21.40.12.jpg»: un nombre con la fecha para la galería. */
export function galleryName(f: { name: string; type: string }, d = new Date()): string {
  const ext = /\.([a-z0-9]{2,4})$/i.exec(f.name)?.[1]?.toLowerCase() ?? (f.type.startsWith('video/') ? 'mp4' : 'jpg')
  const p = (n: number) => String(n).padStart(2, '0')
  return `Cuaderno ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}.${ext}`
}

/** Mejor formato de grabación que acepta el WebView. */
function recorderMime(): string {
  const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
  return options.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? ''
}

/** Grabación máxima: 5 minutos (una nana entera). */
const MAX_RECORD_MS = 5 * 60 * 1000

/**
 * Grabadora de su voz. Pide el micrófono al empezar (Android pregunta la primera vez).
 * Al parar, entrega el archivo ya guardado.
 */
export function Recorder({ onRecorded, onCancel }: { onRecorded: (f: FileMeta) => void; onCancel: () => void }) {
  const services = useServices()
  const { toast } = useFeedback()
  const [state, setState] = useState<'idle' | 'opening' | 'recording' | 'saving'>('idle')
  const [ms, setMs] = useState(0)
  const rec = useRef<MediaRecorder | null>(null)
  const release = useRef<() => void>(() => undefined)
  const gone = useRef(false)
  // Lo que se hace con la grabación es lo de cuando acaba, no lo de cuando empezó: entre medias se sigue escribiendo.
  const latest = useRef(onRecorded)
  useLayoutEffect(() => {
    latest.current = onRecorded
  })
  useAskBeforeLeaving(state === 'recording' || state === 'saving', useScreenActive())

  // Al irse, el micrófono se suelta; lo grabado hasta ahí se guarda (en la entrevista, al empezar otra respuesta).
  useEffect(() => {
    gone.current = false
    return () => {
      gone.current = true
      release.current()
    }
  }, [])

  async function start() {
    setState('opening')
    let mic: MediaStream
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      if (gone.current) return
      toast('Sin permiso para el micrófono. Se puede dar en los ajustes del móvil.')
      onCancel()
      return
    }
    // Se ha ido mientras el móvil abría el micrófono.
    if (gone.current) return mic.getTracks().forEach((t) => t.stop())
    let timer = 0
    let open = true
    recordings += 1
    release.current = () => {
      if (!open) return
      open = false
      recordings -= 1
      window.clearInterval(timer)
      mic.getTracks().forEach((t) => t.stop())
    }
    const mime = recorderMime()
    let r: MediaRecorder
    try {
      r = new MediaRecorder(mic, mime ? { mimeType: mime } : undefined)
      r.start(1000)
    } catch (e) {
      console.error(e)
      release.current()
      toast('No se ha podido empezar a grabar')
      onCancel()
      return
    }
    const chunks: Blob[] = []
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    r.onstop = async () => {
      importing += 1
      release.current()
      setState('saving')
      const type = (r.mimeType || mime || 'audio/webm').split(';')[0]
      const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'
      const d = new Date()
      const name = `voz-${d.toISOString().slice(0, 10)}.${ext}`
      try {
        const meta = await importFile(services.store, services.files, new File(chunks, name, { type }))
        latest.current(meta)
      } catch (e) {
        console.error(e)
        toast('No se ha podido guardar la grabación')
        onCancel()
      } finally {
        importing -= 1
      }
    }
    rec.current = r
    const began = Date.now()
    setState('recording')
    timer = window.setInterval(() => {
      const t = Date.now() - began
      setMs(t)
      if (t >= MAX_RECORD_MS) r.stop()
    }, 250)
  }

  return (
    <div className="recorder" role="group" aria-label="Grabar su voz">
      {(state === 'idle' || state === 'opening') && (
        <>
          <button type="button" className="recorder__main" disabled={state === 'opening'} onClick={() => void start()}>
            <Icon name="mic" size="lg" filled />
            Empezar a grabar
          </button>
          <button type="button" className="link-btn" onClick={onCancel}>
            Cancelar
          </button>
        </>
      )}
      {state === 'recording' && (
        <>
          <span className="recorder__dot" aria-hidden />
          <span className="recorder__time" aria-live="polite">
            {formatClock(ms / 1000)}
          </span>
          <button type="button" className="recorder__main" onClick={() => rec.current?.stop()}>
            <Icon name="stop" size="lg" filled />
            Parar
          </button>
        </>
      )}
      {state === 'saving' && <span className="muted">Guardando…</span>}
    </div>
  )
}

/** Archivos que algún formulario está preparando ahora: un vídeo grande tarda más de un minuto. */
let importing = 0
/** Mientras se prepara un archivo no se guarda el formulario: se guardaría sin él. */
export const isImporting = () => importing > 0
export const IMPORTING_TEXT = 'Aún se está preparando un archivo. Esperad a que termine y guardad.'

/** Grabaciones en marcha: tampoco se guarda sin ellas. */
let recordings = 0
export const isRecording = () => recordings > 0

/**
 * Editor de adjuntos de un formulario: añadir desde cámara o galería/archivos, quitar.
 * Guarda los archivos al elegirlos; si el formulario se descarta, el editor los borra al salir y
 * mientras no estén en un registro no se suben a la carpeta (D36).
 * Con `media`, también vídeos (hasta 60 s) y grabaciones de voz (D32).
 */
export function AttachmentsEditor({
  value,
  onChange,
  accept = 'image/*',
  label = 'Fotos',
  allowCamera = true,
  media = false,
  autoRecord = false,
  onFilesAdded,
}: {
  value: string[]
  /** `replaced` llega al recortar: la foto `from` pasa a ser `to`, por si era la portada. */
  onChange: (ids: string[], replaced?: { from: string; to: string }) => void
  accept?: string
  label?: string
  allowCamera?: boolean
  media?: boolean
  /** Abrir ya la grabadora (desde «Su voz»). */
  autoRecord?: boolean
  onFilesAdded?: (files: FileMeta[]) => void
}) {
  const services = useServices()
  const { toast } = useFeedback()
  const pickRef = useRef<HTMLInputElement>(null)
  const camRef = useRef<HTMLInputElement>(null)
  const vidRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(0)
  const [recording, setRecording] = useState(autoRecord)
  const [cropping, setCropping] = useState<FileMeta | null>(null)
  // Vídeos elegidos que esperan a que se elija su fragmento (U2-07), de uno en uno.
  const [trimming, setTrimming] = useState<{ file: File; url: string }[]>([])
  const [progress, setProgress] = useState<number | null>(null)
  const valueRef = useRef(value)
  valueRef.current = value
  const { data: metas } = useFiles(value)
  const labelId = useId()

  async function add(list: FileList | null, fromCamera = false) {
    if (!list?.length) return
    const arr = Array.from(list)
    // Lo hecho con la cámara desde la app va también a la galería, entero (D36).
    if (fromCamera) for (const f of arr) void saveToGallery(services.files, f, galleryName(f))
    // Los vídeos pasan antes por elegir el fragmento; lo demás entra ya.
    const videos = arr.filter((f) => f.type.startsWith('video/'))
    const rest = arr.filter((f) => !f.type.startsWith('video/'))
    if (videos.length) setTrimming((t) => [...t, ...videos.map((file) => ({ file, url: URL.createObjectURL(file) }))])
    await importAll(rest.map((f) => ({ file: f })))
  }

  async function importAll(items: { file: File; clip?: Clip | null }[]) {
    if (!items.length) return
    setBusy((b) => b + items.length)
    importing += items.length
    const added: FileMeta[] = []
    // De una en una: decodificar varias fotos grandes a la vez dispara la memoria.
    for (const { file: f, clip } of items) {
      try {
        added.push(await importFile(services.store, services.files, f, { clip, onProgress: (p) => setProgress(Math.round(p)) }))
      } catch (e) {
        console.error(e)
        toast(e instanceof MediaTooLongError ? `${e.message}. Elegid un fragmento más corto.` : `No se ha podido añadir «${f.name}»`)
      }
      setProgress(null)
      setBusy((b) => b - 1)
      importing -= 1
    }
    if (added.length) {
      onChange([...valueRef.current, ...added.map((a) => a.id)])
      onFilesAdded?.(added)
    }
  }

  function nextTrim() {
    setTrimming((t) => {
      if (t[0]) URL.revokeObjectURL(t[0].url)
      return t.slice(1)
    })
  }

  // Con algo a medio importar no se vacía el selector: lo que aún no se ha leído se quedaría sin permiso.
  const open = (input: HTMLInputElement | null) => (busy > 0 || trimming.length > 0 ? input?.click() : openPicker(input))
  const pickAccept = media ? 'image/*,video/*' : accept
  return (
    <div className="field">
      <span className="field__label" id={labelId}>
        {label}
      </span>
      {(value.length > 0 || busy > 0) && (
        <div className="attach-grid">
          {value.map((id, i) => {
            const meta = metas?.find((m) => m.id === id)
            return (
              <div key={id} className="attach-grid__item">
                <Photo file={meta} style={{ width: '100%', height: '100%' }} />
                <button type="button" className="attach-grid__remove" aria-label={`Quitar ${meta && isVideo(meta) ? 'el vídeo' : meta && isAudio(meta) ? 'la grabación' : 'la foto'} ${i + 1}`} onClick={() => onChange(value.filter((v) => v !== id))}>
                  <Icon name="close" size="sm" />
                </button>
                {meta && isImage(meta) && (
                  <button type="button" className="attach-grid__edit" aria-label={`Recortar la foto ${i + 1}`} onClick={() => setCropping(meta)}>
                    <Icon name="crop" size="sm" />
                  </button>
                )}
              </div>
            )
          })}
          {Array.from({ length: busy }, (_, i) => (
            <div key={`busy-${i}`} className="attach-grid__item skeleton">
              {i === 0 && progress != null && (
                <span className="attach-grid__progress" role="status" aria-label={`Preparando el vídeo, ${progress} %`}>
                  {progress} %
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {/* Cómo añadir, en una sola fila (D49): antes eran casillas cuadradas que ocupaban dos filas. */}
      <div className="attach-actions" role="group" aria-labelledby={labelId}>
        {allowCamera && (
          <button type="button" className="attach-grid__add" onClick={() => open(camRef.current)}>
            <Icon name="photo_camera" size="lg" />
            <span>Cámara</span>
          </button>
        )}
        {media && allowCamera && (
          <button type="button" className="attach-grid__add" onClick={() => open(vidRef.current)}>
            <Icon name="videocam" size="lg" />
            <span>Vídeo</span>
          </button>
        )}
        <button type="button" className="attach-grid__add" onClick={() => open(pickRef.current)}>
          {pickAccept.includes('pdf') ? <Icon name="add" size="lg" /> : <Icon name="image" size="lg" />}
          <span>{pickAccept.includes('pdf') ? 'Archivo' : 'Galería'}</span>
        </button>
        {media && (
          <button type="button" className="attach-grid__add" onClick={() => setRecording(true)} aria-expanded={recording}>
            <Icon name="mic" size="lg" />
            <span>Grabar</span>
          </button>
        )}
      </div>
      {trimming[0] && (
        <VideoTrimSheet
          key={trimming[0].url}
          url={trimming[0].url}
          adding
          onCancel={nextTrim}
          onConfirm={(clip) => {
            const file = trimming[0].file
            nextTrim()
            void importAll([{ file, clip }])
          }}
        />
      )}
      {cropping && (
        <CropSheet
          file={cropping}
          onCancel={() => setCropping(null)}
          onDone={(f) => {
            onChange(valueRef.current.map((v) => (v === cropping.id ? f.id : v)), { from: cropping.id, to: f.id })
            setCropping(null)
          }}
        />
      )}
      {recording && (
        <Recorder
          onCancel={() => setRecording(false)}
          onRecorded={(f) => {
            setRecording(false)
            onChange([...valueRef.current, f.id])
          }}
        />
      )}
      {media && metas?.some(isAudio) && (
        <div className="attach-audio">
          {metas.filter(isAudio).map((m) => (
            <AudioPlayer key={m.id} file={m} label="la grabación" />
          ))}
        </div>
      )}
      <input ref={pickRef} type="file" accept={pickAccept} multiple hidden onChange={(e) => void add(e.target.files)} />
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void add(e.target.files, true)} />
      {media && <input ref={vidRef} type="file" accept="video/*" capture="environment" hidden onChange={(e) => void add(e.target.files, true)} />}
    </div>
  )
}
