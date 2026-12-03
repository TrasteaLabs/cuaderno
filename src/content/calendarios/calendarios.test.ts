import { describe, expect, it } from 'vitest'
import { REGIONS, VACCINE_PLANS, type PlannedDose, type VaccinePlan } from '../vaccines'
import { doseStates, inCohort } from '../../domain/vaccines'

/**
 * Los calendarios de cada territorio (018): lo que no puede romperse al transcribirlos. Que cada dosis diga lo que dice
 * su fuente lo comprueba otra persona, dosis a dosis, contra `docs/investigacion/vacunas-comunidades/`.
 */
// Todos los de la carpeta, también los que aún no están en `VACCINE_PLANS`: así se prueban al escribirlos.
const modules = import.meta.glob<Record<string, unknown>>(['./*.ts', '!./*.test.ts', '!./base.ts'], { eager: true })
const plans = Object.values(modules)
  .flatMap((m) => Object.values(m))
  .filter((p): p is VaccinePlan => typeof p === 'object' && p !== null && 'doses' in p && 'authority' in p)

/**
 * Los ids que existen (ver `base.ts`): la misma dosis, el mismo id en todos los calendarios. Uno nuevo se añade aquí a
 * propósito, nunca por una errata (una errata haría que lo ya puesto saliera «fuera de este calendario»).
 */
const KNOWN_IDS =
  /^(vrs|gripe|hexa-[123]|vnc-[1-4]|menb-[123]|menb-12|rv-[123]|menc-[12]|menacwy-(1|2|12)|tv-[12]|vvz-[12]|ha-[12]|dtpa-vpi-6|vph|td-14|tdpa-14|tdpa-12)$/

/** Fechas de nacimiento para probar las cohortes: los cortes de todos los calendarios y un día a cada lado. */
function births(): string[] {
  const cuts = plans.flatMap((p) => p.doses.flatMap((d) => [d.bornFrom, d.bornUntil])).filter((x): x is string => !!x)
  const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10)
  return [...new Set(['2014-06-01', '2020-01-01', '2026-10-01', ...cuts.flatMap((c) => [shift(c, -1), c, shift(c, 1)])])]
}

const texts = (p: VaccinePlan) => [p.title, p.authority, p.source.title, p.warning?.text, ...(p.groupNotes ?? []), ...p.doses.flatMap((d) => [d.name, d.covers, d.note, d.when]), p.campaign?.vrs?.text, p.campaign?.flu?.text]

