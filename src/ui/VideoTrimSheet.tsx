import { Icon } from './icons/Icon'
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useCover } from './motion/cover'
import { hasNativeMedia } from '../native/media'
import { VIDEO_MAX_SECONDS, type Clip } from '../store/media'
import { useBackHandler } from './back'
import { useLayer } from './layers'
import { formatClock } from './photos'

const FRAMES = 8
const MIN_SECONDS = 1
/** Un instante después del cero: el WebView enseña el primer fotograma y no el póster gris. */
export const FIRST_FRAME_SECONDS = 0.001

/** Los segundos del fragmento, con el mismo redondeo que los extremos que enseña (`formatClock`). */
export function trimSeconds(clip: Clip): number {
  return Math.max(1, Math.round(clip.end) - Math.round(clip.start))
}

/**
 * Elegir el fragmento de un vídeo (U2-07): una tira de fotogramas con dos asas, como mucho 60 s.
 * Devuelve el fragmento, o null si se guarda entero. El vídeo se guarda después en 1080p (U2-04).
 * `adding`: es uno nuevo. Si no se puede ver aquí, en el móvil se guarda como mucho su primer minuto y en la web no se puede.
 */
export function VideoTrimSheet({ url, onConfirm, onCancel, action = 'Guardar', adding = false }: { url: string; onConfirm: (clip: Clip | null) => void; onCancel: () => void; action?: string; adding?: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const [duration, setDuration] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [range, setRange] = useState<Clip>({ start: 0, end: 0 })
  const [pos, setPos] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [frames, setFrames] = useState<string[]>([])
  const drag = useRef<{ edge: 'start' | 'end' | 'move'; x: number; start: Clip } | null>(null)

  // Una cubierta (encargo 002, M8): sube al abrirse y baja al irse.
  const root = useRef<HTMLDivElement>(null)
  const leave = useCover(root)
  useBackHandler(true, () => leave(onCancel), { unsaved: () => true })
  useLayer(true, [root], () => leave(onCancel))

  // Fotogramas de la tira, con un vídeo aparte para no mover el que se ve.
  useEffect(() => {
    if (!duration) return
    let alive = true
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.src = url
    const out: string[] = []
    const canvas = document.createElement('canvas')
    void (async () => {
      try {
        await new Promise<void>((ok, ko) => {
          v.onloadeddata = () => ok()
          v.onerror = () => ko(new Error('sin vídeo'))
        })
        const h = 96
        canvas.height = h
        canvas.width = Math.round((h * (v.videoWidth || 16)) / (v.videoHeight || 9))
        for (let i = 0; i < FRAMES && alive; i++) {
          await new Promise<void>((ok) => {
            v.onseeked = () => ok()
            v.currentTime = ((i + 0.5) * duration) / FRAMES
            setTimeout(ok, 2500)
          })
          canvas.getContext('2d')?.drawImage(v, 0, 0, canvas.width, canvas.height)
          out.push(canvas.toDataURL('image/jpeg', 0.6))
          if (alive) setFrames([...out])
        }
      } catch {
        // Sin fotogramas: queda la tira lisa.
      } finally {
        v.removeAttribute('src')
        v.load()
      }
    })()
    return () => {
      alive = false
    }
  }, [url, duration])

  function onMeta() {
    const d = video.current?.duration
    if (!d || !Number.isFinite(d)) return
    setDuration(d)
    setRange({ start: 0, end: Math.min(d, VIDEO_MAX_SECONDS) })
    const v = video.current
    if (v && v.currentTime === 0) v.currentTime = Math.min(FIRST_FRAME_SECONDS, d / 2)
  }

  function onTime() {
    const v = video.current
    if (!v) return
    setPos(v.currentTime)
    // Parado en el final es que se está eligiendo: se queda ahí, para verlo.
    if (playing && v.currentTime >= range.end) {
      v.pause()
      v.currentTime = range.start
      setPlaying(false)
    }
  }

  function toggle() {
    const v = video.current
    if (!v) return
    if (playing) {
      v.pause()
      setPlaying(false)
      return
    }
    if (v.currentTime < range.start || v.currentTime >= range.end - 0.1) v.currentTime = range.start
    void v.play()
    setPlaying(true)
  }

  function down(edge: 'start' | 'end' | 'move') {
    return (e: ReactPointerEvent) => {
      e.stopPropagation()
      drag.current = { edge, x: e.clientX, start: range }
      video.current?.pause()
      setPlaying(false)
    }
  }

  function move(e: ReactPointerEvent) {
    const d = drag.current
    const box = strip.current?.getBoundingClientRect()
    if (!d || !box || !duration) return
    shift(d.edge, d.start, ((e.clientX - d.x) / box.width) * duration)
  }

  function shift(edge: 'start' | 'end' | 'move', from: Clip, dt: number) {
    if (!duration) return
    let { start, end } = from
    if (edge === 'move') {
      const len = end - start
      start = Math.min(Math.max(0, start + dt), duration - len)
      end = start + len
    } else if (edge === 'start') {
      start = Math.min(Math.max(0, start + dt), end - MIN_SECONDS)
      // Si pasa de 60 s, el otro extremo le sigue.
      if (end - start > VIDEO_MAX_SECONDS) end = start + VIDEO_MAX_SECONDS
    } else {
      end = Math.max(Math.min(duration, end + dt), start + MIN_SECONDS)
      if (end - start > VIDEO_MAX_SECONDS) start = end - VIDEO_MAX_SECONDS
    }
    setRange({ start, end })
    if (video.current) video.current.currentTime = edge === 'end' ? end : start
  }

  /** Con las flechas, un segundo cada vez. */
  function key(e: ReactKeyboardEvent, edge: 'start' | 'end') {
    const dt = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0
    if (!dt) return
    e.preventDefault()
    video.current?.pause()
    setPlaying(false)
    shift(edge, range, dt)
  }

  const canSave = !adding || hasNativeMedia()
  const whole = !!duration && range.start < 0.05 && range.end > duration - 0.05
  const pct = (t: number) => `${duration ? (t / duration) * 100 : 0}%`
  const length = range.end - range.start

  return createPortal(
    <div ref={root} className="trim" role="dialog" aria-modal="true" aria-label="Elegir el fragmento del vídeo" onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
      <div className="crop__bar">
        <button type="button" className="crop__icon" onClick={() => leave(onCancel)} aria-label="Cancelar">
          <Icon name="close" size="lg" />
        </button>
        <span className="crop__title">Elegir el fragmento</span>
        <span className="crop__icon" aria-hidden />
      </div>
      <div className="trim__stage">
        <video ref={video} src={url} playsInline preload="auto" onLoadedMetadata={onMeta} onTimeUpdate={onTime} onError={() => setFailed(true)} onClick={toggle} />
        {duration && (
          <button type="button" className="trim__play" onClick={toggle} aria-label={playing ? 'Pausar' : 'Ver el fragmento'}>
            {playing ? <Icon name="pause" size="lg" filled /> : <Icon name="play_arrow" size="lg" filled />}
          </button>
        )}
        {failed && <p className="crop__error">Este vídeo no se puede ver aquí{!canSave ? '.' : adding ? '. Se guarda, como mucho, su primer minuto.' : ', pero se puede guardar entero.'}</p>}
      </div>
      {duration && (
        <div className="trim__controls">
          <p className="trim__time">
            {formatClock(range.start)} – {formatClock(range.end)} · <strong>{trimSeconds(range)} s</strong>
          </p>
          <div ref={strip} className="trim__strip">
            <div className="trim__frames" aria-hidden>
              {frames.map((f, i) => (
                <img key={i} src={f} alt="" />
              ))}
            </div>
            <div className="trim__shade" style={{ left: 0, width: pct(range.start) }} />
            <div className="trim__shade" style={{ left: pct(range.end), right: 0 }} />
            <div className="trim__window" style={{ left: pct(range.start), width: pct(length) }} onPointerDown={down('move')}>
              <span className="trim__grip is-start" onPointerDown={down('start')} onKeyDown={(e) => key(e, 'start')} tabIndex={0} aria-valuetext={formatClock(range.start)} role="slider" aria-label="Principio" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(range.start)} />
              <span className="trim__grip is-end" onPointerDown={down('end')} onKeyDown={(e) => key(e, 'end')} tabIndex={0} aria-valuetext={formatClock(range.end)} role="slider" aria-label="Final" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(range.end)} />
            </div>
            {playing && <span className="trim__head" style={{ left: pct(pos) }} aria-hidden />}
          </div>
          <p className="trim__note">{duration > VIDEO_MAX_SECONDS ? `Como mucho ${VIDEO_MAX_SECONDS} s. ` : ''}Se guarda en 1080p, para que la copia no pese tanto.</p>
        </div>
      )}
      <div className="crop__actions">
        <button type="button" className="crop__done" disabled={failed ? !canSave : !duration} onClick={() => leave(() => onConfirm(whole || failed ? null : range))}>
          {whole || failed ? action : `${action} el fragmento`}
        </button>
      </div>
    </div>,
    document.body,
  )
}
