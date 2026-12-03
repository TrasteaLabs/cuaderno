import { describe, expect, it } from 'vitest'
import { containBox, flight, type Box } from './flight'

const stage: Box = { left: 0, top: 0, width: 400, height: 800 }

/** Aplica el `transform` y el `clip-path` de `flight` a la foto encajada y devuelve la caja que se ve. */
function visible(f: ReturnType<typeof flight>, aspect: number): Box {
  const [dx, dy, s] = f.transform.match(/-?[\d.]+/g)!.map(Number)
  const [top, right, bottom, left] = f.clip.match(/-?[\d.]+/g)!.slice(0, 4).map(Number)
  const img = containBox(stage, aspect)
  // Lo que deja el recorte, en coordenadas del área sin transformar.
  const a = { left: Math.max(left, img.left), top: Math.max(top, img.top), right: Math.min(stage.width - right, img.left + img.width), bottom: Math.min(stage.height - bottom, img.top + img.height) }
  const cx = stage.width / 2
  const cy = stage.height / 2
  const map = (x: number, y: number) => [cx + (x - cx) * s + dx, cy + (y - cy) * s + dy]
  const [l, t] = map(a.left, a.top)
  const [r, b] = map(a.right, a.bottom)
  return { left: l, top: t, width: r - l, height: b - t }
}

describe('El viaje de la foto (D64)', () => {
  it('encaja la foto entera en la pantalla', () => {
    const round = (b: Box) => Object.values(b).map((n) => Math.round(n * 100) / 100)
    expect(round(containBox(stage, 4 / 3))).toEqual([0, 250, 400, 300])
    expect(round(containBox(stage, 1 / 4))).toEqual([100, 0, 200, 800])
  })

  it('una foto apaisada sobre una miniatura cuadrada la llena, recortando los lados', () => {
    const thumb = { left: 20, top: 100, width: 150, height: 150 }
    const v = visible(flight(stage, 4 / 3, thumb), 4 / 3)
    expect(v.left).toBeCloseTo(20, 1)
    expect(v.top).toBeCloseTo(100, 1)
    expect(v.width).toBeCloseTo(150, 1)
    expect(v.height).toBeCloseTo(150, 1)
  })

  it('una foto vertical sobre una miniatura 4:5 de todo el ancho', () => {
    const thumb = { left: 0, top: 60, width: 400, height: 500 }
    const v = visible(flight(stage, 3 / 4, thumb), 3 / 4)
    expect(v.left).toBeCloseTo(0, 1)
    expect(v.top).toBeCloseTo(60, 1)
    expect(v.width).toBeCloseTo(400, 1)
    expect(v.height).toBeCloseTo(500, 1)
  })

  it('el radio de la miniatura se reduce con la escala', () => {
    const f = flight(stage, 1, { left: 0, top: 0, width: 100, height: 100 }, 12)
    // La foto cuadrada mide 400 en el visor: escala 0,25, así que el radio sin transformar es 48.
    expect(f.clip.endsWith('round 48.00px)')).toBe(true)
  })
})
