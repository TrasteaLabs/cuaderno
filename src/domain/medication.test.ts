import { describe, expect, it } from 'vitest'
import { alreadyGivenText, doseTarget, isActive, lastDay, medEnd, medStatus, pickSlot, scheduleText, shiftFrom, slotsBetween, statusText, type GivenDose } from './medication'
import type { Entry, MedicationData } from './types'

const med = (data: Partial<MedicationData>, date = '2026-10-17', time: string | null = '20:00') =>
  ({ id: 'm1', type: 'medication', date, time, data: { name: 'Amoxicilina', dose: '2,5 ml', everyHours: 8, ...data } }) as unknown as Entry<'medication'>

const at = (s: string) => new Date(s)
const given = (slot: Date, by?: string): GivenDose => ({ id: slot.toISOString(), at: slot.toISOString(), slot: slot.toISOString(), by })

describe('Medicación (D45)', () => {
  it('cuenta los días desde la primera toma: 7 días cada 8 h son 21 tomas', () => {
    const m = med({ days: 7 })
    const all = slotsBetween(m, at('2026-01-01T00:00'), at('2027-01-01T00:00'))
    expect(all).toHaveLength(21)
    expect(all[0]).toEqual(at('2026-10-17T20:00'))
    expect(all.at(-1)).toEqual(at('2026-10-24T12:00'))
    expect(lastDay(m)).toBe('2026-10-24')
  })

  it('con fecha de fin, incluye ese día entero', () => {
    const m = med({ everyHours: 12, endDate: '2026-10-19' })
    expect(slotsBetween(m, at('2026-10-01T00:00'), at('2026-11-01T00:00')).map((d) => d.getHours())).toEqual([20, 8, 20, 8, 20])
  })

  it('el último día es el de la última toma, no el del final del plazo', () => {
    expect(lastDay(med({ everyHours: 24, days: 5 }, '2026-12-22', '10:00'))).toBe('2026-12-26')
    expect(lastDay(med({ days: 5 }, '2026-12-18', '07:00'))).toBe('2026-12-22')
    // Hasta una fecha y con el horario movido una hora: sigue siendo ese día.
    const m = med({ everyHours: 24, endDate: '2026-12-24' }, '2026-12-20', '10:00')
    expect(lastDay({ ...m, data: shiftFrom(m, at('2026-12-20T10:00'), at('2026-12-20T11:00')).data })).toBe('2026-12-24')
    // Sin horario («si hace falta»), el del plazo.
    expect(lastDay(med({ everyHours: null, days: 5 }, '2026-12-22', null))).toBe('2026-12-26')
  })

  it('«hasta una fecha» acaba con el día también cuando cambia la hora', () => {
    const slots = (m: Entry<'medication'>) => slotsBetween(m, at('2026-01-01T00:00'), at('2028-01-01T00:00')).at(-1)
    expect(slots(med({ endDate: '2026-10-25' }, '2026-10-20', '07:00'))).toEqual(at('2026-10-25T23:00'))
    expect(slots(med({ endDate: '2027-03-28' }, '2027-03-20', '08:00'))).toEqual(at('2027-03-28T16:00'))
  })

  it('sin fin, sigue; parar antes la termina', () => {
    const m = med({ everyHours: 24, dose: '1 gota' }, '2026-10-20', '10:00')
    expect(medEnd(m)).toBeNull()
    expect(isActive(m, at('2027-06-01T12:00'))).toBe(true)
    const stopped = med({ everyHours: 24, stoppedAt: at('2026-11-01T12:00').toISOString() }, '2026-10-20', '10:00')
    expect(isActive(stopped, at('2026-11-02T12:00'))).toBe(false)
    expect(slotsBetween(stopped, at('2026-10-31T00:00'), at('2026-11-05T00:00'))).toHaveLength(2)
  })

  it('una vez al día sigue a la misma hora tras el cambio de hora', () => {
    const m = med({ everyHours: 24 }, '2026-10-20', '10:00')
    const days = slotsBetween(m, at('2026-10-24T00:00'), at('2026-10-27T00:00'))
    expect(days.map((d) => d.getHours())).toEqual([10, 10, 10])
  })

  it('dice qué toca, qué se dio y qué viene', () => {
    const m = med({ days: 5 })
    // Antes de empezar.
    expect(statusText(m, medStatus(m, [], at('2026-10-17T12:00')), at('2026-10-17T12:00'))).toBe('Empieza a las 20:00')
    // A la hora: toca.
    const now = at('2026-10-17T20:10')
    const s = medStatus(m, [], now)
    expect(s.due).toEqual(at('2026-10-17T20:00'))
    expect(statusText(m, s, now)).toBe('Toca ahora, la de las 20:00')
    // Dada: la siguiente, mañana a las 4.
    const d = [given(at('2026-10-17T20:00'), 'Papá')]
    expect(statusText(m, medStatus(m, d, now), now)).toBe('Dada a las 20:00 (Papá) · la siguiente, mañana a las 04:00')
  })

  it('de una toma ya dada dice quién la dio y a qué hora', () => {
    expect(alreadyGivenText(given(at('2026-10-17T13:50'), 'Papá'), at('2026-10-17T17:05'))).toBe('Esa toma ya está apuntada, dada a las 13:50 (Papá)')
  })

  it('una toma que pasó sin marcar no se reclama para siempre', () => {
    const m = med({ days: 5 })
    const now = at('2026-10-18T02:00')
    const s = medStatus(m, [], now)
    expect(s.due).toBeNull()
    expect(s.next).toEqual(at('2026-10-18T04:00'))
  })

  it('dar una toma cubre la prevista más cercana dentro del margen', () => {
    const m = med({ days: 5 })
    expect(pickSlot(m, [], at('2026-10-18T03:20'))).toEqual(at('2026-10-18T04:00'))
    expect(pickSlot(m, [given(at('2026-10-18T04:00'))], at('2026-10-18T04:10'))).toBeNull()
    // A mitad de camino entre dos, fuera del margen de 3 h: fuera de pauta.
    expect(pickSlot(med({ everyHours: 12, days: 5 }), [], at('2026-10-18T02:00'))).toBeNull()
  })

  it('«si hace falta» recuerda la última y, si la pauta lo dice, cuándo se puede repetir', () => {
    const m = med({ everyHours: null, minHours: 6, dose: '2 ml' })
    const last = { id: 'x', at: at('2026-10-17T10:00').toISOString(), slot: null }
    const now = at('2026-10-17T12:00')
    expect(statusText(m, medStatus(m, [last], now), now)).toBe('Dada a las 10:00 · según la pauta, no antes de las 16:00')
    expect(statusText(m, medStatus(m, [], now), now)).toBe('Ninguna toma apuntada')
    expect(scheduleText(m)).toBe('2 ml si hace falta')
  })

  it('resume la pauta', () => {
    expect(scheduleText(med({ days: 7 }))).toBe('2,5 ml cada 8 h · 7 días')
    expect(scheduleText(med({ everyHours: 24, dose: '1 gota' }))).toBe('1 gota una vez al día · sin fecha de fin')
  })
})

