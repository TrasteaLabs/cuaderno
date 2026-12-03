import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALARM_SOURCES, ALARMS, ALARMS_REVIEWED_AT } from './alarms'

/** La investigación de la que salen (C6): `docs/investigacion/fiebre.json`, con sus fuentes. */
const research = JSON.parse(readFileSync(new URL('../../docs/investigacion/fiebre.json', import.meta.url), 'utf8')) as {
  sources: { id: string; org: string; title: string; url: string }[]
}
const byId = new Map(research.sources.map((s) => [s.id, s]))

/** Lo que es pauta de medicina (D45, D89): nada de esto en una regla. */
const DOSE = /dosis|\bmg\b|\bml\b|miligram|mililitr|gotas|jarabe|supositori|cucharad|paracetamol|ibuprofeno|antit[eé]rmic|cada \d+ ?h|medicin|medicamento|pastilla/i

describe('Las señales de alarma (H19, C6)', () => {
  it('son pocas, con id único, raíces y un texto nuestro', () => {
    expect(ALARMS.length).toBeGreaterThanOrEqual(5)
    expect(ALARMS.length).toBeLessThanOrEqual(20)
    expect(new Set(ALARMS.map((r) => r.id)).size).toBe(ALARMS.length)
    for (const r of ALARMS) {
      expect(r.patterns.length, r.id).toBeGreaterThan(0)
      for (const g of r.patterns) expect(g.length, r.id).toBeGreaterThan(0)
      expect(r.title.length, r.id).toBeGreaterThan(10)
      expect(r.text.length, r.id).toBeGreaterThan(20)
      if (r.call) expect(r.action, r.id).toBe('urgencias')
    }
  })

  it('cada regla tiene fuentes que existen en la investigación, solidez y fecha de revisión', () => {
    for (const r of ALARMS) {
      expect(r.sourceIds.length, r.id).toBeGreaterThan(0)
      for (const id of r.sourceIds) {
        expect(byId.has(id), `${r.id}: ${id}`).toBe(true)
        expect(ALARM_SOURCES[id], `${r.id}: ${id}`).toBeDefined()
      }
      expect(['consenso', 'recomendacion', 'orientativo']).toContain(r.strength)
      expect(r.reviewedAt, r.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(r.reviewedAt).toBe(ALARMS_REVIEWED_AT)
    }
  })

  it('las fuentes copiadas dicen lo mismo que la investigación', () => {
    for (const [id, s] of Object.entries(ALARM_SOURCES)) {
      const r = byId.get(id)
      expect(r, id).toBeDefined()
      expect({ id: s.id, org: s.org, title: s.title, url: s.url }).toEqual({ id: r!.id, org: r!.org, title: r!.title, url: r!.url })
    }
  })

  it('ninguna habla de dosis ni de medicinas', () => {
    for (const r of ALARMS) expect(`${r.title} ${r.text}`, r.id).not.toMatch(DOSE)
  })

  it('las raíces van normalizadas: minúsculas y sin tildes', () => {
    for (const r of ALARMS) for (const g of r.patterns) for (const root of g) expect(root, r.id).toMatch(/^[a-z0-9ñ ]+$/)
  })

  it('como mínimo, las del plan: fiebre con menos de 3 meses, respirar, manchas, convulsiones y que no se despierta', () => {
    const ids = ALARMS.map((r) => r.id)
    for (const id of ['fiebre-menos-3-meses', 'respirar', 'manchas-no-se-borran', 'convulsion', 'no-despierta']) expect(ids).toContain(id)
    const under3 = ALARMS.find((r) => r.id === 'fiebre-menos-3-meses')!
    expect(under3.action).toBe('urgencias')
    expect(under3.maxAgeDays).toBeGreaterThanOrEqual(89)
    expect(under3.maxAgeDays).toBeLessThanOrEqual(93)
  })

  it('las urgentes van antes que las del pediatra (sale la primera que casa)', () => {
    const first = ALARMS.findIndex((r) => r.action === 'pediatra')
    expect(first).toBeGreaterThan(0)
    expect(ALARMS.slice(first).every((r) => r.action === 'pediatra')).toBe(true)
  })
})
