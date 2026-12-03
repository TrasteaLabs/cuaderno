import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { reducedMotion } from '../presence'
import { tokenEase, tokenMs } from '../motion'
import { animateSpring, tokenSpring, type SpringAnimation } from './spring'
import { animateCurve, tokenCurve, type CurveAnimation } from './curve'

/**
 * «La hoja sube y se baja con el dedo» (D83; cristal.md §3, D22 de la casa). Hojas y detalles suben desde el borde de
 * abajo y el velo detrás sale de su posición; se bajan arrastrándolos 1:1 y al soltar manda la velocidad del dedo.
 * Desde el 012 (Cristal 1.6, D27), la hoja de la web va por tiempo y curva (`timed`): abre en 500 ms y cierra en 350
 * con `--ease-hoja`, se cierra pasado el 40 % o soltada a más de 0,11 px/ms, sale a la velocidad del dedo y hacia
 * arriba tira una goma. Lo hace por JS fotograma a fotograma, así que agarrada a medio camino sigue desde donde está.
 * Las cubiertas siguen con muelle. Ninguna
 * fila ni tarjeta crece hasta ser la hoja. Aquí está todo: las reglas (puras, con test), el movimiento de cada pieza
 * (`sheetMotion`, que usan `Sheet` y las pantallas de la pila) y los gestos de `Sheet` (`useSheetDrag`; los de la
 * pila están en `stackGestures.ts`).
 */

/** px/s: un golpe de dedo hacia abajo más rápido que esto cierra, esté donde esté. */
export const CLOSE_VELOCITY = 600
/** s: a dónde iría con la velocidad que lleva (posición + velocidad × esto). */
export const PROJECTION = 0.18
/** Por debajo de esta parte de su alto (con la proyección), se cierra. */
export const CLOSE_AT = 0.4
/** El velo arriba del todo. */
export const VEIL = 0.35
/** px que baja de más al cerrarse, para que no quede a la vista su sombra. */
const GAP = 16
/** px: lo que tiene que tirar el dedo hacia abajo desde el contenido para que el gesto sea de la hoja. */
const SLOP = 4
/** ms: lo que tiene que llevar el contenido arriba del todo, quieto, para que bajar sea cerrar (Vaul; encargo 002, M9). */
export const PULL_DELAY = 100

/** Si bajar desde el contenido puede cerrar: arriba del todo y sin desplazarse desde hace `PULL_DELAY`. */
export function pullReady(scrollTop: number, sinceScrollMs: number): boolean {
  return scrollTop <= 0 && sinceScrollMs >= PULL_DELAY
}

/** Al soltar, con muelle (el visor): por la velocidad o por dónde acabaría con ella. */
export function shouldClose(y: number, v: number, height: number): boolean {
  return v > CLOSE_VELOCITY || y + v * PROJECTION > CLOSE_AT * height
}

/** px/ms: la hoja de la web se cierra si se suelta bajando más deprisa que esto (Cristal 1.6, D27; encargo 012). */
export const FLING = 0.11
/** ms: la velocidad al soltar sale de las muestras de este último rato (la guía de Cristal). */
export const VELOCITY_WINDOW = 100
/** La goma hacia arriba: cuanto más se tira, menos sube (la de la guía de Cristal). */
export const RESISTANCE = 0.55
/** ms: lo menos que tarda en salir, aunque el dedo la lance muy deprisa. */
export const MIN_EXIT = 150
/** --ease-hoja arranca a unas 2,25 veces su velocidad media: con esa duración sale a la velocidad del dedo. */
const HOJA_START = 2.25

/** La hoja de la web (D27): se cierra si ha bajado más del 40 % de su alto o si se suelta bajando a más de 0,11 px/ms. */
export function sheetShouldClose(y: number, vPxMs: number, height: number): boolean {
  return y > CLOSE_AT * height || vPxMs > FLING
}

/** Lo que tarda en salir lo que le queda (`rest` px) para irse a la velocidad del dedo, entre 150 ms y `max`. */
export function exitMs(rest: number, vPxMs: number, max: number): number {
  if (!(vPxMs > 0) || rest <= 0) return max
  return Math.max(Math.min(MIN_EXIT, max), Math.min(max, (HOJA_START * rest) / vPxMs))
}

