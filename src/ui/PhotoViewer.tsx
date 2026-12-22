import { Icon } from './icons/Icon'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { FileMeta } from '../domain/types'
import { isVideo } from '../store/media'
import { useBackHandler } from './back'
import { useLayer } from './layers'
import { flight, NO_CLIP } from './flight'
import { tokenEase, tokenMs } from './motion'
import { useFileUrl } from './photos'
import { reducedMotion } from './presence'
import { shouldClose, velocityTracker } from './motion/sheetDrag'
import { animateSpring, tokenSpring, type SpringAnimation } from './motion/spring'

const SLOP = 10
/**
 * La duración de las animaciones en pausa que recorre un muelle (`scrub`): no es un tiempo, es la escala del recorrido.
 * El muelle va de 0 a SCRUB (no de 0 a 1): se da por quieto a menos de 0,3 unidades y, de 0 a 1, paraba con un 30 % por
 * hacer y la foto saltaba (visto en el móvil de pruebas, P9).
 */
const SCRUB = 1000

/** Web Animations, si las hay (en las pruebas no). */
const play = (el: Element | null | undefined, frames: Keyframe[], opts: KeyframeAnimationOptions) => (el && typeof el.animate === 'function' ? el.animate(frames, opts) : null)

/** Una animación en pausa que recorre un muelle: el muelle manda (con su velocidad) y ella solo interpola. */
const still = (el: Element | null | undefined, frames: Keyframe[]) => {
  const a = play(el, frames, { duration: SCRUB, fill: 'both' })
  a?.pause()
  return a
}
const scrub = (anims: (Animation | null)[], p: number) => {
  for (const a of anims) if (a) a.currentTime = Math.min(SCRUB, Math.max(0, p))
}

/**
 * Visor de fotos y vídeos a pantalla completa, deslizando entre ellos, con su pie si lo tienen.
 * Con `thumb` (D64), la foto vuela desde su miniatura al abrir y vuelve a ella al cerrar, con muelles (D83: es la
 * foto misma, no una tarjeta que crece), y se baja con el dedo 1:1: al soltar manda la velocidad, como en una hoja.
 */
