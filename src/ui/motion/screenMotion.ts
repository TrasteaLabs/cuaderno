import { reducedMotion } from '../presence'
import { tokenEase, tokenMs } from '../motion'
import { animateSpring, tokenSpring, type SpringAnimation } from './spring'

/**
 * La pantalla de lado (encargo 002, D84; inventario M1, M2): el eje X de Material 3 (*shared axis X*). La que entra
 * recorre `--shift-axis` (30 px) desde la derecha y aparece entre el 35 y el 100 % del recorrido; la de debajo va
 * 30 px a la izquierda y se apaga en el primer 35 %. Entra con `--spring-normal` y vuelve con `--spring-fast`, por el
 * mismo camino al revés: todo sale de un solo progreso, así que atrás a medio entrar sigue desde donde está, sin
 * saltos. Las hojas siguen con `sheetMotion` (sheetDrag.ts); una pantalla no se arrastra con el dedo.
 */

/** La parte del recorrido en la que se apaga la de debajo (y en la que aún no se ve la nueva). */
export const AXIS_FADE = 0.35
/** El progreso va de 0 a 1000: el muelle se da por quieto a 0,3 unidades (lección de P9 del 001). */
const SCALE = 1000

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Dónde está cada capa con el progreso `p` (0 fuera, 1 en su sitio) y el recorrido `shift` en px. */
export function axisFrame(p: number, shift: number): { x: number; opacity: number; underX: number; underOpacity: number } {
  const q = clamp(p)
  return {
    x: shift * (1 - q),
    opacity: clamp((q - AXIS_FADE) / (1 - AXIS_FADE)),
    underX: 0 - shift * q,
    underOpacity: 1 - clamp(q / AXIS_FADE),
  }
}

export type ScreenMotion = {
  readonly closing: boolean
  /** Entra (desde donde esté o, si no se ha visto, desde fuera). */
  open(): void
  /** Vuelve; `true` cuando se ha ido, `false` si la volvieron a abrir antes. */
  close(): Promise<boolean>
  whenClosed(): Promise<boolean>
}

type State = {
  p: number
  shown: boolean
  /** Lo que tenía debajo en su último movimiento (para dejarlo en su sitio si otra la interrumpe). */
  layers: HTMLElement[]
  anim: SpringAnimation | null
  fade: Animation | null
  closing: Promise<boolean> | null
  settle: ((gone: boolean) => void) | null
}
const states = new WeakMap<HTMLElement, State>()
/** Los que se están moviendo ahora. */
const moving = new Set<State>()