/** Hacia abajo, 1:1; hacia arriba, una goma que crece con lo que se tira (nunca pasa de `height`). */
export function dragOffset(raw: number, height: number): number {
  if (raw >= 0) return raw
  const d = -raw
  const h = Math.max(1, height)
  return -((d * h * RESISTANCE) / (h + RESISTANCE * d))
}

/** El velo según lo que ha subido: del 35 % arriba del todo a 0 abajo. */
export function veilFor(y: number, travel: number): number {
  return VEIL * Math.min(1, Math.max(0, 1 - y / travel))
}

/**
 * La velocidad del dedo en px/s, con las muestras de los últimos `windowMs`. Si se le pasa `now` y el dedo lleva
 * quieto más que eso, 0: soltar despacio no lanza la hoja.
 */
export function velocityTracker(windowMs = 80): { add(y: number, t: number): void; velocity(now?: number): number; reset(): void } {
  let pts: { y: number; t: number }[] = []
  return {
    add(y, t) {
      pts.push({ y, t })
      pts = pts.filter((p) => t - p.t <= windowMs)
    },
    velocity(now) {
      if (pts.length < 2) return 0
      const a = pts[0]
      const b = pts[pts.length - 1]
      if (now != null && now - b.t > windowMs) return 0
      const dt = (b.t - a.t) / 1000
      return dt > 0 ? (b.y - a.y) / dt : 0
    },
    reset() {
      pts = []
    },
  }
}

export type SheetMotion = {
  /** Dónde está: 0 arriba (en su sitio), `travel` fuera por abajo. */
  readonly y: number
  readonly travel: number
  readonly closing: boolean
  /** Si ya se ha visto (abierta o abriéndose). */
  readonly shown: boolean
  /**
   * Sube (desde donde esté o, si no se ha visto, desde abajo del todo): por tiempo, la hoja de la web (al abrirse, o al
   * volver a su sitio si `back`); si no, con el muelle normal o el amplio.
   */
  open(velocity?: number, back?: boolean): void
  /** Baja (por tiempo, a la velocidad del dedo; o con el muelle rápido); `true` cuando se ha ido, `false` si la volvieron a abrir antes. */
  close(velocity?: number): Promise<boolean>
  /** La promesa del cierre en curso (o una ya resuelta, si no se está cerrando). */
  whenClosed(): Promise<boolean>
  /** Para lo que esté haciendo y la deja donde está (el dedo la ha cogido). */
  hold(): void
  /** La pone en `y` (ya con la resistencia aplicada). */
  follow(y: number): void
  /** Su alto: lo que necesita `shouldClose`. */
  readonly height: number
}

export type SheetMotionOptions = {
  /**
   * La hoja de la web de Cristal 1.6 (D27; encargo 012): abre en `--dur-sheet-open` y cierra en `--dur-sheet-close`
   * con `--ease-hoja`, sale a la velocidad del dedo y, si no se cierra, vuelve en `--dur-sheet-back` con `--ease-out`.
   * Sin esto (las cubiertas), con muelles.
   */
  timed?: boolean
  /** Ocupa toda la pantalla: sube con el muelle amplio. */
  wide?: boolean
  /** El muelle con el que baja (por defecto, el rápido; las cubiertas, el normal: encargo 002, M8). */
  closeSpring?: '--spring-fast' | '--spring-normal'
  /** Pinta el velo: `f` va de 0 (cerrada) a 1 (arriba del todo). */
  veil?(f: number): void
  /** Cuando se queda quieta, arriba o fuera. */
  onRest?(): void
}

type State = {
  el: HTMLElement
  o: SheetMotionOptions
  y: number
  shown: boolean
  closing: Promise<boolean> | null
  settle: ((gone: boolean) => void) | null
  anim: SpringAnimation | null
  /** La animación por tiempo en curso (la hoja de la web). */
  tween: CurveAnimation | null
  fade: Animation | null
  /** El bucle del velo con «menos animaciones». */
  veilLoop: number
  travel: number
  /** Su alto, sin lo que hay debajo: la regla del 40 % va sobre esto. */
  h: number
}

const motions = new WeakMap<HTMLElement, State>()

