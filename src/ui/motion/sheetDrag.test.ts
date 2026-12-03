import { describe, expect, it } from 'vitest'
import { FLING, PULL_DELAY, dragOffset, exitMs, pullReady, sheetShouldClose, shouldClose, veilFor, velocityTracker } from './sheetDrag'

// Encargo 012 (Cristal 1.6, D27): la hoja de la web.
describe('sheetShouldClose (D27: pasado el 40 % o soltada a más de 0,11 px/ms)', () => {
  const H = 600
  it('quieta, vuelve hasta el 40 % de su alto y se cierra pasado', () => {
    expect(sheetShouldClose(0.4 * H, 0, H)).toBe(false)
    expect(sheetShouldClose(0.41 * H, 0, H)).toBe(true)
  })
  it('soltada bajando a más de 0,11 px/ms se cierra, aunque esté casi arriba', () => {
    expect(FLING).toBe(0.11)
    expect(sheetShouldClose(10, 0.111, H)).toBe(true)
    expect(sheetShouldClose(10, 0.11, H)).toBe(false)
  })
  it('subiendo al soltar, se cierra solo si ya ha pasado del 40 %', () => {
    expect(sheetShouldClose(0.3 * H, -2, H)).toBe(false)
    expect(sheetShouldClose(0.45 * H, -2, H)).toBe(true)
  })
})

describe('exitMs (sale a la velocidad del dedo)', () => {
  it('sin velocidad, lo que tarda cerrar', () => {
    expect(exitMs(300, 0, 350)).toBe(350)
    expect(exitMs(300, -1, 350)).toBe(350)
  })
  it('con velocidad, 2,25 veces lo que tardaría a esa velocidad, entre 150 ms y lo que tarda cerrar', () => {
    expect(exitMs(300, 3, 350)).toBeCloseTo(225)
    expect(exitMs(300, 100, 350)).toBe(150)
    expect(exitMs(300, 0.5, 350)).toBe(350)
  })
})

describe('dragOffset (D27: hacia arriba, una goma que crece)', () => {
  it('hacia abajo, 1:1', () => {
    expect(dragOffset(120, 400)).toBe(120)
    expect(dragOffset(0, 400)).toBe(0)
  })
  it('hacia arriba, cada vez sube menos y nunca pasa de su alto', () => {
    const a = -dragOffset(-40, 400)
    const b = -dragOffset(-80, 400) - a
    expect(a).toBeGreaterThan(0)
    expect(a).toBeLessThan(40 * 0.55 + 1e-9)
    expect(b).toBeLessThan(a)
    expect(-dragOffset(-100000, 400)).toBeLessThan(400)
  })
})

describe('shouldClose (el visor, con muelle: al soltar manda la velocidad)', () => {
  const H = 600
  it('a más de 600 px/s hacia abajo se cierra, aunque esté casi arriba', () => {
    expect(shouldClose(10, 601, H)).toBe(true)
    expect(shouldClose(10, 600, H)).toBe(false)
  })
  it('quieta, vuelve por encima del 40 % de su alto y se cierra por debajo', () => {
    expect(shouldClose(0.39 * H, 0, H)).toBe(false)
    expect(shouldClose(0.41 * H, 0, H)).toBe(true)
  })
  it('con la velocidad que lleva: al 30 % y a 400 px/s acabaría por debajo del 40 % (proyección a 0,18 s)', () => {
    expect(shouldClose(0.3 * H, 400, H)).toBe(true)
    expect(shouldClose(0.3 * H, 300, H)).toBe(false)
  })
  it('tirando hacia arriba al soltar, vuelve aunque esté baja', () => {
    expect(shouldClose(0.45 * H, -800, H)).toBe(false)
  })
})

describe('velocityTracker', () => {
  it('mide en px/s con los últimos 80 ms', () => {
    const v = velocityTracker()
    v.add(0, 0)
    v.add(500, 100) // un tirón viejo que no cuenta
    v.add(510, 150)
    v.add(530, 170)
    v.add(550, 190)
    // 40 px en 40 ms
    expect(v.velocity()).toBeCloseTo(1000, 0)
  })
  it('sin dos muestras, o tras reset, 0', () => {
    const v = velocityTracker()
    expect(v.velocity()).toBe(0)
    v.add(10, 0)
    v.add(20, 10)
    v.reset()
    expect(v.velocity()).toBe(0)
  })
})

describe('veilFor', () => {
  it('va del 35 % arriba del todo a 0 abajo, sin salirse', () => {
    expect(veilFor(0, 500)).toBeCloseTo(0.35)
    expect(veilFor(250, 500)).toBeCloseTo(0.175)
    expect(veilFor(500, 500)).toBe(0)
    expect(veilFor(-40, 500)).toBeCloseTo(0.35)
    expect(veilFor(900, 500)).toBe(0)
  })
})

// Encargo 002 (M9): como Vaul, un desplazamiento rápido que llega arriba del todo y «se pasa» no cierra la hoja.
describe('pullReady (bajar es cerrar solo con el contenido 100 ms arriba)', () => {
  it('arriba del todo y quieto desde hace 100 ms o más, sí', () => {
    expect(PULL_DELAY).toBe(100)
    expect(pullReady(0, 100)).toBe(true)
    expect(pullReady(0, Infinity)).toBe(true)
  })
  it('recién llegado arriba (menos de 100 ms), no', () => {
    expect(pullReady(0, 99)).toBe(false)
    expect(pullReady(0, 0)).toBe(false)
  })
  it('con el contenido bajado, nunca', () => {
    expect(pullReady(1, Infinity)).toBe(false)
  })
})
