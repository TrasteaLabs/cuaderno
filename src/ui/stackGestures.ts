import { useEffect, type RefObject } from 'react'
import { hasBackHandlers } from './back'
import { setNextEnterFrom, type ScreenSwipe } from '../app/router'
import { VELOCITY_WINDOW, dragOffset, pullReady, sheetMotion, sheetShouldClose, velocityTracker, type SheetMotion } from './motion/sheetDrag'
import { animateSpring, tokenSpring, type SpringAnimation } from './motion/spring'

/**
 * Gestos de lo apilado de arriba (SU-09; D83, D84). Un eje, un dueño:
 * - una **hoja** (registro, nuevo, editar) se baja arrastrándola (desde la cabecera, o desde el contenido si está arriba
 *   del todo desde hace 100 ms, como Vaul) y al soltar manda la velocidad: se cierra o vuelve a subir (`sheetDrag.ts`,
 *   lo mismo que `Sheet`);
 * - una **pantalla** no se cierra con el dedo: ni hacia abajo ni desde el borde. Atrás es el del sistema en Android y el
 *   de Safari en el iPhone (encargo 002, M3 y M7), y su eje vertical queda para lo suyo (Sueño de hoy);
 * - deslizar a los lados pasa a lo anterior o lo siguiente, si la pantalla lo declara (`useScreenSwipe`).
 * Lo que tenga sus propios gestos se marca con `data-gesture` y queda fuera; también lo que se desplaza
 * a los lados (una tira de fotos).
 *
 * Todo sigue al dedo 1:1 y termina con la velocidad del dedo: deslizar a los lados, con muelle (D83); la hoja, por tiempo
 * con `--ease-hoja` y saliendo a la velocidad del dedo (Cristal 1.6, D27; encargo 012).
 */
const SLOP = 10
/** px/s: un golpe a los lados más rápido que esto decide por sí solo. */
const FLICK = 350
/** px: lo más que el contenido de una pestaña sigue al dedo (como mucho, poco más de lo que recorre al entrar). */
const PANE_FOLLOW = 40
const PANE_BACK = 'transform var(--dur-spring-normal) var(--ease-spring-normal)'

/** Rebote de iOS: cuanto más se pasa del tope, menos se mueve. */
const rubber = (over: number, size: number) => (Math.sign(over) * (Math.abs(over) * size * 0.55)) / (size + 0.55 * Math.abs(over))

/**
 * El movimiento de una pantalla de la pila (`sheetMotion`), con su velo: la hoja oscurece su fondo (`scrim`); la
 * pantalla entera, la de debajo (`--covered-veil`, sin la transición del CSS mientras lo lleva el muelle).
 */
export function stackMotion(el: HTMLElement, sheet: boolean, scrim?: HTMLElement | null, cover = false): SheetMotion {
  return sheetMotion(el, {
    // La hoja, por tiempo como la de la web (D27); la cubierta, con sus muelles.
    timed: sheet,
    wide: !sheet,
    // La cubierta (la cámara) baja con el muelle normal (encargo 002, M8).
    closeSpring: cover ? '--spring-normal' : undefined,
    veil: (f) => {
      if (sheet) {
        if (scrim) scrim.style.opacity = String(f)
        return
      }
      for (const u of underneath(el)) {
        u.dataset.veilLive = ''
        u.style.setProperty('--covered-veil', f.toFixed(3))
      }
    },
    onRest: () => {
      if (sheet) return
      // Quieta: el velo vuelve a ser el del CSS (el mismo 35 % arriba; nada, cuando ya no la cubre).
      for (const u of underneath(el)) {
        delete u.dataset.veilLive
        u.style.removeProperty('--covered-veil')
      }
    },
  })
}