/** Lo que tiene que bajar para salir de la vista: su alto y lo que hay de su borde de abajo al de la pantalla. */
function measure(s: State): number {
  const r = s.el.getBoundingClientRect()
  s.h = s.el.offsetHeight
  const below = r.height > 0 ? Math.max(GAP, window.innerHeight - (r.bottom - s.y)) : GAP
  // Al menos toda la pantalla: lo que carga su contenido después de abrirse (un detalle) aún mide lo de su esqueleto y
  // crecería hacia arriba a la vista (visto en el móvil de pruebas, P9). Desde fuera de la pantalla, eso no se ve.
  return Math.max(s.el.offsetHeight + below, r.height > 0 ? window.innerHeight : 0)
}

function paint(s: State, veil = true) {
  const atRest = Math.abs(s.y) < 0.01
  // En su sitio, sin transform: así lo fijo de dentro (una barra, un botón flotante) vuelve a ser de la pantalla.
  s.el.style.transform = atRest ? '' : `translateY(${Math.round(s.y * 100) / 100}px)`
  if (veil) s.o.veil?.(Math.min(1, Math.max(0, 1 - s.y / s.travel)))
}

/** Con «menos animaciones», el velo se funde con la hoja en `--dur-reduced` en vez de aparecer de golpe (M10). */
function veilFade(s: State, from: number, to: number, done: () => void) {
  const ms = tokenMs('--dur-reduced')
  if (!s.o.veil) return done()
  if (ms <= 0 || typeof requestAnimationFrame !== 'function') {
    s.o.veil(to)
    return done()
  }
  s.o.veil(from)
  const t0 = performance.now()
  const step = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms))
    s.o.veil?.(from + (to - from) * k)
    if (k < 1) s.veilLoop = requestAnimationFrame(step)
    else {
      s.veilLoop = 0
      done()
    }
  }
  s.veilLoop = requestAnimationFrame(step)
}

function stop(s: State) {
  s.anim?.stop()
  s.anim = null
  s.tween?.stop()
  s.tween = null
  s.fade?.cancel()
  s.fade = null
  if (s.veilLoop) cancelAnimationFrame(s.veilLoop)
  s.veilLoop = 0
}

function fadeTo(s: State, shown: boolean, done: () => void) {
  const ms = tokenMs('--dur-reduced')
  if (typeof s.el.animate !== 'function' || ms <= 0) return done()
  s.fade = s.el.animate(shown ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], {
    duration: ms,
    easing: tokenEase('--ease-enter'),
    fill: shown ? 'none' : 'forwards',
  })
  s.fade.finished.then(done, () => undefined)
}

