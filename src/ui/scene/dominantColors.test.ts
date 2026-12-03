import { describe, expect, it } from 'vitest'
import { dominantColors } from './dominantColors'
import { SCENE_BANDS, sceneFromColors, toOklch } from './sceneColors'

const SIZE = 32

/** Una miniatura de 32 × 32 en RGBA, pintada píxel a píxel. */
function image(paint: (x: number, y: number) => readonly [number, number, number, number?]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b, a = 255] = paint(x, y)
      out.set([r, g, b, a], (y * SIZE + x) * 4)
    }
  return out
}

const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const near = (hex: string, rgb: number[], tol = 12) => rgbOf(hex).every((v, i) => Math.abs(v - rgb[i]) <= tol)

describe('dominantColors', () => {
  it('una imagen lisa da tres veces su color', () => {
    const colors = dominantColors(image(() => [200, 120, 90]))
    expect(colors).toHaveLength(3)
    for (const c of colors) {
      expect(c).toMatch(/^#[0-9a-f]{6}$/)
      expect(near(c, [200, 120, 90])).toBe(true)
    }
  })

  it('de dos colores, el que más ocupa primero y luego el otro', () => {
    // Tres cuartos de cielo arriba, un cuarto de hierba abajo.
    const colors = dominantColors(image((_, y) => (y < 24 ? [120, 170, 220] : [70, 140, 60])))
    expect(near(colors[0], [120, 170, 220])).toBe(true)
    expect(near(colors[1], [70, 140, 60])).toBe(true)
    // El tercero repite uno de los dos: nunca se inventa un color que no está.
    expect(near(colors[2], [120, 170, 220]) || near(colors[2], [70, 140, 60])).toBe(true)
  })

  it('casi blanca: colores casi blancos', () => {
    const colors = dominantColors(image((x) => [250 - (x % 3), 248, 244]))
    for (const c of colors) expect(Math.min(...rgbOf(c))).toBeGreaterThan(230)
  })

  it('casi negra: colores casi negros', () => {
    const colors = dominantColors(image((x) => [18 + (x % 3), 14, 12]))
    for (const c of colors) expect(Math.max(...rgbOf(c))).toBeLessThan(40)
  })

  it('los píxeles transparentes no cuentan', () => {
    const colors = dominantColors(image((x) => (x < 28 ? [0, 0, 0, 0] : [200, 120, 90])))
    for (const c of colors) expect(near(c, [200, 120, 90])).toBe(true)
  })

  it('del todo transparente, no rompe: tres colores válidos', () => {
    const colors = dominantColors(image(() => [0, 0, 0, 0]))
    for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('de una foto a la escena (H3, H5)', () => {
  // Una foto como las de verdad: cielo con degradado, una cara con ruido y suelo oscuro.
  const photo = image((x, y) => {
    const n = ((x * 7 + y * 13) % 11) - 5
    if (y < 12) return [110 + y * 4 + n, 160 + y * 2 + n, 215 + n]
    if (x > 10 && x < 22 && y < 26) return [225 + n, 170 + n, 140 + n]
    return [40 + n, 55 + n, 30 + n]
  })

  for (const theme of ['light', 'dark'] as const) {
    it(`${theme} · los colores de una foto quedan dentro de la banda`, () => {
      const band = SCENE_BANDS[theme]
      const { spots } = sceneFromColors(dominantColors(photo), theme)
      for (const spot of spots) {
        const [L, C] = toOklch(spot)
        expect(L).toBeGreaterThanOrEqual(band.l[0] - 0.006)
        expect(L).toBeLessThanOrEqual(band.l[1] + 0.006)
        expect(C).toBeLessThanOrEqual(band.cMax + 0.006)
      }
    })
  }
})
