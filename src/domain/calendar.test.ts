import { describe, expect, it } from 'vitest'
import { isAppointment, monthGrid, plannedItems, shiftMonth } from './calendar'
import type { ChildData, Entry } from './types'

const child = { name: 'Lucía', birthDate: '2026-10-14', born: true } as ChildData

const proc = (id: string, data: Partial<Entry<'procedure'>['data']>) =>
  ({ id, type: 'procedure', data: { title: 'Trámite', category: 'otros', status: 'pendiente', dueDate: null, files: [], documentIds: [], history: [], ...data } }) as unknown as Entry<'procedure'>

describe('Calendario (D44)', () => {
  it('monta el mes en semanas de lunes a domingo', () => {
    const weeks = monthGrid('2026-10')
    // El 1 de octubre de 2026 es jueves: tres huecos delante.
    expect(weeks[0]).toEqual([null, null, null, '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'])
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    expect(weeks.flat().filter(Boolean)).toHaveLength(31)
    expect(weeks.at(-1)!.at(-1)).toBeNull()
  })

  it('pasa de mes y de año', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
  })

  it('pone las vacunas, los cumplemeses y los plazos en su día', () => {
    const items = plannedItems(child, '2026-12-01', '2026-12-31', '2026-10-17', [], [proc('p1', { title: 'Empadronamiento', dueDate: '2026-12-10' }), proc('p2', { title: 'Hecho', dueDate: '2026-12-11', status: 'hecho' })])
    expect(items.map((i) => [i.date, i.title])).toEqual([
      ['2026-12-10', 'Empadronamiento'],
      ['2026-12-14', 'Vacunas de los 2 meses'],
      ['2026-12-14', 'Cumple 2 meses'],
    ])
  })

  it('las vacunas ya registradas no salen; las que pasaron sin registrar, sí', () => {
    const given = [{ id: 'v', type: 'vaccine', data: { name: 'Hexavalente', doseIds: ['hexa-1'] } }] as unknown as Entry<'vaccine'>[]
    const later = plannedItems(child, '2026-12-14', '2026-12-14', '2027-01-10', given, [])
    const vac = later.find((i) => i.id === 'vac-2')!
    expect(vac.detail).not.toContain('Hexavalente')
    expect(vac.detail).toContain('sin registrar')
  })

  it('después de los 3 años, solo los cumpleaños', () => {
    const items = plannedItems(child, '2029-11-01', '2030-10-31', '2029-11-01', [], [])
    expect(items.map((i) => i.title)).toEqual(['Cumple 4 años'])
  })

  it('antes de nacer, la fecha prevista', () => {
    const items = plannedItems({ ...child, born: false, birthDate: '2026-10-26' }, '2026-10-01', '2026-10-31', '2026-10-01', [], [])
    expect(items.map((i) => i.title)).toEqual(['Fecha prevista de parto'])
  })

  it('una cita es otro día más adelante, u hoy a una hora que no ha llegado', () => {
    const now = new Date(2026, 9, 17, 10, 30)
    expect(isAppointment('2026-10-18', null, now)).toBe(true)
    expect(isAppointment('2026-10-16', '12:00', now)).toBe(false)
    expect(isAppointment('2026-10-17', '17:00', now)).toBe(true)
    expect(isAppointment('2026-10-17', '09:00', now)).toBe(false)
    expect(isAppointment('2026-10-17', '', now)).toBe(false)
  })
})
