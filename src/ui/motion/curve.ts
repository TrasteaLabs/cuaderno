import { tokenEase } from '../motion'

/**
 * Las curvas por tiempo desde JS (Cristal 1.6, D27 de la casa; encargo 012): la hoja de la web abre, cierra y vuelve
 * con `cubic-bezier` y una duración, y se mueve por JS para que el dedo la pueda agarrar a medio camino y seguir desde
 * donde está. `bezier` evalúa la curva como el navegador (x es el tiempo, y lo recorrido).
 */
export type Curve = (t: number) => number

export function bezier(x1: number, y1: number, x2: number, y2: number): Curve {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const x = (s: number) => ((ax * s + bx) * s + cx) * s
  const y = (s: number) => ((ay * s + by) * s + cy) * s
  const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx
  /** El parámetro de la curva para un tiempo: Newton y, si no converge, bisección. */
  const solve = (t: number) => {
    let s = t
    for (let i = 0; i < 8; i++) {
      const e = x(s) - t
      if (Math.abs(e) < 1e-6) return s
      const d = dx(s)
      if (Math.abs(d) < 1e-6) break
      s -= e / d
    }
    let lo = 0
    let hi = 1
    s = t
    while (hi - lo > 1e-6) {
      if (x(s) < t) lo = s
      else hi = s
      s = (lo + hi) / 2
    }
    return s
  }
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : y(solve(t)))
}

/** Una curva de tokens.css (`cubic-bezier(…)`); si no se puede leer, la lineal. */
export function parseCurve(value: string): Curve {
  const m = value.match(/cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/)
  if (!m) return (t) => Math.min(1, Math.max(0, t))
  return bezier(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]))
}

export function tokenCurve(name: string): Curve {
  return parseCurve(tokenEase(name))
}

export type CurveAnimation = { stop(): void; readonly running: boolean }

/** Lleva de `from` a `to` en `ms` con `curve`, fotograma a fotograma. Sin `requestAnimationFrame` o con 0 ms, de golpe. */
export function animateCurve(o: { from: number; to: number; ms: number; curve: Curve; onUpdate(v: number): void; onDone?(): void }): CurveAnimation {
  let running = true
  let raf = 0
  const finish = () => {
    running = false
    o.onUpdate(o.to)
    o.onDone?.()
  }
  if (o.ms <= 0 || typeof requestAnimationFrame !== 'function') {
    finish()
    return { stop() {}, running: false }
  }
  const t0 = performance.now()
  const step = (now: number) => {
    if (!running) return
    const k = Math.min(1, Math.max(0, (now - t0) / o.ms))
    if (k >= 1) return finish()
    o.onUpdate(o.from + (o.to - o.from) * o.curve(k))
    raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  return {
    stop() {
      running = false
      cancelAnimationFrame(raf)
    },
    get running() {
      return running
    },
  }
}