export function sheetMotion(el: HTMLElement, o: SheetMotionOptions = {}): SheetMotion {
  let s = motions.get(el)
  if (!s) {
    s = { el, o, y: 0, shown: false, closing: null, settle: null, anim: null, tween: null, fade: null, veilLoop: 0, travel: 1, h: 0 }
    motions.set(el, s)
  }
  s.o = o
  const st = s
  const endClosing = (gone: boolean) => {
    const settle = st.settle
    st.closing = null
    st.settle = null
    settle?.(gone)
  }
  return {
    get y() {
      return st.y
    },
    get travel() {
      return st.travel
    },
    get closing() {
      return !!st.closing
    },
    get shown() {
      return st.shown
    },
    get height() {
      // El de ahora, no el de al abrirse: el contenido puede haber llegado después.
      return st.el.offsetHeight || st.h || st.travel
    },
    open(velocity = 0, back = false) {
      const v = st.anim?.running ? st.anim.velocity : velocity
      stop(st)
      if (st.closing) endClosing(false)
      st.travel = measure(st)
      if (!st.shown) {
        st.shown = true
        st.y = st.travel
      }
      if (reducedMotion() && back) {
        // Soltada sin cerrarla: a su sitio sin fundirla otra vez (si no, parpadea).
        st.y = 0
        paint(st)
        st.o.onRest?.()
        return
      }
      if (reducedMotion()) {
        st.y = 0
        paint(st, false)
        // Quieta cuando acaban los dos, la hoja y su velo (si no, el último paso del velo llegaba tras `onRest`).
        let left = 2
        const rest = () => {
          if (--left === 0) st.o.onRest?.()
        }
        veilFade(st, 0, 1, rest)
        fadeTo(st, true, () => {
          st.fade = null
          rest()
        })
        return
      }
      const fromY = st.y
      paint(st)
      if (st.o.timed) {
        st.tween = animateCurve({
          from: fromY,
          to: 0,
          ms: tokenMs(back ? '--dur-sheet-back' : '--dur-sheet-open'),
          curve: tokenCurve(back ? '--ease-out' : '--ease-hoja'),
          onUpdate: (y) => {
            st.y = y
            paint(st)
          },
          onDone: () => {
            st.tween = null
            st.o.onRest?.()
          },
        })
        return
      }
      st.anim = animateSpring({
        from: fromY,
        to: 0,
        velocity: v,
        spring: tokenSpring(st.o.wide ? '--spring-wide' : '--spring-normal'),
        onUpdate: (y) => {
          st.y = y
          paint(st)
        },
        onDone: () => {
          st.anim = null
          paint(st)
          st.o.onRest?.()
        },
      })
    },
    close(velocity = 0) {
      if (st.closing) return st.closing
      const v = st.anim?.running ? st.anim.velocity : velocity
      stop(st)
      st.closing = new Promise<boolean>((resolve) => (st.settle = resolve))
      const p = st.closing
      st.travel = measure(st)
      if (reducedMotion()) {
        veilFade(st, 1, 0, () => undefined)
        fadeTo(st, false, () => {
          st.fade = null
          if (st.veilLoop) cancelAnimationFrame(st.veilLoop)
          st.veilLoop = 0
          st.o.veil?.(0)
          st.shown = false
          st.o.onRest?.()
          endClosing(true)
        })
        return p
      }
      if (st.o.timed) {
        // A la velocidad del dedo (px/s → px/ms), como mucho en lo que tarda cerrar.
        const ms = exitMs(st.travel - st.y, v / 1000, tokenMs('--dur-sheet-close'))
        st.tween = animateCurve({
          from: st.y,
          to: st.travel,
          ms,
          curve: tokenCurve('--ease-hoja'),
          onUpdate: (y) => {
            st.y = y
            paint(st)
          },
          onDone: () => {
            st.tween = null
            st.shown = false
            st.o.onRest?.()
            endClosing(true)
          },
        })
        return p
      }
      st.anim = animateSpring({
        from: st.y,
        to: st.travel,
        velocity: Math.max(0, v),
        spring: tokenSpring(st.o.closeSpring ?? '--spring-fast'),
        onUpdate: (y) => {
          st.y = y
          paint(st)
        },
        onDone: () => {
          st.anim = null
          st.shown = false
          st.o.onRest?.()
          endClosing(true)
        },
      })
      return p
    },
    whenClosed() {
      return st.closing ?? Promise.resolve(true)
    },
    hold() {
      stop(st)
      if (!st.shown) st.travel = measure(st)
    },
    follow(y) {
      stop(st)
      st.y = y
      paint(st)
    },
  }
}

/**
 * Los gestos de `Sheet`: abrir y cerrar con muelle cuando cambia `open`, y bajarla con el dedo desde la cabecera
 * (`head`) o desde el contenido (`body`) si está arriba del todo y se tira hacia abajo. Al soltar, si toca cerrar,
 * llama a `onClose` y sigue bajando con la velocidad del dedo; si quien la abrió no la cierra (pide confirmar algo),
 * vuelve a subir. Avisa con `onExited` cuando se ha ido del todo.
 */