describe('Tomas a otra hora (D55)', () => {
  const hhmmOf = (d: Date) => d.toTimeString().slice(0, 5)

  it('una toma dada una hora tarde mueve esa y todas las siguientes; el número de tomas no cambia', () => {
    const m = med({ days: 7 })
    // La segunda (04:00) se da a las 05:00.
    const s = shiftFrom(m, at('2026-10-18T04:00'), at('2026-10-18T05:00:30'))
    expect(s.slot).toEqual(at('2026-10-18T05:00'))
    const moved = { ...m, data: s.data }
    const all = slotsBetween(moved, at('2026-01-01T00:00'), at('2027-01-01T00:00'))
    expect(all).toHaveLength(21)
    expect(all.slice(0, 4).map(hhmmOf)).toEqual(['20:00', '05:00', '13:00', '21:00'])
    expect(all.at(-1)).toEqual(at('2026-10-24T13:00'))
    expect(lastDay(moved)).toBe('2026-10-24')
  })

  it('los cambios se suman: otra toma media hora antes corre lo que queda', () => {
    const m = med({ days: 2 })
    const a = shiftFrom(m, at('2026-10-18T04:00'), at('2026-10-18T05:00'))
    const b = shiftFrom({ ...m, data: a.data }, at('2026-10-18T13:00'), at('2026-10-18T12:30'))
    const all = slotsBetween({ ...m, data: b.data }, at('2026-01-01T00:00'), at('2027-01-01T00:00'))
    expect(all.map(hhmmOf)).toEqual(['20:00', '05:00', '12:30', '20:30', '04:30', '12:30'])
  })

  it('a qué toma se refiere «Dada»: la de ahora, la olvidada o la siguiente', () => {
    const m = med({ everyHours: 4, days: 2 })
    const d = [given(at('2026-10-18T00:00'))]
    // A menos de 15 min de la de las 08:00, esa.
    expect(doseTarget(m, d, at('2026-10-18T07:50'))).toEqual(at('2026-10-18T08:00'))
    // Si no, la de las 04:00, que se olvidó: así no se pierde ninguna.
    expect(doseTarget(m, d, at('2026-10-18T06:30'))).toEqual(at('2026-10-18T04:00'))
    expect(doseTarget(m, d, at('2026-10-18T07:40'))).toEqual(at('2026-10-18T04:00'))
    // Dada la de las 04:00, a las 06:30 se adelanta la siguiente (dentro del margen).
    const d2 = [...d, given(at('2026-10-18T04:00'))]
    expect(doseTarget(m, d2, at('2026-10-18T06:30'))).toEqual(at('2026-10-18T08:00'))
  })
})
