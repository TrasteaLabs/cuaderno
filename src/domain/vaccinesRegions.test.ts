import { describe, expect, it } from 'vitest'
import { doseStates, dueSoon, groupByAge, outsidePlan, planOf, planForChild, vaccineSummary } from './vaccines'
import { regionOf } from './region'
import { VACCINE_PLANS, type VaccinePlan } from '../content/vaccines'
import type { Entry } from './types'

/**
 * El modelo de los calendarios por territorio (018): cohortes por fecha de nacimiento, rangos y cursos, y lo puesto
 * fuera del calendario elegido. Con calendarios de prueba: los de verdad tienen sus propios tests.
 */
const given = (doseIds: string[], date: string): Entry<'vaccine'> =>
  ({ id: doseIds.join(), type: 'vaccine', date, data: { doseIds, name: 'Vacuna apuntada', files: [] } }) as unknown as Entry<'vaccine'>

const PLAN: VaccinePlan = {
  id: 'galicia',
  title: 'Calendario de prueba',
  authority: 'Prueba',
  source: { title: 'Prueba', url: 'https://example.org' },
  reviewedAt: '2026-11-30',
  doses: [
    { id: 'hexa-1', ageMonths: 2, name: 'Hexavalente', covers: 'x', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 24, name: 'Triple vírica', covers: 'x', doseNumber: 2, bornFrom: '2024-01-01' },
    { id: 'tv-2-antes', ageMonths: 36, name: 'Triple vírica', covers: 'x', doseNumber: 2, bornUntil: '2023-12-31' },
    { id: 'vph', ageMonths: 132, name: 'VPH', covers: 'x', doseNumber: 1, when: '6.º de Primaria' },
    { id: 'dtpa-vpi-6', ageMonths: 132, name: 'DTPa-VPI', covers: 'x', doseNumber: 4 },
  ],
}

describe('Qué calendario', () => {
  it('sin valor, el andaluz de siempre; uno que no conoce, el común', () => {
    expect(planOf(undefined).id).toBe('andalucia')
    expect(planOf(null).id).toBe('andalucia')
    expect(planOf('andalucia').id).toBe('andalucia')
    expect(planOf('comun').id).toBe('comun')
    expect(planOf('marte').id).toBe('comun')
    expect(planForChild({ data: {} }).id).toBe('andalucia')
    expect(planForChild({ data: { vaccinePlan: 'comun' } }).id).toBe('comun')
  })

  it('regionOf: el territorio, sin vacunas de por medio', () => {
    const c = (vaccinePlan?: string) => ({ data: { vaccinePlan } }) as Entry<'child'>
    expect(regionOf(c())).toBe('andalucia')
    expect(regionOf(c('andalucia'))).toBe('andalucia')
    expect(regionOf(c('galicia'))).toBe('galicia')
    expect(regionOf(c('comun'))).toBeNull()
    expect(regionOf(c('marte'))).toBeNull()
  })

  it('cada calendario lleva su organismo', () => {
    expect(VACCINE_PLANS.andalucia.authority).toBe('Junta de Andalucía')
    expect(VACCINE_PLANS.comun.authority).toBe('Ministerio de Sanidad')
  })
})

describe('Cohortes por fecha de nacimiento', () => {
  it('dos niños a cada lado del corte tienen dosis distintas', () => {
    const before = doseStates(PLAN, '2023-12-31', '2026-11-30', []).map((s) => s.dose.id)
    const after = doseStates(PLAN, '2024-01-01', '2026-11-30', []).map((s) => s.dose.id)
    expect(before).toContain('tv-2-antes')
    expect(before).not.toContain('tv-2')
    expect(after).toContain('tv-2')
    expect(after).not.toContain('tv-2-antes')
  })
})

describe('Rangos y cursos', () => {
  it('ordena y avisa por la edad de inicio y enseña su etiqueta', () => {
    const birth = '2015-01-10'
    const states = doseStates(PLAN, birth, '2025-11-20', [])
    const vph = states.find((s) => s.dose.id === 'vph')!
    expect(vph.dueDate).toBe('2026-01-10')
    expect(vph.status).toBe('futura')
    const groups = groupByAge(states)
    expect(groups.map((g) => g.label).slice(-2)).toEqual(['11 años', '6.º de Primaria'])
    expect(dueSoon(doseStates(PLAN, birth, '2025-12-25', []), '2025-12-25').map((s) => s.dose.id)).toContain('vph')
  })

  it('el resumen nombra el curso', () => {
    const plan: VaccinePlan = { ...PLAN, doses: [PLAN.doses[3]] }
    expect(vaccineSummary(doseStates(plan, '2015-01-10', '2025-09-01', []), '2025-09-01')).toMatch(/^Al día · la de 6\.º de Primaria, el 10 ene/)
  })
})

describe('Lo puesto fuera de este calendario', () => {
  it('cambiar de calendario conserva lo puesto: lo que no está en el nuevo se ve aparte, nunca desaparece', () => {
    const birth = '2025-01-10'
    const put = [given(['hexa-1', 'vnc-4'], '2025-03-10'), given(['menacwy-1'], '2025-05-10')]
    const and = doseStates(planOf('andalucia'), birth, '2026-01-01', put)
    expect(and.filter((s) => s.status === 'puesta').map((s) => s.dose.id).sort()).toEqual(['hexa-1', 'menacwy-1', 'vnc-4'])
    expect(outsidePlan(planOf('andalucia'), birth, put)).toEqual([])
    // En el común no hay ni la 4.ª de neumococo ni MenACWY a los 4 meses.
    const out = outsidePlan(planOf('comun'), birth, put)
    expect(out.map((o) => o.doseId)).toEqual(['vnc-4', 'menacwy-1'])
    expect(out[0].name).toBe('Neumococo (VNC20) · 4.ª dosis')
    expect(doseStates(planOf('comun'), birth, '2026-01-01', put).find((s) => s.dose.id === 'hexa-1')!.status).toBe('puesta')
  })

  it('una dosis que ningún calendario conoce se ve con el nombre de la vacuna', () => {
    expect(outsidePlan(planOf('comun'), '2025-01-10', [given(['fiebre-amarilla'], '2025-06-01')])).toMatchObject([{ doseId: 'fiebre-amarilla', name: 'Vacuna apuntada' }])
  })

  it('una dosis de otra cohorte del mismo calendario también va fuera', () => {
    expect(outsidePlan(PLAN, '2024-02-01', [given(['tv-2-antes'], '2026-01-01')]).map((o) => o.doseId)).toEqual(['tv-2-antes'])
  })
})