export function PhotoViewer({
  files,
  start,
  onClose,
  captions,
  thumb,
}: {
  files: FileMeta[]
  start: number
  onClose: () => void
  captions?: Record<string, string>
  /** La miniatura de cada foto (la caja que se ve), para salir de ella y volver a ella. */
  thumb?: (index: number) => HTMLElement | null
}) {
  const ref = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const bg = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(start)
  const indexRef = useRef(start)
  indexRef.current = index
  // Con una foto ampliada no se pasa a la siguiente: el dedo mueve la foto.
  const [zoomed, setZoomed] = useState(false)
  const zoomedRef = useRef(false)
  zoomedRef.current = zoomed
  // Mientras se arrastra para cerrar (o se cierra), sin barra ni pie.
  const [dragging, setDragging] = useState(false)
  const closing = useRef(false)
  const hidden = useRef<HTMLElement | null>(null)
  const drag = useRef<{ id: number; x: number; y: number; on: boolean; dx: number; dy: number } | null>(null)
  const track = useRef(velocityTracker())
  const pointers = useRef(new Set<number>())
  // El muelle en marcha (abrir, volver a su sitio o cerrar): el dedo lo para al cogerla.
  const motion = useRef<SpringAnimation | null>(null)

  const slideAt = (i: number) => ref.current?.children[i] as HTMLElement | undefined

  /** Cómo tapar la miniatura de la foto `i` con la del visor, si se ve en pantalla. */
  const flightTo = (i: number) => {
    const el = thumb?.(i)
    const stage = ref.current?.getBoundingClientRect()
    if (!el || !stage) return null
    const img = el.querySelector('img')
    const file = files[i]
    const aspect = img?.naturalWidth ? img.naturalWidth / img.naturalHeight : file?.width && file.height ? file.width / file.height : null
    let box = el.getBoundingClientRect()
    if (!aspect || box.width < 1 || box.bottom <= 0 || box.top >= window.innerHeight) return null
    let radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
    // Una miniatura que enseña la foto entera (`contain`): se va a la foto, no a su caja.
    if (img && getComputedStyle(img).objectFit === 'contain') {
      const r = img.getBoundingClientRect()
      const width = Math.min(r.width, r.height * aspect)
      const height = width / aspect
      box = new DOMRect(r.left + (r.width - width) / 2, r.top + (r.height - height) / 2, width, height)
      radius = 0
    }
    return { el, ...flight(stage, aspect, box, radius) }
  }

  /** La miniatura se esconde mientras la foto viaja: si no, se verían dos. */
  const hide = (el: HTMLElement | null) => {
    if (hidden.current) hidden.current.style.visibility = ''
    hidden.current = el
    if (el) el.style.visibility = 'hidden'
  }
  useEffect(() => () => hide(null), [])

  useLayoutEffect(() => {
    const el = ref.current
    if (el) el.scrollLeft = start * el.clientWidth
  }, [start])

  // Al abrir, antes de pintar: la foto sale de su miniatura con el muelle normal y el fondo se oscurece con ella.
  useLayoutEffect(() => {
    const f = reducedMotion() ? null : flightTo(start)
    if (!f) {
      play(root.current, [{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs('--dur-reduced'), easing: tokenEase('--ease-enter') })
      return
    }
    hide(f.el)
    const anims = [still(bg.current, [{ opacity: 0 }, { opacity: 1 }]), still(slideAt(start), [{ transform: f.transform, clipPath: f.clip }, { transform: 'none', clipPath: NO_CLIP }])]
    if (!anims[1]) return hide(null)
    scrub(anims, 0)
    motion.current = animateSpring({
      from: 0,
      to: SCRUB,
      spring: tokenSpring('--spring-normal'),
      onUpdate: (p) => scrub(anims, p),
      onDone: () => {
        for (const a of anims) a?.cancel()
        hide(null)
      },
    })
    return () => motion.current?.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la entrada se anima una vez, al abrir
  }, [])

  /** Para el muelle en marcha (el de abrir o el de volver) y deja la foto en su sitio para que el dedo siga. */
  const grab = () => {
    if (!motion.current?.running) return
    motion.current.stop()
    motion.current = null
    const slide = slideAt(indexRef.current)
    for (const a of [...(slide?.getAnimations?.() ?? []), ...(bg.current?.getAnimations?.() ?? [])]) a.cancel()
    hide(null)
  }

  /**
   * Cierra volviendo a la miniatura si se ve (con el muelle rápido, desde donde la haya dejado el dedo); si no (o con
   * la foto ampliada), con un fundido.
   */
  const close = () => {
    if (closing.current) return
    closing.current = true
    grab()
    setDragging(true)
    const i = indexRef.current
    const slide = slideAt(i)
    const f = reducedMotion() || zoomedRef.current ? null : flightTo(i)
    if (!f || !slide) {
      const a = play(root.current, [{ opacity: 1 }, { opacity: 0 }], { duration: tokenMs('--dur-reduced'), easing: tokenEase('--ease-enter'), fill: 'forwards' })
      if (a) void a.finished.then(onClose, onClose)
      else onClose()
      return
    }
    hide(f.el)
    const b = bg.current
    const anims = [
      still(b, [{ opacity: b ? getComputedStyle(b).opacity : 1 }, { opacity: 0 }]),
      still(slide, [{ transform: slide.style.transform || 'none', clipPath: NO_CLIP }, { transform: f.transform, clipPath: f.clip }]),
    ]
    if (!anims[1]) return onClose()
    motion.current = animateSpring({ from: 0, to: SCRUB, spring: tokenSpring('--spring-fast'), onUpdate: (p) => scrub(anims, p), onDone: onClose })
  }
  useBackHandler(true, close, {})
  // Una capa (011, `layers.ts`): el foco entra en el visor al abrirlo, lo de detrás queda inert, Escape lo cierra si
  // es la de arriba y el foco vuelve a donde estaba.
  useLayer(true, [root], close, () => root.current)

  /** Arrastrar para cerrar: la foto sigue al dedo 1:1, encoge y el fondo se aclara. */
  const follow = (dx: number, dy: number) => {
    const slide = slideAt(indexRef.current)
    const p = Math.min(1, Math.abs(dy) / window.innerHeight)
    if (slide) slide.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(1 - 0.45 * p).toFixed(4)})`
    if (bg.current) bg.current.style.opacity = String(Math.max(0, 1 - 2.5 * p))
  }
  /**
   * Si no se cierra, vuelve a su sitio desde donde está, con el muelle normal y la velocidad del dedo. El muelle va en
   * píxeles (lo que le falta en vertical), para que se pare de verdad en su sitio.
   */
  const settle = (dx: number, dy: number, v = 0) => {
    motion.current?.stop()
    const far = Math.abs(dy) || 1
    motion.current = animateSpring({
      from: far,
      to: 0,
      velocity: dy ? v * Math.sign(dy) : 0,
      spring: tokenSpring('--spring-normal'),
      onUpdate: (d) => follow((dx * d) / far, (dy * d) / far),
      onDone: () => {
        const slide = slideAt(indexRef.current)
        if (slide) slide.style.transform = ''
        if (bg.current) bg.current.style.opacity = ''
        setDragging(false)
      },
    })
  }

  const caption = captions?.[files[index]?.id ?? '']
  return createPortal(
    <div
      ref={root}
      className={`viewer ${dragging ? 'viewer--dragging' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Fotos"
      tabIndex={-1}
      onPointerDown={(e) => {
        pointers.current.add(e.pointerId)
        // Con dos dedos es un pellizco; ampliada, el dedo mueve la foto.
        if (pointers.current.size > 1 || zoomedRef.current || closing.current || (e.target as Element).closest('.viewer__bar, video')) {
          if (drag.current?.on) settle(drag.current.dx, drag.current.dy)
          drag.current = null
          return
        }
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, dx: 0, dy: 0 }
        track.current.reset()
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        const dx = e.clientX - d.x
        const dy = e.clientY - d.y
        if (!d.on) {
          // Solo si va claramente en vertical; a los lados se pasa de foto.
          if (Math.abs(dy) < SLOP || Math.abs(dy) < Math.abs(dx)) {
            if (Math.abs(dx) > SLOP) drag.current = null
            return
          }
          d.on = true
          grab()
          setDragging(true)
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            // Sin captura, el gesto sigue mientras el dedo esté en el visor.
          }
        }
        track.current.add(dy, performance.now())
        d.dx = dx
        d.dy = dy
        follow(dx, dy)
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId)
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        drag.current = null
        if (!d.on) return
        // La regla de la hoja (D83), hacia abajo o hacia arriba: rápido o, con la velocidad que lleva, lejos.
        const v = track.current.velocity(performance.now())
        const s = Math.sign(d.dy) || 1
        if (shouldClose(Math.abs(d.dy), v * s, window.innerHeight)) close()
        else settle(d.dx, d.dy, v)
      }}
      onPointerCancel={(e) => {
        pointers.current.delete(e.pointerId)
        if (drag.current?.on) settle(drag.current.dx, drag.current.dy)
        drag.current = null
      }}
    >
      <div className="viewer__bg" ref={bg} />
      <div
        className={`viewer__track ${zoomed || dragging ? 'viewer__track--locked' : ''}`}
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget
          setIndex(Math.round(el.scrollLeft / el.clientWidth))
        }}
      >
        {files.map((f, i) => (
          <ViewerSlide key={f.id} file={f} active={i === index} alt={captions?.[f.id] ?? ''} onZoom={setZoomed} />
        ))}
      </div>
      <div className="viewer__bar">
        <span className="viewer__count">{files.length > 1 ? `${index + 1} / ${files.length}` : ''}</span>
        <button className="icon-btn viewer__close" onClick={close} aria-label="Cerrar">
          <Icon name="close" size="lg" />
        </button>
      </div>
      {caption && <p className="viewer__caption">{caption}</p>}
    </div>,
    document.body,
  )
}

