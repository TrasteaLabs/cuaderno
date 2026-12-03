import { describe, expect, it } from 'vitest'
import { resolveTime, type SpokenTime } from './spoken'

/**
 * 006 P1 (H3): la app pone el día y la hora de lo dicho, no el modelo. Una tabla de frases y horas con `now` fijo:
 * las del criterio (00:30, 12:00, «anoche»), las de la regla del plan y los bordes. Fecha local, como en el móvil.
 */

const at = (s: string) => new Date(s)
const local = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

const TABLE: { said: string; t: SpokenTime | undefined; now: string; expected: string; guessed?: boolean }[] = [
  { said: '«a las tres», a las 17:30', t: { time: '3:00' }, now: '2026-11-12T17:30', expected: '2026-11-12 15:00' },
  { said: '«a las tres», a las 00:30', t: { time: '3:00' }, now: '2026-11-12T00:30', expected: '2026-11-11 15:00' },
  { said: '«a las doce», a las 12:00', t: { time: '12:00' }, now: '2026-11-12T12:00', expected: '2026-11-12 12:00' },
  { said: '«a las ocho», a las 07:00', t: { time: '8:00' }, now: '2026-11-12T07:00', expected: '2026-11-11 20:00' },
  { said: '«a las tres y media», a las 15:45', t: { time: '3:30' }, now: '2026-11-12T15:45', expected: '2026-11-12 15:30' },
  { said: '«a las diez», a las 11:00 (las 10 de la mañana)', t: { time: '10:00' }, now: '2026-11-12T11:00', expected: '2026-11-12 10:00' },
  { said: '«a las 23:00», a las 17:30 (aún no han llegado: las de ayer)', t: { time: '23:00' }, now: '2026-11-12T17:30', expected: '2026-11-11 23:00' },
  { said: '«a las 9:15» dicho en 24 h, a las 17:30', t: { time: '09:15' }, now: '2026-11-12T17:30', expected: '2026-11-12 09:15' },
  { said: '«por la mañana a las diez»', t: { part: 'morning', time: '10:00' }, now: '2026-11-12T17:30', expected: '2026-11-12 10:00' },
  { said: '«por la tarde a las cinco»', t: { part: 'afternoon', time: '5:00' }, now: '2026-11-12T17:30', expected: '2026-11-12 17:00' },
  { said: '«a la una del mediodía»', t: { part: 'noon', time: '1:00' }, now: '2026-11-12T17:30', expected: '2026-11-12 13:00' },
  { said: '«de madrugada a las cuatro»', t: { part: 'early_morning', time: '4:00' }, now: '2026-11-12T17:30', expected: '2026-11-12 04:00' },
  { said: '«esta noche a las nueve», a las 08:00 (la de ayer)', t: { part: 'night', time: '9:00' }, now: '2026-11-12T08:00', expected: '2026-11-11 21:00' },
  { said: '«anoche a las once»', t: { day: 'last_night', time: '11:00' }, now: '2026-11-12T17:30', expected: '2026-11-11 23:00' },
  { said: '«anoche a las dos» (de madrugada de hoy)', t: { day: 'last_night', time: '2:00' }, now: '2026-11-12T17:30', expected: '2026-11-12 02:00' },
  { said: '«anoche a las doce»', t: { day: 'last_night', time: '12:00' }, now: '2026-11-12T17:30', expected: '2026-11-12 00:00' },
  { said: '«ayer a las tres»', t: { day: 'yesterday', time: '3:00' }, now: '2026-11-12T17:30', expected: '2026-11-11 15:00' },
  { said: '«ayer por la mañana a las once»', t: { day: 'yesterday', part: 'morning', time: '11:00' }, now: '2026-11-12T17:30', expected: '2026-11-11 11:00' },
  { said: '«anteayer a las 10:30»', t: { day: 'day_before', time: '10:30' }, now: '2026-11-12T17:30', expected: '2026-11-10 22:30' },
  { said: '«el 4 de septiembre a las 10:00»', t: { day: { date: '2026-09-04' }, time: '10:00' }, now: '2026-11-12T17:30', expected: '2026-09-04 22:00' },
  { said: '«ayer por la tarde» (sin hora)', t: { day: 'yesterday', part: 'afternoon' }, now: '2026-11-12T17:30', expected: '2026-11-11 17:00', guessed: true },
  { said: '«esta mañana» (sin hora)', t: { part: 'morning' }, now: '2026-11-12T17:30', expected: '2026-11-12 10:00', guessed: true },
  { said: '«ayer» (sin hora): la de ahora, ayer', t: { day: 'yesterday' }, now: '2026-11-12T17:30', expected: '2026-11-11 17:30', guessed: true },
  { said: 'sin nada: ahora', t: undefined, now: '2026-11-12T17:30', expected: '2026-11-12 17:30', guessed: true },
  { said: 'sin hora ni día: ahora', t: {}, now: '2026-11-12T17:30', expected: '2026-11-12 17:30', guessed: true },
]