export function useStackGestures(
  ref: RefObject<HTMLElement | null>,
  {
    enabled,
    sheet,
    onBack,
    scrim,
    swipe,
  }: { enabled: boolean; sheet: boolean; onBack: () => void; scrim?: RefObject<HTMLElement | null>; swipe?: RefObject<ScreenSwipe | null> },
) {
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    type Mode = 'pull' | 'swipe'
    // La hoja mide la velocidad como la de la web (100 ms); a los lados, como siempre.
    const track = velocityTracker(sheet ? VELOCITY_WINDOW : undefined)
    let g: {
      x: number
      y: number
      pull: boolean
      side: boolean
      mode: Mode | 'none' | null
      d: number
      raw: number
      base: number
    } | null = null
    let side: SpringAnimation | null = null
    const motion = () => stackMotion(el, sheet, scrim?.current)
    // Cuándo se desplazó por última vez: el contenido tiene que llevar 100 ms arriba para que bajar sea cerrar (M9).
    let scrolledAt = -Infinity
    const onScroll = () => void (scrolledAt = performance.now())

    const setX = (d: number) => {
      el.style.transform = d ? `translateX(${d}px)` : ''
    }
    // Deslizar a los lados termina con muelle desde donde lo soltó el dedo y con su velocidad.
    const slideTo = (from: number, to: number, v: number) => {
      side?.stop()
      side = animateSpring({ from, to, velocity: v, spring: tokenSpring('--spring-normal'), onUpdate: setX, onDone: () => (side = null) })
    }
    // Cambiar de pestaña deslizando: la pantalla no se mueve, solo el contenido (`.pane`) acompaña un poco.
    const setPane = (d: number, animate: boolean) => {
      const p = el.querySelector<HTMLElement>('.pane')
      if (!p) return
      p.style.transition = animate ? PANE_BACK : 'none'
      p.style.transform = d ? `translateX(${d}px)` : ''
    }

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return (g = null)
      const t = e.touches[0]
      const target = e.target as HTMLElement
      const inHead = !!target.closest('.topbar')
      const own = !!target.closest('[data-gesture], input[type="range"]')
      const pull = sheet && !own && (inHead || pullReady(el.scrollTop, performance.now() - scrolledAt))
      const sideOk = !!swipe?.current && !own && !scrollsSideways(target, el)
      g = { x: t.clientX, y: t.clientY, pull, side: sideOk, mode: null, d: 0, raw: 0, base: 0 }
      track.reset()
    }
    const onMove = (e: TouchEvent) => {
      if (!g || g.mode === 'none') return
      const t = e.touches[0]
      const dx = t.clientX - g.x
      const dy = t.clientY - g.y
      if (!g.mode) {
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) {
          // Si apunta a ser de la hoja (hacia abajo arriba del todo), se reclama ya: si no, el navegador empieza a
          // desplazar y los siguientes `touchmove` ya no se pueden cancelar (visto en el móvil de pruebas, P9).
          const down = g.pull && dy > 0 && dy >= Math.abs(dx)
          if (down && e.cancelable) e.preventDefault()
          return
        }
        if (g.pull && dy > 0 && dy > Math.abs(dx)) g.mode = 'pull'
        else if (g.side && Math.abs(dx) > Math.abs(dy) * 1.5) g.mode = 'swipe'
        else return void (g.mode = 'none')
        // Desde aquí el gesto es suyo: lo que se moviera se para donde está y el dedo sigue desde ahí.
        if (g.mode === 'swipe') {
          side?.stop()
          side = null
        } else {
          const m = motion()
          m.hold()
          g.base = m.y
        }
      }
      e.preventDefault()
      const raw = g.mode === 'pull' ? dy : dx
      track.add(raw, performance.now())
      g.raw = raw
      if (g.mode === 'pull') {
        const m = motion()
        return m.follow(dragOffset(g.base + raw, m.height))
      }
      const to = raw < 0 ? swipe?.current?.next : swipe?.current?.prev
      // Sin nada por ese lado, se resiste; cambiar de pestaña no se lleva la pantalla, solo el contenido, poco.
      if (swipe?.current?.inPlace) {
        g.d = rubber(raw, PANE_FOLLOW)
        return void setPane(g.d, false)
      }
      g.d = !to ? rubber(raw, el.clientWidth) : raw
      setX(g.d)
    }
    /** Cerrar desde un gesto: si algo pide confirmar antes (un formulario con cambios), vuelve a su sitio y pregunta. */
    const leave = (m: SheetMotion, v: number) => {
      if (hasBackHandlers()) {
        m.open(0, true)
        onBack()
        return
      }
      void m.close(v)
      el.dataset.gone = ''
      onBack()
    }
    const onEnd = () => {
      const s = g
      g = null
      if (!s || !s.mode || s.mode === 'none') return
      const v = track.velocity(performance.now())
      if (s.mode === 'pull') {
        const m = motion()
        return sheetShouldClose(m.y, v / 1000, m.height) ? leave(m, v) : m.open(v, true)
      }
      const to = s.raw < 0 ? swipe?.current?.next : swipe?.current?.prev
      const flick = Math.abs(v) > FLICK && Math.sign(v) === Math.sign(s.raw)
      const far = Math.abs(s.raw) > el.clientWidth * 0.35 && Math.sign(v) !== -Math.sign(s.raw)
      if (swipe?.current?.inPlace) {
        setPane(0, !to || !(flick || far))
        if (to && (flick || far)) to()
        return
      }
      if (!to || !(flick || far)) return slideTo(s.d, 0, v)
      // Carrusel (D63): sale desde donde está y la nueva entra pegada a ella.
      const w = el.clientWidth
      el.dataset.gone = ''
      slideTo(s.d, Math.sign(s.d) * w, v)
      setNextEnterFrom(Math.sign(s.d) * -(w - Math.abs(s.d)))
      to()
    }
    const onCancel = () => {
      if (g?.mode === 'swipe' && swipe?.current?.inPlace) setPane(0, true)
      else if (g?.mode === 'swipe') slideTo(g.d, 0, 0)
      else if (g?.mode === 'pull') motion().open(0, true)
      g = null
    }

    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onCancel)
    return () => {
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onCancel)
    }
  }, [ref, enabled, sheet, onBack, scrim, swipe])
}

/**
 * Lo que se ve debajo de esta pantalla: la anterior de la pila o la pestaña. Con la pestaña va también
 * la barra de abajo. Las pestañas ocultas las tapa <Activity> con `display: none`.
 */
export function underneath(el: HTMLElement): HTMLElement[] {
  for (let n = el.previousElementSibling; n; n = n.previousElementSibling) {
    // Lo que se está yendo no es «la de debajo» (dos «atrás» seguidos: revisión de diseño de P2).
    if (!(n instanceof HTMLElement) || n.tagName !== 'SECTION' || n.dataset.hidden || n.dataset.buried !== undefined || n.style.display === 'none' || n.classList.contains('is-leaving')) continue
    if (n.dataset.root !== 'true') return [n]
    const bars = el.parentElement?.querySelector(':scope > .shell-bars')
    return [n, ...(bars ? (Array.from(bars.children) as HTMLElement[]) : [])]
  }
  return []
}

/** Si el toque cae en algo que se desplaza a los lados (una tira de fotos): entonces el gesto es suyo. */
function scrollsSideways(target: HTMLElement, root: HTMLElement): boolean {
  for (let n: HTMLElement | null = target; n && n !== root; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1) {
      const o = getComputedStyle(n).overflowX
      if (o === 'auto' || o === 'scroll') return true
    }
  }
  return false
}
