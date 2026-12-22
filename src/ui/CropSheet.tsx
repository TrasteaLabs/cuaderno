import { Icon } from './icons/Icon'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useCover } from './motion/cover'
import { useServices } from '../app/services'
import type { FileMeta } from '../domain/types'
import { mediaPath } from '../store/files'
import { photoGeo, saveEditedImage } from '../store/media'
import { useBackHandler } from './back'
import { useLayer } from './layers'

type Aspect = 'free' | 'orig' | 'square'
type Rect = { x: number; y: number; w: number; h: number }
type Grip = 'move' | 'nw' | 'ne' | 'sw' | 'se'

const MIN = 0.12

/**
 * Recortar una foto al elegirla (U2-06): libre, en su proporción o cuadrada (la del álbum), y girarla
 * de 90 en 90°. El resultado es un archivo nuevo; el original no se toca.
 */
export function CropSheet({ file, onDone, onCancel }: { file: FileMeta; onDone: (f: FileMeta) => void; onCancel: () => void }) {
  const services = useServices()
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null)
  const [error, setError] = useState(false)
  const [rot, setRot] = useState(0)
  const [aspect, setAspect] = useState<Aspect>('free')
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 1, h: 1 })
  const [saving, setSaving] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ grip: Grip; x: number; y: number; start: Rect } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState({ w: 0, h: 0 })

  // Una cubierta (encargo 002, M8): sube al abrirse y baja al irse.
  const root = useRef<HTMLDivElement>(null)
  const leave = useCover(root)
  // Mientras guarda, no se cancela: la foto recortada ya se está escribiendo y se perdería (revisión de P3).
  const cancel = () => {
    if (saving) return false
    leave(onCancel)
  }
  useBackHandler(true, cancel, { unsaved: () => true })
  useLayer(true, [root], cancel)

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [bitmap])

  useEffect(() => {
    let alive = true
    let bm: ImageBitmap | null = null
    void (async () => {
      try {
        const bytes = await services.files.readBytes(mediaPath(file.id, file.ext))
        bm = await createImageBitmap(new Blob([bytes as BlobPart], { type: file.mime }))
        if (alive) setBitmap(bm)
        else bm.close()
      } catch {
        if (alive) setError(true)
      }
    })()
    return () => {
      alive = false
      bm?.close()
    }
  }, [file, services.files])

  const turned = rot % 180 !== 0
  const W = bitmap ? (turned ? bitmap.height : bitmap.width) : 1
  const H = bitmap ? (turned ? bitmap.width : bitmap.height) : 1
  // Proporción del recorte en píxeles (ancho / alto), o null si es libre.
  const ratio = aspect === 'square' ? 1 : aspect === 'orig' ? W / H : null
  // La foto, lo más grande que quepa.
  const fit = Math.min(room.w / W, room.h / H)

  // Vista previa: la foto girada, a lo sumo de 1400 px.
  useEffect(() => {
    const c = canvas.current
    if (!bitmap || !c) return
    const scale = Math.min(1, 1400 / Math.max(W, H))
    c.width = Math.round(W * scale)
    c.height = Math.round(H * scale)
    const ctx = c.getContext('2d')
    if (!ctx) return
    drawRotated(ctx, bitmap, rot, scale)
  }, [bitmap, rot, W, H])

  // Al cambiar de proporción o girar, el recorte más grande posible, centrado.
  useEffect(() => {
    if (!ratio) {
      setRect({ x: 0, y: 0, w: 1, h: 1 })
      return
    }
    let w = 1
    let h = (W / ratio) / H
    if (h > 1) {
      h = 1
      w = (H * ratio) / W
    }
    setRect({ x: (1 - w) / 2, y: (1 - h) / 2, w, h })
  }, [ratio, W, H])

  function onDown(grip: Grip) {
    return (e: ReactPointerEvent) => {
      e.stopPropagation()
      drag.current = { grip, x: e.clientX, y: e.clientY, start: rect }
    }
  }

  function onMove(e: ReactPointerEvent) {
    const d = drag.current
    const box = frame.current?.getBoundingClientRect()
    if (!d || !box) return
    const dx = (e.clientX - d.x) / box.width
    const dy = (e.clientY - d.y) / box.height
    const s = d.start
    if (d.grip === 'move') {
      setRect({ ...s, x: clamp(s.x + dx, 0, 1 - s.w), y: clamp(s.y + dy, 0, 1 - s.h) })
      return
    }
    // La esquina contraria se queda quieta.
    const west = d.grip === 'nw' || d.grip === 'sw'
    const north = d.grip === 'nw' || d.grip === 'ne'
    const ax = west ? s.x + s.w : s.x
    const ay = north ? s.y + s.h : s.y
    let w = clamp(west ? s.w - dx : s.w + dx, MIN, west ? ax : 1 - ax)
    let h = clamp(north ? s.h - dy : s.h + dy, MIN, north ? ay : 1 - ay)
    if (ratio) {
      const maxH = north ? ay : 1 - ay
      const maxW = west ? ax : 1 - ax
      h = (w * W) / ratio / H
      if (h > maxH) {
        h = maxH
        w = (h * H * ratio) / W
      }
      if (w > maxW) {
        w = maxW
        h = (w * W) / ratio / H
      }
    }
    setRect({ x: west ? ax - w : ax, y: north ? ay - h : ay, w, h })
  }

  async function done() {
    if (!bitmap) return
    setSaving(true)
    try {
      const out = document.createElement('canvas')
      out.width = Math.max(1, Math.round(rect.w * W))
      out.height = Math.max(1, Math.round(rect.h * H))
      const ctx = out.getContext('2d')
      if (!ctx) throw new Error('Sin lienzo')
      ctx.imageSmoothingQuality = 'high'
      ctx.translate(-Math.round(rect.x * W), -Math.round(rect.y * H))
      drawRotated(ctx, bitmap, rot, 1)
      const meta = await saveEditedImage(services.store, services.files, out, file)
      out.width = out.height = 0
      const geo = photoGeo.get(file.id)
      if (geo) photoGeo.set(meta.id, geo)
      leave(() => onDone(meta))
    } catch (e) {
      console.error(e)
      setSaving(false)
      setError(true)
    }
  }

  const untouched = rot === 0 && rect.x === 0 && rect.y === 0 && rect.w === 1 && rect.h === 1

  return createPortal(
    <div ref={root} className="crop" role="dialog" aria-modal="true" aria-label="Recortar la foto" onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
      <div className="crop__bar">
        <button type="button" className="crop__icon" onClick={cancel} disabled={saving} aria-label="Cancelar">
          <Icon name="close" size="lg" />
        </button>
        <span className="crop__title">Recortar</span>
        <button type="button" className="crop__icon" onClick={() => setRot((r) => (r + 90) % 360)} aria-label="Girar">
          <Icon name="rotate_right" size="lg" />
        </button>
      </div>
      <div className="crop__stage" ref={stage}>
        {error && <p className="crop__error">No se ha podido abrir la foto.</p>}
        {bitmap && !error && (
          <div ref={frame} className="crop__frame" style={{ width: W * fit, height: H * fit }}>
            <canvas ref={canvas} className="crop__img" />
            <div
              className="crop__rect"
              style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
              onPointerDown={onDown('move')}
            >
              {(['nw', 'ne', 'sw', 'se'] as const).map((g) => (
                <span key={g} className={`crop__grip is-${g}`} onPointerDown={onDown(g)} aria-hidden />
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="crop__aspects" role="group" aria-label="Forma del recorte">
        {(
          [
            ['free', 'Libre'],
            ['orig', 'Original'],
            ['square', 'Cuadrada'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" className="crop__aspect" aria-pressed={aspect === k} onClick={() => setAspect(k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="crop__actions">
        <button type="button" className="crop__done" disabled={!bitmap || saving || untouched} onClick={() => void done()}>
          {saving ? 'Guardando…' : 'Usar el recorte'}
        </button>
      </div>
    </div>,
    document.body,
  )
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(Math.max(v, lo), hi)
}

/** Dibuja la foto girada `rot` grados (0, 90, 180, 270) con su esquina en (0, 0). */
function drawRotated(ctx: CanvasRenderingContext2D, bm: ImageBitmap, rot: number, scale: number) {
  const w = bm.width * scale
  const h = bm.height * scale
  ctx.save()
  if (rot === 90) ctx.translate(h, 0)
  else if (rot === 180) ctx.translate(w, h)
  else if (rot === 270) ctx.translate(0, w)
  ctx.rotate((rot * Math.PI) / 180)
  ctx.drawImage(bm, 0, 0, w, h)
  ctx.restore()
}