function ViewerSlide({ file, active, alt, onZoom }: { file: FileMeta; active: boolean; alt: string; onZoom: (zoomed: boolean) => void }) {
  const url = useFileUrl(file, true)
  // La miniatura (o el póster del vídeo): ya está en la caché, así que la foto se ve desde el primer
  // fotograma del viaje y la grande la sustituye al llegar.
  const thumb = useFileUrl(file)
  const video = useRef<HTMLVideoElement>(null)
  // Al pasar a otra foto, el vídeo se para.
  useEffect(() => {
    if (!active) video.current?.pause()
  }, [active])
  return (
    <div className="viewer__slide">
      {/* Un vídeo cuyo original aún no ha llegado del otro móvil (D112) se ve con su miniatura, quieta. */}
      {isVideo(file) ? (url ? <video ref={video} src={url} poster={thumb ?? undefined} controls playsInline preload="metadata" /> : thumb && <img src={thumb} alt={alt} />) : (url ?? thumb) && <ZoomImage src={(url ?? thumb)!} alt={alt} active={active} onZoom={onZoom} />}
    </div>
  )
}

const MAX_SCALE = 5
const DOUBLE_TAP_SCALE = 2.5

interface View {
  s: number
  x: number
  y: number
}

/**
 * Foto con zoom: pellizcar para ampliar (sobre el punto entre los dedos), arrastrar cuando está
 * ampliada y doble toque para acercar o volver. La rueda del ratón también amplía.
 */
