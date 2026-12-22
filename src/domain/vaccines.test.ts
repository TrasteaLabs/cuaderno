import { describe, expect, it } from 'vitest'
import { candidateDoses, doseOrdinal, doseStates, dueSoon, groupByAge, planOf, vaccineSummary } from './vaccines'
import { addMonths } from './dates'
import type { PlannedDose } from '../content/vaccines'
import type { Entry } from './types'

const given = (doseIds: string[], date: string): Entry<'vaccine'> =>
  ({ id: doseIds.join(), type: 'vaccine', date, data: { doseIds, name: 'x', files: [] } }) as unknown as Entry<'vaccine'>

describe('doseOrdinal (013: el número de dosis, sin total)', () => {
  const plan = planOf('andalucia')
  const dose = (id: string) => plan.doses.find((d) => d.id === id)!
  it('una vacuna de una sola dosis no lleva ordinal', () => {
    expect(doseOrdinal(plan, dose('vph'))).toBeNull()
    expect(doseOrdinal(plan, dose('vrs'))).toBeNull()
    expect(doseOrdinal(plan, dose('gripe'))).toBeNull()
  })
  it('una de varias dosis las numera: 1.ª y 2.ª', () => {
    expect(doseOrdinal(plan, dose('hexa-1'))).toBe('1.ª dosis')
    expect(doseOrdinal(plan, dose('hexa-2'))).toBe('2.ª dosis')
    expect(doseOrdinal(plan, dose('tv-1'))).toBe('1.ª dosis')
    expect(doseOrdinal(plan, dose('menacwy-12'))).toBe('3.ª dosis')
  })
  it('el número de la dosis manda: la 4.ª dice «4.ª dosis»', () => {
    expect(doseOrdinal(plan, dose('vnc-4'))).toBe('4.ª dosis')
    expect(doseOrdinal(plan, dose('dtpa-vpi-6'))).toBe('4.ª dosis')
  })
})

describe('calendario de vacunas', () => {
  const birth = '2026-03-10'
  it('marca puestas, pendientes y próximas', () => {
    const plan = planOf('comun')
    const states = doseStates(plan, birth, '2026-04-25', [])
    const hexa1 = states.find((s) => s.dose.id === 'hexa-1')!
    expect(hexa1.dueDate).toBe('2026-05-10')
    expect(hexa1.status).toBe('proxima')
    const after = doseStates(plan, birth, '2026-05-20', [given(['hexa-1', 'vnc-1'], '2026-05-12')])
    expect(after.find((s) => s.dose.id === 'hexa-1')!.status).toBe('puesta')
    expect(after.find((s) => s.dose.id === 'menb-1')!.status).toBe('pendiente')
  })

  it('una apuntada con fecha futura no cuenta como puesta hasta ese día', () => {
    const status = (day: string) => doseStates(planOf('comun'), birth, day, [given(['hexa-1'], '2026-05-18')]).find((s) => s.dose.id === 'hexa-1')!.status
    expect(status('2026-05-12')).toBe('pendiente')
    expect(status('2026-05-18')).toBe('puesta')
  })

  it('no avisa de estacionales ni opcionales', () => {
    const states = doseStates(planOf('comun'), birth, '2026-09-05', [])
    const ids = dueSoon(states, '2026-09-05').map((s) => s.dose.id)
    expect(ids).not.toContain('gripe')
    expect(ids).not.toContain('rv-3')
    expect(ids).toContain('hexa-2')
  })

  it('propone las dosis de la edad más cercana', () => {
    const states = doseStates(planOf('andalucia'), birth, '2026-07-12', [])
    expect(candidateDoses(states, '2026-07-12').map((s) => s.dose.id).sort()).toEqual(['hexa-2', 'menacwy-1', 'menb-2', 'rv-2', 'vnc-2'])
  })

  it('agrupa por edad', () => {
    const groups = groupByAge(doseStates(planOf('andalucia'), birth, birth, []))
    expect(groups.map((g) => g.label).slice(0, 4)).toEqual(['Al nacer', '2 meses', '4 meses', '6 meses'])
  })
})

