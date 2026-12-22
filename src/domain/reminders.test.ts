import { describe, expect, it } from 'vitest'
import { planCalendarReminders, planDoseReminders } from './reminders'
import type { ChildData, Entry } from './types'

const child = { name: 'Lucía', birthDate: '2026-10-14', born: true } as ChildData
const prefs = { appointments: true, daysBefore: 2, sameDay: true, vaccines: false, procedures: true }
const visit = (id: string, date: string, time: string | null, title = '') =>
  ({ id, type: 'health', parentId: null, date, time, data: { kind: 'revision', title, files: [] } }) as unknown as Entry<'health'>
const plan = (over: Partial<Parameters<typeof planCalendarReminders>[0]>) =>
  planCalendarReminders({ child, visits: [], vaccines: [], procs: [], placeOf: () => 'Centro de salud', prefs, now: new Date('2026-10-17T12:00'), ...over })

describe('Avisos (D45)', () => {
  it('avisa de cada toma que falta, no de las dadas', () => {
    const med = { id: 'm1', type: 'medication', date: '2026-10-17', time: '20:00', data: { name: 'Apiretal', dose: '2,5 ml', everyHours: 8, days: 1 } } as unknown as Entry<'medication'>
    const dose = { id: 'd1', type: 'dose', parentId: 'm1', data: { at: '', slot: new Date('2026-10-18T04:00').toISOString() } } as unknown as Entry<'dose'>
    const r = planDoseReminders([med], [dose], new Date('2026-10-17T12:00'))
    expect(r.map((x) => [x.at.getHours(), x.title, x.body])).toEqual([
      [20, 'Toca darle Apiretal', '2,5 ml · la de las 20:00'],
      [12, 'Toca darle Apiretal', '2,5 ml · la de las 12:00'],
    ])
  })

  it('recuerda una cita dos días antes y el mismo día, dos horas antes', () => {
    const r = plan({ visits: [visit('v1', '2026-10-23', '10:30', 'Revisión del mes')] })
    expect(r.map((x) => [x.at.toString().slice(0, 21), x.title, x.body])).toEqual([
      [new Date('2026-10-21T20:00').toString().slice(0, 21), 'Cita pasado mañana: Revisión del mes', 'A las 10:30 · Centro de salud'],
      [new Date('2026-10-23T08:30').toString().slice(0, 21), 'Hoy: Revisión del mes', 'A las 10:30 · Centro de salud'],
    ])
  })

  it('sin hora, el mismo día a las 9; a primera hora, nunca de madrugada', () => {
    const r = plan({ visits: [visit('v1', '2026-10-25', null), visit('v2', '2026-10-26', '08:15')], prefs: { ...prefs, daysBefore: 0 } })
    expect(r.map((x) => [x.at.getDate(), x.at.getHours(), x.at.getMinutes()])).toEqual([
      [25, 9, 0],
      [26, 7, 0],
    ])
  })

  it('sin hora, el aviso de las 9 sigue aunque se recalcule ese mismo día', () => {
    const v = { ...visit('v1', '2026-10-25', null), createdAt: new Date('2026-10-20T10:00').toISOString() }
    expect(plan({ visits: [v], now: new Date('2026-10-25T04:10') }).map((x) => [x.title, x.at.getHours()])).toEqual([['Hoy tenéis cita', 9]])
  })

  it('no repite lo que ya pasó', () => {
    expect(plan({ visits: [visit('v1', '2026-10-18', '10:00')] }).map((x) => x.title)).toEqual(['Hoy tenéis cita'])
  })

  it('avisa de las vacunas del calendario el día que tocan, salvo si hay una cita cerca', () => {
    const r = plan({ now: new Date('2026-12-01T12:00'), prefs: { ...prefs, vaccines: true } })
    expect(r.map((x) => [x.at.getDate(), x.at.getMonth() + 1, x.path])).toContainEqual([14, 12, '/vacunas'])
    const withVisit = plan({ now: new Date('2026-12-01T12:00'), prefs: { ...prefs, vaccines: true }, visits: [visit('v1', '2026-12-16', '10:00')] })
    expect(withVisit.some((x) => x.path === '/vacunas' && x.at.getMonth() === 11)).toBe(false)
  })

  it('avisa de los plazos de trámites tres días antes y el último día', () => {
    const proc = { id: 'p1', type: 'procedure', data: { title: 'Empadronamiento', category: 'otros', status: 'pendiente', dueDate: '2026-10-30', documentIds: [], files: [], history: [] } } as unknown as Entry<'procedure'>
    const r = plan({ procs: [proc], prefs: { ...prefs, vaccines: false } })
    expect(r.map((x) => [x.at.getDate(), x.title])).toEqual([
      [27, 'Plazo: Empadronamiento'],
      [30, 'Hoy vence: Empadronamiento'],
    ])
  })

  it('respeta los interruptores', () => {
    expect(plan({ visits: [visit('v1', '2026-10-23', '10:30')], prefs: { ...prefs, appointments: false, vaccines: false } })).toEqual([])
  })

  it('recuerda la foto del mes y, en su primer mes, la del día que falte', () => {
    const daily = (day: number) => ({ id: `d${day}`, type: 'daily', updatedAt: '', data: { day, files: ['f'] } }) as unknown as Entry<'daily'>
    const monthly = { id: 'mo1', type: 'monthly', data: { month: 1, files: ['f'] } } as unknown as Entry<'monthly'>
    const r = plan({ prefs: { ...prefs, appointments: false, procedures: false, photos: true }, dailies: [daily(5), daily(6)], horizonDays: 40 })
    const titles = r.map((x) => [x.at.getDate(), x.at.getMonth() + 1, x.at.getHours(), x.title])
    // El 17 oct a las 12 es su día 4: el aviso, a las 18.
    expect(titles[0]).toEqual([17, 10, 18, 'Su foto del día 4'])
    expect(titles.some((t) => t[3] === 'Su foto del día 5')).toBe(false)
    expect(titles).toContainEqual([14, 11, 10, 'Hoy Lucía cumple 1 mes'])
    expect(r.filter((x) => x.title.startsWith('Su foto')).at(-1)!.title).toBe('Su foto del día 30')
    const done = plan({ prefs: { ...prefs, appointments: false, procedures: false, photos: true }, monthlies: [monthly], horizonDays: 40 })
    expect(done.some((x) => x.title.includes('cumple'))).toBe(false)
  })
})
