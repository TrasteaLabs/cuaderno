import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import development from './development.json'
import feeding from './feeding.json'
import play from './play.json'
import prep from './feedingPrep.json'
import sleep from './sleep.json'
import who from './who-girls.json'
import { AID_TERRITORIES, ESTADO } from './aids'
import { ALARMS_REVIEWED_AT } from './alarms'
import type { Region } from './calendarios/base'
import { PROCEDURES_REVIEWED_AT } from './procedures'
import { VACCINE_PLANS, type PlanId } from './vaccines'
import { CONTENT_BLOCKS, nextReview } from './revision'

const PLAN_IDS = Object.keys(VACCINE_PLANS) as PlanId[]
const AID_REGIONS = Object.keys(AID_TERRITORIES) as Region[]
const md = readFileSync(new URL('./REVISION.md', import.meta.url), 'utf8')
/** Las filas de la tabla de REVISION.md: `| id | bloque | revisado | cada | próxima | … |`. */
const rows = new Map(
  md
    .split('\n')
    .filter((l) => /^\| `[a-z-]+` \|/.test(l))
    .map((l) => l.split('|').map((c) => c.trim()))
    .map((c) => [c[1].replace(/`/g, ''), { reviewedAt: c[3], every: c[4], next: c[5] }]),
)

describe('el contenido que caduca', () => {
  it('cada bloque está en REVISION.md con la misma fecha, la misma frecuencia y el mismo mes de revisión', () => {
    expect(CONTENT_BLOCKS.map((b) => b.id)).toEqual([...PLAN_IDS.map((p) => `vacunas-${p}`), ...PLAN_IDS.map((p) => `campana-${p}`), 'ayudas-estado', ...AID_REGIONS.map((r) => `ayudas-${r}`), 'desarrollo', 'crecimiento', 'alimentacion', 'sueno', 'tramites-estado', ...AID_REGIONS.map((r) => `tramites-${r}`), 'alarmas', 'juego'])
    expect(AID_REGIONS).toHaveLength(19)
    expect([...rows.keys()].sort()).toEqual(CONTENT_BLOCKS.map((b) => b.id).sort())
    for (const b of CONTENT_BLOCKS) {
      expect(b.reviewedAt, b.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(rows.get(b.id), b.id).toEqual({ reviewedAt: b.reviewedAt, every: b.every, next: nextReview(b) })
    }
  })

  it('la fecha de cada bloque es la de su módulo, sin copiarla a mano', () => {
    const at = Object.fromEntries(CONTENT_BLOCKS.map((b) => [b.id, b.reviewedAt]))
    expect(at).toEqual({
      ...Object.fromEntries(PLAN_IDS.map((p) => [`vacunas-${p}`, VACCINE_PLANS[p].reviewedAt])),
      ...Object.fromEntries(PLAN_IDS.map((p) => [`campana-${p}`, VACCINE_PLANS[p].campaign!.reviewedAt])),
      'ayudas-estado': ESTADO.aidsReviewedAt,
      ...Object.fromEntries(AID_REGIONS.map((r) => [`ayudas-${r}`, AID_TERRITORIES[r].aidsReviewedAt])),
      desarrollo: development.reviewedAt,
      crecimiento: who.source.retrievedAt,
      alimentacion: [feeding.reviewedAt, prep.reviewedAt].sort()[0],
      sueno: sleep.reviewedAt,
      'tramites-estado': PROCEDURES_REVIEWED_AT,
      ...Object.fromEntries(AID_REGIONS.map((r) => [`tramites-${r}`, AID_TERRITORIES[r].proceduresReviewedAt])),
      alarmas: ALARMS_REVIEWED_AT,
      juego: play.reviewedAt,
    })
  })

  it('los de enero se revisan el enero siguiente, los de septiembre el septiembre siguiente; los demás, al año en su mes', () => {
    expect(nextReview({ reviewedAt: '2026-10-08', every: 'enero' })).toBe('2027-01')
    expect(nextReview({ reviewedAt: '2027-01-15', every: 'enero' })).toBe('2028-01')
    expect(nextReview({ reviewedAt: '2026-10-19', every: 'anual' })).toBe('2027-10')
    expect(nextReview({ reviewedAt: '2026-11-30', every: 'septiembre' })).toBe('2027-09')
    expect(nextReview({ reviewedAt: '2027-03-10', every: 'septiembre' })).toBe('2027-09')
    expect(nextReview({ reviewedAt: '2027-09-01', every: 'septiembre' })).toBe('2028-09')
    expect(CONTENT_BLOCKS.filter((b) => b.every === 'enero').map((b) => b.id)).toEqual([...PLAN_IDS.map((p) => `vacunas-${p}`), 'ayudas-estado', ...AID_REGIONS.map((r) => `ayudas-${r}`), 'tramites-estado', ...AID_REGIONS.map((r) => `tramites-${r}`)])
    expect(CONTENT_BLOCKS.filter((b) => b.every === 'septiembre').map((b) => b.id)).toEqual(PLAN_IDS.map((p) => `campana-${p}`))
  })
})
