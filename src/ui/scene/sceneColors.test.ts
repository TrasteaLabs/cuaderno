import { describe, expect, it } from 'vitest'
import { DEFAULT_SCENE_COLORS, SCENE_BANDS, sceneBackground, sceneFromColors, toOklch, type SceneColors } from './sceneColors'

// Las fotos de la maqueta (variante-b.html, ESCENAS)
const WHITE: SceneColors = ['#fbfaf7', '#f0eee9', '#e8ebee']
const BLACK: SceneColors = ['#3a2a1e', '#5a3f2b', '#1a1411']
const SUNSET: SceneColors = ['#f2a36f', '#f5c9a0', '#d6a9c4']
const EPS = 0.006 // el redondeo a 0–255 mueve la luminosidad unas milésimas

describe('sceneFromColors', () => {
  for (const theme of ['light', 'dark'] as const) {
    const band = SCENE_BANDS[theme]
    for (const [name, colors] of [['casi blanca', WHITE], ['casi negra', BLACK], ['atardecer', SUNSET]] as const) {
      it(`${theme} · una foto ${name} queda dentro de la banda`, () => {
        const { spots, base } = sceneFromColors(colors, theme)
        for (const spot of spots) {
          const [L, C] = toOklch(spot)
          expect(L).toBeGreaterThanOrEqual(band.l[0] - EPS)
          expect(L).toBeLessThanOrEqual(band.l[1] + EPS)
          expect(C).toBeLessThanOrEqual(band.cMax + EPS)
        }
        const [bL, bC] = toOklch(base)
        expect(bL).toBeCloseTo(band.baseL, 2)
        expect(bC).toBeLessThanOrEqual(band.baseC + EPS)
      })
    }
  }

  it('sin fotos, los colores por defecto son salvia y nube', () => {
    expect(DEFAULT_SCENE_COLORS).toEqual(['#a8c3ac', '#cfe0d2', '#e6efe7'])
    const { spots } = sceneFromColors(DEFAULT_SCENE_COLORS, 'light')
    for (const spot of spots) {
      const [, , H] = toOklch(spot)
      // tono verde (salvia): entre 100° y 180°
      const deg = ((H * 180) / Math.PI + 360) % 360
      expect(deg).toBeGreaterThan(100)
      expect(deg).toBeLessThan(180)
    }
  })

  it('el fondo lleva las tres manchas y la base', () => {
    const bg = sceneBackground(sceneFromColors(DEFAULT_SCENE_COLORS, 'light'))
    expect(bg.match(/radial-gradient/g)).toHaveLength(3)
    expect(bg).toMatch(/rgba\(\d+,\d+,\d+,1\)$/)
  })
})
