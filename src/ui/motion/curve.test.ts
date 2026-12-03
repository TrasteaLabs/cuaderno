import { describe, expect, it } from 'vitest'
import { bezier, parseCurve } from './curve'

// Encargo 012 (Cristal 1.6, D27): las curvas de la hoja y del pulsado, evaluadas desde JS como las pinta el navegador.
describe('bezier', () => {
  it('empieza en 0, acaba en 1 y la lineal es la identidad', () => {
    const lin = bezier(0, 0, 1, 1)
    for (const t of [0, 0.25, 0.5, 0.9, 1]) expect(lin(t)).toBeCloseTo(t, 5)
    const hoja = bezier(0.32, 0.72, 0, 1)
    expect(hoja(0)).toBe(0)
    expect(hoja(1)).toBe(1)
  })

  it('--ease-hoja va deprisa al principio y frena al final, sin pasarse (sin rebote)', () => {
    const hoja = bezier(0.32, 0.72, 0, 1)
    expect(hoja(0.25)).toBeGreaterThan(0.5)
    let prev = 0
    for (let t = 0.01; t <= 1; t += 0.01) {
      const v = hoja(t)
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9)
      expect(v).toBeLessThanOrEqual(1 + 1e-9)
      prev = v
    }
  })

  it('--ease-out (0.23, 1, 0.32, 1) a mitad de tiempo ya casi ha llegado', () => {
    expect(bezier(0.23, 1, 0.32, 1)(0.5)).toBeGreaterThan(0.9)
  })

  it('lee las curvas de tokens.css; si no puede, la lineal', () => {
    expect(parseCurve('cubic-bezier(0.32, 0.72, 0, 1)')(0.25)).toBeCloseTo(bezier(0.32, 0.72, 0, 1)(0.25), 6)
    expect(parseCurve('')(0.3)).toBeCloseTo(0.3)
  })
})