function shiftPx(): number {
  const v = typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue('--shift-axis')
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

const round = (n: number) => Math.round(n * 100) / 100

function paint(el: HTMLElement, under: HTMLElement[], p: number) {
  const f = axisFrame(p, shiftPx())
  // En su sitio, sin nada en línea: lo fijo de dentro (una barra, un botón) vuelve a ser de la pantalla, y la de debajo
  // queda como estaba (tapada por esta, que es opaca). Fuera del todo, sigue sin verse hasta que la quiten.
  const shown = p >= 1
  el.style.transform = shown ? '' : `translateX(${round(f.x)}px)`
  el.style.opacity = shown ? '' : String(round(f.opacity))
  const rest = p >= 1 || p <= 0
  for (const u of under) {
    // Las barras de abajo (con desenfoque) solo se apagan: lo que desenfoca no se desplaza.
    u.style.transform = rest || u.tagName !== 'SECTION' ? '' : `translateX(${round(f.underX)}px)`
    u.style.opacity = rest ? '' : String(round(f.underOpacity))
  }
}

function clear(layers: HTMLElement[]) {
  for (const u of layers) {
    u.style.transform = ''
    u.style.opacity = ''
  }
}

/** El movimiento de una pantalla de la pila; `under` da lo que se ve debajo en cada momento. */
export function screenMotion(el: HTMLElement, under: () => HTMLElement[]): ScreenMotion {
  let s = states.get(el)
  if (!s) {
    // Sin `open()`, ya estaba en su sitio (la restaurada al abrir la app, la que llegó de lado o en el sitio): volver
    // empieza desde ahí.
    s = { p: 1, shown: false, layers: [], anim: null, fade: null, closing: null, settle: null }
    states.set(el, s)
  }
  const st = s
  const stop = () => {
    st.anim?.stop()
    st.anim = null
    moving.delete(st)
    st.fade?.cancel()
    st.fade = null
  }
  const endClosing = (gone: boolean) => {
    const settle = st.settle
    st.closing = null
    st.settle = null
    settle?.(gone)
  }
  // Con «menos animaciones», solo un fundido corto de la que entra o sale (M10); la de debajo no se mueve.
  const fade = (shown: boolean, done: () => void) => {
    const ms = tokenMs('--dur-reduced')
    el.style.transform = ''
    el.style.opacity = shown ? '' : '0'
    clear(under())
    if (typeof el.animate !== 'function' || ms <= 0) return done()
    st.fade = el.animate(shown ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], {
      duration: ms,
      easing: tokenEase('--ease-standard'),
      fill: shown ? 'none' : 'forwards',
    })
    st.fade.finished.then(done, () => undefined)
  }
  const run = (to: 0 | 1, done: () => void) => {
    const v = st.anim?.running ? st.anim.velocity : 0
    stop()
    const layers = under()
    st.layers = layers
    // Y si esta era la de debajo de otra que se está yendo (dos «atrás» seguidos), aquella deja de pintarla.
    for (const o of moving) if (o !== st) o.layers = o.layers.filter((u) => u !== el)
    moving.add(st)
    // Si la de debajo aún estaba entrando, se queda ya en su sitio: desde aquí la mueve solo esta (dos muelles en el
    // mismo elemento daban un salto, y el suyo, al acabar, destapaba la pestaña a destiempo).
    for (const u of layers) {
      const us = states.get(u)
      if (!us?.anim && !us?.fade) continue
      us.anim?.stop()
      us.anim = null
      moving.delete(us)
      us.fade?.cancel()
      us.fade = null
      us.p = 1
      clear(us.layers)
    }
    // Desde donde está, ya en este fotograma: si no, la nueva se pintaría un fotograma entera antes de empezar a entrar
    // (visto en el móvil de pruebas).
    paint(el, layers, st.p)
    st.anim = animateSpring({
      from: st.p * SCALE,
      to: to * SCALE,
      velocity: v,
      spring: tokenSpring(to ? '--spring-normal' : '--spring-fast'),
      onUpdate: (x) => {
        st.p = x / SCALE
        paint(el, st.layers, st.p)
      },
      onDone: () => {
        st.anim = null
        moving.delete(st)
        st.p = to
        paint(el, st.layers, to)
        done()
      },
    })
  }
  return {
    get closing() {
      return !!st.closing
    },
    open() {
      if (st.closing) endClosing(false)
      if (!st.shown) {
        st.shown = true
        st.p = 0
      }
      if (reducedMotion()) {
        stop()
        st.p = 1
        return fade(true, () => (st.fade = null))
      }
      run(1, () => undefined)
    },
    close() {
      if (st.closing) return st.closing
      st.closing = new Promise<boolean>((resolve) => (st.settle = resolve))
      const p = st.closing
      const gone = () => {
        st.shown = false
        // Lo que esta pintaba, como estaba: entero y en su sitio. Solo eso: con dos «atrás» seguidos, lo de más abajo ya
        // lo pinta la de en medio, y limpiarlo aquí lo destapaba un fotograma (última revisión de P2).
        clear(st.layers)
        endClosing(true)
      }
      if (reducedMotion()) {
        stop()
        st.p = 0
        fade(false, gone)
        return p
      }
      // Si otra la estaba pintando como la de debajo (dos «atrás» seguidos), sale desde lo poco que se veía, no desde
      // entera: de su opacidad, el progreso que le corresponde (visto en el móvil de pruebas).
      const painted = el.style.opacity === '' ? NaN : parseFloat(el.style.opacity)
      if (!st.anim && Number.isFinite(painted)) st.p = Math.min(st.p, AXIS_FADE + (1 - AXIS_FADE) * painted)
      run(0, gone)
      return p
    },
    whenClosed() {
      return st.closing ?? Promise.resolve(true)
    },
  }
}