describe('Calendarios por territorio', () => {
  it.each(plans.map((p) => [p.id, p] as const))('%s: fuente, organismo y fecha', (_, p) => {
    expect(p.authority).not.toBe('')
    expect(p.source.url).toMatch(/^https:\/\//)
    expect(p.reviewedAt).toMatch(/^2026-\d{2}-\d{2}$/)
    if (p.since) expect(p.since).toMatch(/^2026-\d{2}-\d{2}$/)
    if (p.documentYear) expect(p.documentYear).toBeLessThan(2026)
    if (p.warning) expect(p.warning.url).toMatch(/^https:\/\//)
  })

  it.each(plans.map((p) => [p.id, p] as const))('%s: ids conocidos, y ninguno dos veces para el mismo niño', (_, p) => {
    for (const d of p.doses) expect(d.id, `${p.id}: ${d.id}`).toMatch(KNOWN_IDS)
    for (const birth of births()) {
      const ids = p.doses.filter((d) => inCohort(d, birth)).map((d) => d.id)
      expect(new Set(ids).size, `${p.id}, nacido el ${birth}`).toBe(ids.length)
    }
  })

  it.each(plans.map((p) => [p.id, p] as const))('%s: dosis bien formadas', (_, p) => {
    const ok = (d: PlannedDose) => d.ageMonths >= 0 && d.doseNumber >= 1 && (!d.bornFrom || !d.bornUntil || d.bornFrom <= d.bornUntil)
    for (const d of p.doses) expect(ok(d), `${p.id}: ${d.id}`).toBe(true)
    // Las dos del calendario de siempre: VRS y gripe, por campaña.
    expect(p.doses.filter((d) => d.seasonal).map((d) => d.id)).toEqual(['vrs', 'gripe'])
    expect(doseStates(p, '2026-01-10', '2026-11-30', []).length).toBeGreaterThan(10)
  })

  it.each(plans.map((p) => [p.id, p] as const))('%s: la campaña 2026-27, con su fuente', (_, p) => {
    expect(p.campaign?.season).toBe('2026-27')
    expect(p.campaign?.reviewedAt).toMatch(/^2026-\d{2}-\d{2}$/)
    for (const part of [p.campaign?.vrs, p.campaign?.flu]) if (part) expect(part.source.url).toMatch(/^https:\/\//)
  })

  it.each(plans.map((p) => [p.id, p] as const))('%s: nada sin verificar ni que valore', (_, p) => {
    const banned = /NO VERIFICADO|sin verificar|retraso|te falta|os falta|atrasad/i
    expect(banned.test('vais con retraso')).toBe(true)
    for (const t of texts(p)) if (t) expect(t).not.toMatch(banned)
  })

  it('los ids del común y de Andalucía no cambian nunca (hay vacunas apuntadas con ellos)', () => {
    const ids = (p: VaccinePlan) => p.doses.map((d) => d.id).join(' ')
    expect(ids(VACCINE_PLANS.comun)).toBe('vrs hexa-1 vnc-1 menb-1 rv-1 hexa-2 vnc-2 menb-2 menc-1 rv-2 rv-3 gripe hexa-3 vnc-3 tv-1 menb-3 menc-2 vvz-1 tv-2 vvz-2 dtpa-vpi-6 vph menacwy-12 td-14')
    expect(ids(VACCINE_PLANS.andalucia)).toBe('vrs hexa-1 vnc-1 menb-1 rv-1 hexa-2 vnc-2 menb-2 menacwy-1 rv-2 vnc-3 gripe hexa-3 vnc-4 tv-1 menacwy-2 menb-3 vvz-1 tv-2 vvz-2 dtpa-vpi-6 vph menacwy-12 tdpa-14')
  })

  it('cada fichero es un calendario y todos están en la lista', () => {
    expect(plans.length).toBe(Object.keys(modules).length)
    for (const p of plans) expect(VACCINE_PLANS[p.id], p.id).toBe(p)
  })

  it('cada calendario está en su clave', () => {
    for (const [key, p] of Object.entries(VACCINE_PLANS)) expect(p?.id).toBe(key)
    for (const key of Object.keys(VACCINE_PLANS)) expect(['comun', ...REGIONS]).toContain(key)
  })
})

describe('Los tres patrones (018)', () => {
  it('Galicia: la 2.ª de triple vírica, a los 2 años desde la cohorte de 2024 y durante 2026 para la de 2023', () => {
    const tv2 = (birth: string) => doseStates(VACCINE_PLANS.galicia!, birth, '2026-11-30', []).find((s) => s.dose.id === 'tv-2')
    expect(tv2('2024-01-01')!.dueDate).toBe('2026-01-01')
    expect(tv2('2023-12-31')!.dose.note).toContain('durante 2026')
    expect(tv2('2022-12-31')).toBeUndefined()
    expect(doseStates(VACCINE_PLANS.galicia!, '2023-07-31', '2026-11-30', []).some((s) => s.dose.id === 'rv-1')).toBe(false)
    expect(VACCINE_PLANS.galicia!.since).toBe('2026-06-01')
  })

  it('Cataluña: rangos y curso, y el año del documento', () => {
    const c = VACCINE_PLANS.cataluna!
    expect(c.documentYear).toBe(2025)
    expect(c.doses.filter((d) => d.when === '6.º de Primaria (11-12 años)').map((d) => d.id)).toEqual(['tdpa-12', 'menacwy-12', 'vph'])
    expect(c.doses.some((d) => d.id === 'td-14')).toBe(false)
  })

  it('Ceuta: el común con su aviso, y sin campaña de VRS verificada', () => {
    const c = VACCINE_PLANS.ceuta!
    expect(c.doses).toEqual(VACCINE_PLANS.comun.doses)
    expect(c.warning?.url).toContain('ceuta.es')
    expect(c.campaign?.vrs).toBeNull()
    expect(c.campaign?.flu?.text).toContain('30 de octubre de 2026')
  })
})
