// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { animateSpring, parseSpring, springLinear, tokenSpring, type Spring } from './spring'

const NORMAL: Spring = { damping: 0.9, stiffness: 700 }
const FAST: Spring = { damping: 0.9, stiffness: 1400 }

/** Un reloj de mentira: cada `frame()` avanza `ms` y llama a lo que pidió `requestAnimationFrame`. */
function clock(ms: number) {
  let t = 1000
  let queue: FrameRequestCallback[] = []
  return {
    now: () => t,
    raf: (cb: FrameRequestCallback) => {
      queue.push(cb)
      return queue.length
    },
    caf: () => {
      queue = []
    },
    frame() {
      t += ms
      const q = queue
      queue = []
      for (const cb of q) cb(t)
    },
    get pending() {
      return queue.length
    },
  }
}

function run(o: { from: number; to: number; velocity?: number; spring: Spring }, hz: number) {
  const c = clock(1000 / hz)
  const seen: number[] = []
  let done = 0
  animateSpring({ ...o, onUpdate: (x) => seen.push(x), onDone: () => (done = c.now()), clock: c })
  for (let i = 0; i < 2000 && c.pending; i++) c.frame()
  return { seen, ms: done - 1000 }
}

describe('animateSpring', () => {
  it('con amortiguación 0,9 llega al destino sin pasarse más de un 1 % del recorrido', () => {
    const { seen } = run({ from: 800, to: 0, spring: NORMAL }, 120)
    expect(seen.at(-1)).toBe(0)
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(-8)
  })

  it('conserva la velocidad inicial: el primer paso va en su dirección', () => {
    // Hacia abajo (la hoja cerrándose) con el dedo tirando hacia abajo: aunque el destino esté arriba.
    const { seen } = run({ from: 100, to: 0, velocity: 3000, spring: NORMAL }, 60)
    expect(seen[0]).toBeGreaterThan(100)
    expect(seen.at(-1)).toBe(0)
  })

  it('integra por tiempo: a 60 y a 120 Hz acaba en el mismo sitio y en el mismo tiempo', () => {
    const a = run({ from: 0, to: 600, velocity: -500, spring: FAST }, 60)
    const b = run({ from: 0, to: 600, velocity: -500, spring: FAST }, 120)
    expect(a.seen.at(-1)).toBe(600)
    expect(b.seen.at(-1)).toBe(600)
    expect(Math.abs(a.ms - b.ms)).toBeLessThanOrEqual(1000 / 60 + 1)
    // A mitad de camino (tras 80 ms), los dos en el mismo punto (±1 px).
    expect(Math.abs(a.seen[Math.round(80 / (1000 / 60)) - 1] - b.seen[Math.round(80 / (1000 / 120)) - 1])).toBeLessThanOrEqual(1)
  })

  it('stop() a mitad deja su posición y su velocidad, y otro muelle sigue desde ahí sin salto', () => {
    const c = clock(1000 / 60)
    let x = 0
    const a = animateSpring({ from: 0, to: 500, spring: NORMAL, onUpdate: (v) => (x = v), clock: c })
    for (let i = 0; i < 4; i++) c.frame()
    a.stop()
    expect(a.running).toBe(false)
    expect(a.value).toBe(x)
    expect(a.velocity).toBeGreaterThan(0)
    const before = x
    let first: number | null = null
    animateSpring({ from: a.value, to: 0, velocity: a.velocity, spring: NORMAL, onUpdate: (v) => (first ??= v), clock: c })
    c.frame()
    // Sigue subiendo un poco con la velocidad que llevaba: nada de saltos.
    expect(first!).toBeGreaterThan(before)
    expect(first! - before).toBeLessThan(60)
  })

  it('si el primer fotograma tarda (pintar una pantalla pesada), el primer paso no avanza más que un fotograma', () => {
    const slow = clock(200)
    const quick = clock(1000 / 60)
    let a = 0
    let b = 0
    animateSpring({ from: 700, to: 0, spring: NORMAL, onUpdate: (x) => (a = x), clock: slow })
    animateSpring({ from: 700, to: 0, spring: NORMAL, onUpdate: (x) => (b = x), clock: quick })
    slow.frame()
    quick.frame()
    // Visto en el móvil de pruebas (P9): sin esto, la hoja aparecía ya al 80 % de su recorrido.
    expect(Math.abs(a - b)).toBeLessThan(1)
    expect(a).toBeGreaterThan(600)
  })

  it('lee los cuatro muelles de los tokens', () => {
    const root = document.documentElement.style
    const set: Record<string, string> = {
      '--spring-fast': '0.9 1400',
      '--spring-normal': '0.9 700',
      '--spring-wide': '0.9 300',
      '--spring-effect': '1 1600',
    }
    for (const [k, v] of Object.entries(set)) root.setProperty(k, v)
    expect(tokenSpring('--spring-fast')).toEqual({ damping: 0.9, stiffness: 1400 })
    expect(tokenSpring('--spring-normal')).toEqual({ damping: 0.9, stiffness: 700 })
    expect(tokenSpring('--spring-wide')).toEqual({ damping: 0.9, stiffness: 300 })
    expect(tokenSpring('--spring-effect')).toEqual({ damping: 1, stiffness: 1600 })
    expect(parseSpring('0.9  700')).toEqual(NORMAL)
  })
})

describe('springLinear', () => {
  it('empieza en 0, acaba en 1 y tarda lo que el muelle en asentarse', () => {
    const fast = springLinear(FAST)
    const normal = springLinear(NORMAL)
    expect(fast.easing.startsWith('linear(0, ')).toBe(true)
    expect(fast.easing.endsWith(', 1)')).toBe(true)
    expect(fast.ms).toBeLessThan(normal.ms)
    expect(normal.ms).toBeGreaterThan(200)
    expect(normal.ms).toBeLessThan(600)
  })
})
