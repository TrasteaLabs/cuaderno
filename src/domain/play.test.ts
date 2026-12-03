import { describe, expect, it } from 'vitest'
import { bandLabel, bandSources, PLAY_BANDS, PLAY_MAX_MONTHS, PLAY_REVIEWED_AT, PLAY_SOURCES, playBand } from './play'

describe('playBand (H9, H10)', () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 2],
    [11, 9],
    [12, 12],
    [15, 15],
    [35, 30],
  ])('con %i meses, el tramo que empieza en %i', (months, from) => {
    expect(playBand(months)?.from).toBe(from)
  })

  it('el tramo nuevo empieza el día que cumple los meses justos (hasta excluido)', () => {
    expect(playBand(1)?.to).toBe(2)
    expect(playBand(2)?.from).toBe(2)
    expect(playBand(35)?.to).toBe(36)
  })

  it('antes de nacer y desde los 36 meses no hay tramo', () => {
    expect(PLAY_MAX_MONTHS).toBe(36)
    expect(playBand(-1)).toBeNull()
    expect(playBand(36)).toBeNull()
    expect(playBand(50)).toBeNull()
  })

  it('los diez tramos son contiguos de 0 a 36', () => {
    expect(PLAY_BANDS).toHaveLength(10)
    expect(PLAY_BANDS[0].from).toBe(0)
    expect(PLAY_BANDS[9].to).toBe(36)
    PLAY_BANDS.slice(1).forEach((b, i) => expect(b.from).toBe(PLAY_BANDS[i].to))
  })

  it('lleva la fecha de revisión del contenido', () => {
    expect(PLAY_REVIEWED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('bandLabel', () => {
  it.each([
    [0, 2, 'de 0 a 2 meses'],
    [15, 18, 'de 15 a 18 meses'],
    [18, 24, 'de 18 meses a 2 años'],
    [24, 30, 'de 2 años a 30 meses'],
    [30, 36, 'de 30 meses a 3 años'],
    [9, 12, 'de 9 a 12 meses'],
  ])('%i–%i', (from, to, label) => {
    expect(bandLabel({ from, to })).toBe(label)
  })
})

describe('bandSources', () => {
  it('sin repetidos y solo con fuentes de las ideas del tramo', () => {
    for (const band of PLAY_BANDS) {
      const got = bandSources(band)
      const ids = got.map((s) => s.id)
      expect(new Set(ids).size).toBe(ids.length)
      const used = new Set(band.ideas.flatMap((i) => i.sources))
      expect(new Set(ids)).toEqual(used)
      for (const s of got) expect(PLAY_SOURCES).toContainEqual(s)
    }
  })
})
