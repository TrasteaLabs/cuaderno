import { Icon } from '../../ui/icons/Icon'
import { useEffect, useRef, useState } from 'react'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav } from '../router'
import { Screen } from '../../ui/Screen'
import { useBackHandler } from '../../ui/back'
import { useLayer } from '../../ui/layers'
import { Photo, useFileUrl, useFiles } from '../../ui/photos'
import { formatShortDate, today } from '../../domain/dates'
import { DAILY_DAYS, dailyCover, dailyDays, dateOfDay, dayOfLife } from '../../domain/daily'
import type { Entry, FileMeta } from '../../domain/types'
import { to } from '../../domain/paths'

/**
 * Su primer mes, día a día (U3-05): una foto cada día del 1 al 30, para ver cómo le cambia la cara.
 * Los días que pasaron sin foto se rellenan con una de la galería; «Verlo seguido» las pasa una tras
 * otra.
 */
export function DailyScreen() {
  const child = useChild()
  const nav = useNav()
  const birth = child.data.birthDate
  const { data: entries, error } = useLive(({ store }) => store.list<'daily'>({ types: ['daily'], childId: child.id }), [child.id], ['daily', 'file'])
  if (error) throw error
  const days = dailyDays(entries ?? [])
  const covers = [...days.values()].sort((a, b) => a.data.day - b.data.day).map((e) => dailyCover(e)!)
  const { data: metas } = useFiles(covers)
  const files = new Map((metas ?? []).map((f) => [f.id, f]))
  const now = dayOfLife(birth, today())
  const [playing, setPlaying] = useState(false)

  return (
    <Screen title="">
      <h1 className="page-title">Su primer mes</h1>
      <p className="page-subtitle">
        Una foto cada día · {days.size} de {DAILY_DAYS} días.
      </p>
      {days.size > 1 && (
        <button className="btn btn--secondary btn--block daily__play" onClick={() => setPlaying(true)}>
          <Icon name="play_arrow" size="md" filled /> Verlo seguido
        </button>
      )}
      <div className="months-grid daily-grid">
        {Array.from({ length: DAILY_DAYS }, (_, i) => i + 1).map((n) => {
          const e = days.get(n)
          const file = e ? files.get(dailyCover(e)!) : null
          const date = dateOfDay(birth, n)
          const future = n > now
          const isToday = n === now
          return (
            <button
              key={n}
              className={`month-cell ${isToday ? 'is-today' : ''}`}
              disabled={future}
              aria-label={`Día ${n}, ${formatShortDate(date)}${e ? '. Ver la foto' : future ? '' : '. Añadir la foto'}`}
              onClick={() => (e ? nav.push(to.entry(e.id)) : isToday ? nav.push(to.photoChoice({ dia: n })) : nav.push(to.create('daily', { day: n })))}
            >
              {file ? (
                <span className="month-cell__media">
                  <Photo file={file} className="month-cell__photo" />
                </span>
              ) : (
                <span className="month-cell__empty" aria-hidden>
                  {!future && (isToday ? <Icon name="photo_camera" size="lg" /> : <Icon name="add" size="md" />)}
                  {isToday && <span>Hoy</span>}
                </span>
              )}
              <span className="month-cell__label">Día {n}</span>
              <span className="month-cell__date">{formatShortDate(date)}</span>
            </button>
          )
        })}
      </div>
      {playing && <DailyPlayer entries={[...days.values()].sort((a, b) => a.data.day - b.data.day)} files={files} onClose={() => setPlaying(false)} />}
    </Screen>
  )
}

/** «Verlo seguido»: sus fotos del primer mes una tras otra, con el día. */
function DailyPlayer({ entries, files, onClose }: { entries: Entry<'daily'>[]; files: Map<string, FileMeta>; onClose: () => void }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  useBackHandler(true, onClose)
  const root = useRef<HTMLDivElement>(null)
  useLayer(true, [root], onClose)
  useEffect(() => {
    if (paused) return
    const t = setTimeout(() => setI((x) => (x + 1) % entries.length), i === entries.length - 1 ? 2200 : 900)
    return () => clearTimeout(t)
  }, [i, paused, entries.length])
  const e = entries[i]
  const url = useFileUrl(files.get(dailyCover(e)!), true)
  // Cada día se dibuja en un lienzo a tamaño de pantalla, recortado a 3:4, cuando su foto ya está
  // descodificada; mientras, sigue el anterior. Con la misma etiqueta img cambiando de foto de 12 MP cada
  // 0,9 s, el navegador del móvil dejaba trozos de la anterior (se veían dos fotos cortadas).
  const canvas = useRef<HTMLCanvasElement>(null)
  const [shownDay, setShownDay] = useState<number | null>(null)
  useEffect(() => {
    if (!url) return
    let ok = true
    const im = new Image()
    im.src = url
    void im
      .decode()
      .then(() => {
        const c = canvas.current
        if (!ok || !c) return
        const box = c.getBoundingClientRect()
        const dpr = Math.min(window.devicePixelRatio || 1, 3)
        c.width = Math.max(1, Math.round(box.width * dpr))
        c.height = Math.max(1, Math.round(box.height * dpr))
        const w = im.naturalWidth
        const h = im.naturalHeight
        // Recorte «cover» con la proporción real del lienzo: la foto nunca se deforma.
        const r = c.width / c.height
        const sw = Math.min(w, h * r)
        const sh = sw / r
        const ctx = c.getContext('2d')!
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(im, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height)
        setShownDay(e.data.day)
      })
      .catch(() => undefined)
      .finally(() => {
        im.src = ''
      })
    return () => {
      ok = false
    }
  }, [url, e.data.day])
  return (
    <div ref={root} className="daily-player" role="dialog" aria-modal="true" aria-label="Su primer mes, seguido">
      <button className="together__close" onClick={onClose} aria-label="Cerrar">
        <Icon name="close" size="xl" />
      </button>
      <div className="daily-player__media">
        <canvas ref={canvas} role="img" aria-label={shownDay != null ? `Foto del día ${shownDay}` : 'Su primer mes, foto a foto'} />
      </div>
      <p className="daily-player__day" aria-live="polite">
        Día {shownDay ?? e.data.day}
      </p>
      <input className="daily-player__bar" type="range" min={0} max={entries.length - 1} value={i} onChange={(ev) => (setPaused(true), setI(Number(ev.target.value)))} aria-label="Día" />
      <button className="together__btn together__btn--next daily-player__pause" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Seguir' : 'Pausar'}>
        {paused ? <Icon name="play_arrow" size="xl" filled /> : <Icon name="pause" size="xl" filled />}
      </button>
    </div>
  )
}
