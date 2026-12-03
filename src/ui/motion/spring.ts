/**
 * Muelles (D83; cristal.md §3, D22 de la casa). Todo lo que cambia de posición, tamaño o forma va con un muelle que
 * conserva la velocidad del dedo: si se interrumpe, el siguiente sigue desde donde está y con la velocidad que lleva.
 * Sin dependencias, como el de la maqueta de la casa (`estilo/ejemplos/hoja-del-dia.html`).
 *
 * Se integra por tiempo (pasos de 4 ms, como mucho 50 ms por fotograma), no por fotogramas: a 60 y a 120 Hz hace lo
 * mismo. Las unidades son las que se le den (px casi siempre) y la velocidad, en esas unidades por segundo.
 */

export type Spring = { damping: number; stiffness: number }
export type SpringName = '--spring-fast' | '--spring-normal' | '--spring-wide' | '--spring-effect'

/** Los de cristal.md §3, por si el CSS aún no está (un test, el primer pintado). */
const FALLBACK: Record<SpringName, Spring> = {
  '--spring-fast': { damping: 0.9, stiffness: 1400 },
  '--spring-normal': { damping: 0.9, stiffness: 700 },
  '--spring-wide': { damping: 0.9, stiffness: 300 },
  '--spring-effect': { damping: 1, stiffness: 1600 },
}

/** «0.9 700» → amortiguación 0,9 y rigidez 700. */
export function parseSpring(v: string): Spring {
  const [damping, stiffness] = v.trim().split(/\s+/).map(Number)
  return { damping, stiffness }
}

/** Un muelle de `tokens.css`. */
export function tokenSpring(name: SpringName): Spring {
  const v = typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(name)
  const s = v.trim() ? parseSpring(v) : null
  return s && Number.isFinite(s.damping) && Number.isFinite(s.stiffness) ? s : FALLBACK[name]
}

const STEP = 0.004
const MAX_DT = 0.05
/** s: lo más que avanza el primer paso (un fotograma a 60 Hz). */
const FIRST_DT = 1 / 60

/** Avanza el muelle `dt` segundos hacia `to` (masa 1). */
function advance(x: number, v: number, to: number, s: Spring, dt: number): [number, number] {
  const c = 2 * s.damping * Math.sqrt(s.stiffness)
  const n = Math.max(1, Math.ceil(dt / STEP))
  const h = dt / n
  for (let i = 0; i < n; i++) {
    const a = -s.stiffness * (x - to) - c * v
    v += a * h
    x += v * h
  }
  return [x, v]
}

export type Clock = { now(): number; raf(cb: FrameRequestCallback): number; caf(id: number): void }
const realClock: Clock = {
  now: () => performance.now(),
  raf: (cb) => requestAnimationFrame(cb),
  caf: (id) => cancelAnimationFrame(id),
}

export type SpringAnimation = { stop(): void; readonly value: number; readonly velocity: number; readonly running: boolean }

/**
 * Lleva un valor de `from` a `to` con el muelle, llamando a `onUpdate` en cada fotograma. Para cuando está a menos de
 * 0,3 unidades y va a menos de 8 por segundo; entonces deja el valor justo en `to` y llama a `onDone`.
 * `clock` solo lo cambian los tests.
 */
export function animateSpring(o: {
  from: number
  to: number
  velocity?: number
  spring: Spring
  onUpdate(x: number): void
  onDone?(): void
  clock?: Clock
}): SpringAnimation {
  const clock = o.clock ?? realClock
  let x = o.from
  let v = o.velocity ?? 0
  let last = clock.now()
  // El primer paso, como mucho un fotograma: si pintar lo nuevo tarda (una pantalla con fotos), el muelle no se come
  // el principio del recorrido de un salto (visto en el móvil de pruebas, P9).
  let first = true
  let running = true
  let id = 0
  const frame = (t: number) => {
    if (!running) return
    const dt = Math.min(first ? FIRST_DT : MAX_DT, Math.max(0, (t - last) / 1000))
    first = false
    last = t
    ;[x, v] = advance(x, v, o.to, o.spring, dt)
    if (Math.abs(x - o.to) < 0.3 && Math.abs(v) < 8) {
      x = o.to
      v = 0
      running = false
      o.onUpdate(x)
      o.onDone?.()
      return
    }
    o.onUpdate(x)
    id = clock.raf(frame)
  }
  id = clock.raf(frame)
  return {
    stop() {
      if (!running) return
      running = false
      clock.caf(id)
    },
    get value() {
      return x
    },
    get velocity() {
      return v
    },
    get running() {
      return running
    },
  }
}

/**
 * El mismo muelle, de 0 a 1 y sin velocidad, como `linear()` de CSS para lo que se mueve sin dedo (una pantalla que
 * entra de lado, un aviso). Una muestra cada 10 ms hasta que se asienta (a menos de 0,001). De aquí salen los
 * tokens `--ease-spring-*` y `--dur-spring-*` (`tokens.spring.test.ts` comprueba que coinciden).
 */
export function springLinear(s: Spring): { easing: string; ms: number } {
  const points = [0]
  let x = 0
  let v = 0
  for (let t = 10; t <= 2000; t += 10) {
    ;[x, v] = advance(x, v, 1, s, 0.01)
    if (Math.abs(1 - x) < 0.001 && Math.abs(v) < 0.01) {
      points.push(1)
      return { easing: `linear(${points.join(', ')})`, ms: t }
    }
    points.push(Math.round(x * 1000) / 1000)
  }
  points.push(1)
  return { easing: `linear(${points.join(', ')})`, ms: 2000 }
}