export function useSheetDrag(
  ref: RefObject<HTMLElement | null>,
  o: {
    head: RefObject<HTMLElement | null>
    body: RefObject<HTMLElement | null>
    veil?: RefObject<HTMLElement | null>
    open: boolean
    full?: boolean
    onClose(): void
    onExited?(): void
  },
): void {
  const latest = useRef(o)
  // Lo último que le han pasado, al día antes que los demás efectos (van en este orden).
  useLayoutEffect(() => {
    latest.current = o
  })
  // La velocidad con la que el dedo la soltó para cerrarla: el cierre sigue con ella.
  const flung = useRef<number | null>(null)
  const motion = () => {
    const el = ref.current
    if (!el) return null
    return sheetMotion(el, {
      timed: true,
      wide: latest.current.full,
      veil: (f) => {
        const v = latest.current.veil?.current
        if (v) v.style.opacity = String(f)
      },
    })
  }

  useLayoutEffect(() => {
    const m = motion()
    if (!m) return
    if (o.open) {
      flung.current = null
      m.open()
      return
    }
    const v = flung.current ?? 0
    flung.current = null
    let live = true
    void m.close(v).then((gone) => {
      if (gone && live) latest.current.onExited?.()
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir o cerrar
  }, [o.open])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const track = velocityTracker(VELOCITY_WINDOW)
    // `moved`: si el dedo la ha llegado a mover (un toque en la cabecera mientras sube solo la para).
    let g: { startY: number; baseY: number; dragging: boolean; scrolled: boolean; moved: boolean } | null = null
    // Cuándo se desplazó por última vez el contenido (M9).
    let scrolledAt = -Infinity
    const body = latest.current.body.current
    const onScroll = () => void (scrolledAt = performance.now())
    body?.addEventListener('scroll', onScroll, { passive: true })
    const ignore = (t: EventTarget | null) => {
      const n = t instanceof Element ? t : null
      if (!n || n.closest('input, textarea, select, [contenteditable], [data-gesture]')) return true
      // Los botones de la cabecera se pulsan; el asa, también, pero desde ella se arrastra (encargo 002, C3).
      return !!(latest.current.head.current?.contains(n) && n.closest('button:not(.sheet__grip)'))
    }
    const begin = (clientY: number, target: EventTarget | null) => {
      const m = motion()
      if (!m || !latest.current.open || m.closing || ignore(target)) return
      const fromHead = !!latest.current.head.current?.contains(target as Node)
      g = { startY: clientY, baseY: m.y, dragging: fromHead, scrolled: false, moved: false }
      track.reset()
      track.add(clientY, performance.now())
      if (fromHead) {
        m.hold()
        g.baseY = m.y
      }
    }
    /** Devuelve si el gesto es de la hoja (y hay que quitárselo al desplazamiento). */
    const move = (clientY: number) => {
      const m = motion()
      if (!g || !m) return false
      const dy = clientY - g.startY
      if (!g.dragging) {
        if (g.scrolled || dy === 0) return false
        const body = latest.current.body.current
        if (dy > 0 && (!body || pullReady(body.scrollTop, performance.now() - scrolledAt))) {
          // Arriba del todo y tirando hacia abajo: el gesto es de la hoja desde ya.
          if (dy < SLOP) return true
          g.dragging = true
          g.startY = clientY
          m.hold()
          g.baseY = m.y
        } else {
          if (Math.abs(dy) >= SLOP) g.scrolled = true
          return false
        }
      }
      track.add(clientY, performance.now())
      g.moved = true
      m.follow(dragOffset(g.baseY + (clientY - g.startY), m.height))
      return true
    }
    const end = () => {
      const m = motion()
      const was = g?.dragging
      const moved = g?.moved
      g = null
      if (!was || !m) return
      // Tocada sin moverla (la paró al subir): vuelve a su sitio, como en la guía; no se cierra.
      if (!moved) return m.open(0, true)
      const v = track.velocity(performance.now())
      if (!sheetShouldClose(m.y, v / 1000, m.height)) return m.open(v, true)
      flung.current = v
      latest.current.onClose()
      // Si quien la abrió no la ha cerrado (pide confirmar), vuelve a su sitio.
      window.setTimeout(() => {
        if (latest.current.open && !m.closing) {
          flung.current = null
          m.open(0, true)
        }
      }, 0)
    }

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return void (g = null)
      begin(e.touches[0].clientY, e.target)
    }
    const onTouchMove = (e: TouchEvent) => {
      if (!g || e.touches.length !== 1) return
      if (move(e.touches[0].clientY) && e.cancelable) e.preventDefault()
    }
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.button !== 0) return
      // Con ratón, solo desde la cabecera: en el contenido se selecciona o se desplaza.
      if (!latest.current.head.current?.contains(e.target as Node)) return
      begin(e.clientY, e.target)
      if (g) el.setPointerCapture?.(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' && move(e.clientY)) e.preventDefault()
    }
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') end()
    }
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointercancel', onPointerUp)
    return () => {
      body?.removeEventListener('scroll', onScroll)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('pointercancel', onPointerUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se ponen al abrirla (cuando ya está montada); lo demás se lee de `latest`
  }, [o.open])
}