describe('resolveTime: la tabla de frases y horas (H3)', () => {
  for (const row of TABLE) {
    it(`${row.said} → ${row.expected}`, () => {
      const r = resolveTime(row.t, at(row.now))
      expect(local(r.at)).toBe(row.expected)
      expect(r.guessed).toBe(row.guessed ?? false)
    })
  }

  it('lo que se dice sin día nunca queda en el futuro, a cualquier hora del día', () => {
    for (let h = 0; h < 24; h++) {
      const now = new Date(2026, 10, 12, h, 20)
      for (let said = 0; said < 24; said++) {
        const r = resolveTime({ time: `${said}:45` }, now)
        expect(r.at.getTime(), `«${said}:45» a las ${h}:20`).toBeLessThanOrEqual(now.getTime())
        expect(now.getTime() - r.at.getTime(), `«${said}:45» a las ${h}:20`).toBeLessThan(24 * 3600_000)
      }
    }
  })

  it('«hoy a las 23:00» dicho a las 17:30 queda en el futuro: lo marca la propuesta, no se cambia de día', () => {
    expect(local(resolveTime({ day: 'today', time: '23:00' }, at('2026-11-12T17:30')).at)).toBe('2026-11-12 23:00')
  })
})

describe('resolveTime con `after`: el fin de un sueño, el primer instante de esa hora tras el inicio', () => {
  const now = at('2026-11-12T17:30')
  it('«de 23:00 a 6:30»: se durmió ayer y se despertó hoy (cruza la medianoche)', () => {
    const start = resolveTime({ time: '23:00' }, now)
    expect(local(start.at)).toBe('2026-11-11 23:00')
    const end = resolveTime({ time: '6:30' }, now, { after: start.at })
    expect(local(end.at)).toBe('2026-11-12 06:30')
  })

  it('«se durmió a las tres y se despertó a las cinco», a las 17:30: de 15:00 a 17:00', () => {
    const start = resolveTime({ time: '3:00' }, now)
    expect(local(resolveTime({ time: '5:00' }, now, { after: start.at }).at)).toBe('2026-11-12 17:00')
  })

  it('«de doce a una»: de 12:00 a 13:00', () => {
    const start = resolveTime({ time: '12:00' }, now)
    expect(local(start.at)).toBe('2026-11-12 12:00')
    expect(local(resolveTime({ time: '1:00' }, now, { after: start.at }).at)).toBe('2026-11-12 13:00')
  })

  it('«anoche de nueve a siete»: de ayer 21:00 a hoy 07:00', () => {
    const start = resolveTime({ day: 'last_night', time: '9:00' }, now)
    expect(local(start.at)).toBe('2026-11-11 21:00')
    expect(local(resolveTime({ day: 'last_night', time: '7:00' }, now, { after: start.at }).at)).toBe('2026-11-12 07:00')
  })

  it('con el día dicho, en ese día: «hoy a las siete» tras dormirse ayer a las 21:00', () => {
    const start = resolveTime({ day: 'yesterday', time: '21:00' }, now)
    expect(local(resolveTime({ day: 'today', time: '7:00' }, now, { after: start.at }).at)).toBe('2026-11-12 07:00')
  })
})