function ZoomImage({ src, alt, active, onZoom }: { src: string; alt: string; active: boolean; onZoom: (zoomed: boolean) => void }) {
  const img = useRef<HTMLImageElement>(null)
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0 })
  const viewRef = useRef(view)
  viewRef.current = view
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ dist: number; mid: { x: number; y: number }; start: View } | null>(null)
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null)
  const moved = useRef(false)

  // Al dejar de verse, vuelve a su tamaño.
  useEffect(() => {
    if (!active) setView({ s: 1, x: 0, y: 0 })
  }, [active])
  const zoomed = view.s > 1.01
  useEffect(() => {
    if (active) onZoom(zoomed)
  }, [active, zoomed, onZoom])

  /** Punto de la pantalla respecto al centro de la foto sin transformar. */
  const fromCenter = (x: number, y: number) => {
    const r = img.current!.parentElement!.getBoundingClientRect()
    return { x: x - (r.left + r.width / 2), y: y - (r.top + r.height / 2) }
  }

  /** Que la foto ampliada no deje huecos: no se arrastra más allá de sus bordes. */
  const clamp = (v: View): View => {
    const el = img.current
    if (!el || v.s <= 1) return { s: Math.max(1, v.s), x: 0, y: 0 }
    const box = el.parentElement!.getBoundingClientRect()
    const maxX = Math.max(0, (el.offsetWidth * v.s - box.width) / 2)
    const maxY = Math.max(0, (el.offsetHeight * v.s - box.height) / 2)
    return { s: Math.min(MAX_SCALE, v.s), x: Math.max(-maxX, Math.min(maxX, v.x)), y: Math.max(-maxY, Math.min(maxY, v.y)) }
  }

  /** Escala a `s` manteniendo quieto el punto `m` (respecto al centro). */
  const zoomAt = (from: View, s: number, m: { x: number; y: number }): View => {
    const k = s / from.s
    return clamp({ s, x: m.x - (m.x - from.x) * k, y: m.y - (m.y - from.y) * k })
  }

  const pair = () => {
    const [a, b] = [...pointers.current.values()]
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: fromCenter((a.x + b.x) / 2, (a.y + b.y) / 2) }
  }

  return (
    <img
      ref={img}
      src={src}
      alt={alt}
      draggable={false}
      className={`viewer__zoom ${zoomed ? 'viewer__zoom--on' : ''}`}
      style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}
      onPointerDown={(e) => {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        moved.current = false
        if (pointers.current.size === 2) {
          gesture.current = { ...pair(), start: viewRef.current }
        }
        if (pointers.current.size === 2 || viewRef.current.s > 1) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            // Sin captura, el gesto sigue mientras el dedo esté sobre la foto.
          }
        }
      }}
      onPointerMove={(e) => {
        const prev = pointers.current.get(e.pointerId)
        if (!prev) return
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (Math.hypot(e.clientX - prev.x, e.clientY - prev.y) > 2) moved.current = true
        if (pointers.current.size === 2 && gesture.current) {
          const { dist, mid } = pair()
          const g = gesture.current
          const s = Math.max(1, Math.min(MAX_SCALE, (g.start.s * dist) / g.dist))
          // Se escala sobre el punto de partida y se sigue al punto medio de los dedos.
          const scaled = zoomAt(g.start, s, g.mid)
          setView(clamp({ s, x: scaled.x + (mid.x - g.mid.x), y: scaled.y + (mid.y - g.mid.y) }))
        } else if (pointers.current.size === 1 && viewRef.current.s > 1) {
          const v = viewRef.current
          setView(clamp({ s: v.s, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }))
        }
      }}
      onPointerUp={(e) => {
        const wasPinch = pointers.current.size === 2
        pointers.current.delete(e.pointerId)
        if (pointers.current.size < 2) gesture.current = null
        if (wasPinch || moved.current) return
        // Doble toque: acerca sobre ese punto o vuelve al tamaño normal.
        const now = Date.now()
        const t = lastTap.current
        if (t && now - t.t < 300 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 30) {
          lastTap.current = null
          const v = viewRef.current
          setView(v.s > 1.01 ? { s: 1, x: 0, y: 0 } : zoomAt(v, DOUBLE_TAP_SCALE, fromCenter(e.clientX, e.clientY)))
        } else {
          lastTap.current = { t: now, x: e.clientX, y: e.clientY }
        }
      }}
      onPointerCancel={(e) => {
        pointers.current.delete(e.pointerId)
        gesture.current = null
      }}
      onWheel={(e) => {
        const v = viewRef.current
        setView(zoomAt(v, Math.max(1, Math.min(MAX_SCALE, v.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))), fromCenter(e.clientX, e.clientY)))
      }}
    />
  )
}