describe('vaccineSummary (la línea de Vacunas en su expediente)', () => {
  const birth = '2026-10-26'
  const plan = planOf(undefined)
  /** Una vacuna por cada dosis que cumpla `which`, puesta el día que tocaba. */
  const put = (which: (d: PlannedDose) => boolean) => plan.doses.filter(which).map((d) => given([d.id], addMonths(birth, d.ageMonths)))
  /** Las dosis del calendario (ni estacionales ni opcionales) que ya tocaban en `at`. */
  const dueBy = (at: string) => (d: PlannedDose) => !d.seasonal && !d.optional && addMonths(birth, d.ageMonths) <= at

  it('resume el estado de las vacunas en una línea, con la fecha de la siguiente', () => {
    const at = '2027-01-03'
    expect(vaccineSummary(doseStates(plan, birth, at, []), at)).toBe('Sin apuntar: Hexavalente (1.ª), Neumococo (1.ª), Meningococo B (1.ª), Rotavirus (1.ª) · desde el 26 dic 2026')
    expect(vaccineSummary(doseStates(plan, birth, at, put(dueBy(at))), at)).toBe('Al día · las de los 4 meses, el 26 feb')
  })

  it('el día en que tocan no dice «Sin apuntar… desde» hoy, como si llegaran tarde: dice que tocan hoy', () => {
    const at = addMonths(birth, 2)
    expect(vaccineSummary(doseStates(plan, birth, at, put((d) => dueBy(at)(d) && d.ageMonths < 2)), at)).toBe('Tocan hoy: Hexavalente (1.ª), Neumococo (1.ª), Meningococo B (1.ª), Rotavirus (1.ª)')
    // Con alguna atrasada, sí: desde la más antigua.
    expect(vaccineSummary(doseStates(plan, birth, addMonths(birth, 4), []), addMonths(birth, 4))).toMatch(/^Sin apuntar: .* · desde el 26 dic 2026$/)
  })

  it('el VRS al nacer sin apuntar no impide «Al día»; la gripe no sale nunca como pendiente', () => {
    const at = addMonths(birth, 36)
    const summary = vaccineSummary(doseStates(plan, birth, at, put(dueBy(at))), at)
    expect(summary).toMatch(/^Al día/)
    expect(summary).not.toMatch(/VRS|Gripe/)
  })

  it('una dosis atrasada cuatro meses sigue pendiente aunque dueSoon no la vea', () => {
    // En Andalucía la tercera hexavalente es a los 11 meses: a los 15 lleva cuatro de retraso.
    const at = addMonths(birth, 15)
    const states = doseStates(plan, birth, at, put((d) => dueBy(at)(d) && d.id !== 'hexa-3'))
    expect(dueSoon(states, at).map((s) => s.dose.id)).not.toContain('hexa-3')
    expect(vaccineSummary(states, at)).toBe('Sin apuntar: Hexavalente (3.ª) · desde el 26 sep 2027')
  })

  it('a los 2 años, la siguiente es la de los 6 años con su fecha (y su año, que no es este)', () => {
    const at = addMonths(birth, 24)
    expect(vaccineSummary(doseStates(plan, birth, at, put(dueBy(at))), at)).toBe('Al día · la de los 6 años, el 26 oct 2032')
  })

  it('antes de nacer no dice «Al día»: dice cuándo son las primeras', () => {
    const at = '2026-10-01'
    expect(vaccineSummary(doseStates(plan, birth, at, []), at, { born: false })).toBe('Las de los 2 meses, el 26 dic')
  })

  it('con todo el calendario puesto, completo', () => {
    const at = addMonths(birth, 15 * 12)
    expect(vaccineSummary(doseStates(plan, birth, at, put(dueBy(at))), at)).toBe('Al día · calendario completo')
  })
})
