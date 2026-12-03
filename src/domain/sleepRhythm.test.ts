import { describe, expect, it } from 'vitest'
import { napCount, rhythmDay, sleepRhythm, typicalRange } from './sleepRhythm'
import { toIsoDate } from './dates'
import type { Entry, SleepWake } from './types'

let seq = 0
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', extra: { wakings?: number; wakes?: SleepWake[] } = {}) =>
  ({ id: `s${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, ...extra } }) as Entry<'sleep'>
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const iso = (day: number) => toIsoDate(at(day, 12))

/** Un día tipo: noche desde la víspera a las 20:45 hasta las 7:00 y las siestas que se pidan. */
function day(d: number, naps: [number, number, number][] = [[9, 30, 60], [13, 30, 90]], bedMin = 45, wakings = 1) {
  const out = [mk(at(d - 1, 20, bedMin), at(d, 7), 'noche', { wakings })]
  for (const [h, m, dur] of naps) out.push(mk(at(d, h, m), new Date(at(d, h, m).getTime() + dur * 60000), 'siesta'))
  return out
}

describe('Lo habitual de una serie', () => {
  it('no deja que un valor raro lo deforme', () => {
    expect(typicalRange([])).toBeNull()
    expect(typicalRange([5, 1, 3])).toEqual({ lo: 1, hi: 5, mid: 3, n: 3 })
    // 7 valores: sin el más alto ni el más bajo
    expect(typicalRange([100, 10, 11, 12, 13, 14, 0])).toMatchObject({ lo: 10, hi: 14, mid: 12 })
    // 12 valores: percentiles 25-75
    const r = typicalRange(Array.from({ length: 12 }, (_, i) => i))!
    expect(r.lo).toBe(3)
    expect(r.hi).toBe(8)
  })
})

describe('Un día de su ritmo (de 18:00 a 18:00)', () => {
  const now = at(20, 12)
  it('junta la noche de la víspera con el día y lo da por completo', () => {
    const d = rhythmDay(day(10), iso(10), 6, now)
    expect(d.night).toMatchObject({ bedtime: 8 * 60 + 45, wake: 7 * 60, wakings: 1 })
    expect(d.night!.minutes).toBe(10 * 60 + 15)
    expect(d.naps).toBe(2)
    expect(d.complete).toBe(true)
    expect(d.totalMinutes).toBe(10 * 60 + 15 + 60 + 90)
  })

  it('un día con un sueño que revisar (una siesta de 9 h) no entra en su ritmo (D100)', () => {
    const odd = [...day(10).filter((s) => s.data.kind === 'noche'), mk(at(10, 9), at(10, 18), 'siesta')]
    const d = rhythmDay(odd, iso(10), 6, now)
    expect(d.night).toBeNull()
    expect(d.complete).toBe(false)
  })

  it('un día sin siestas apuntadas no está completo (salvo desde los 3 años)', () => {
    expect(rhythmDay(day(10, []), iso(10), 6, now).complete).toBe(false)
    expect(rhythmDay(day(10, []), iso(10), 40, now).complete).toBe(true)
  })

  it('una noche después de medianoche se cuenta desde el mediodía de la víspera', () => {
    const d = rhythmDay([mk(at(9, 0, 30), at(9, 8), 'noche')], iso(9), 6, now)
    expect(d.night!.bedtime).toBe(12 * 60 + 30)
  })

  it('una noche partida en dos registros suma un despertar', () => {
    const s = [mk(at(9, 21), at(10, 2), 'noche', { wakings: 0 }), mk(at(10, 2, 30), at(10, 7), 'noche', { wakings: 1 })]
    const d = rhythmDay(s, iso(10), 6, now)
    expect(d.night!.wakings).toBe(2)
    expect(d.night!.bedtime).toBe(9 * 60)
    expect(d.night!.wake).toBe(7 * 60)
  })

  it('el tramo más largo sale de los despertares apuntados', () => {
    const wakes = [{ start: at(10, 1).toISOString(), end: at(10, 1, 20).toISOString() }]
    const d = rhythmDay([mk(at(9, 21), at(10, 7), 'noche', { wakes })], iso(10), 6, now)
    expect(d.night!.longest).toBe(5 * 60 + 40)
    // Sin detalle, no se sabe
    expect(rhythmDay([mk(at(9, 21), at(10, 7), 'noche', { wakings: 2 })], iso(10), 6, now).night!.longest).toBeNull()
  })

  it('el día de hoy no está completo hasta las 18:00', () => {
    expect(rhythmDay(day(20), iso(20), 6, now).complete).toBe(false)
    expect(rhythmDay(day(20), iso(20), 6, now).night).not.toBeNull()
  })
})

describe('Su ritmo', () => {
  const now = at(20, 12)
  const week = (from: number, to: number, naps?: [number, number, number][]) => Array.from({ length: to - from + 1 }, (_, i) => day(from + i, naps, 30 + i * 3)).flat()

  it('antes de las 8 semanas no hay ritmo que describir', () => {
    expect(sleepRhythm(week(13, 20), iso(20), 40, now)).toEqual({ ok: false, reason: 'edad' })
  })

  it('con pocos días lo dice y no inventa', () => {
    const r = sleepRhythm(week(18, 20), iso(20), 120, now)
    expect(r).toMatchObject({ ok: false, reason: 'datos', nights: 3 })
  })

  it('con una semana bien apuntada da sus rangos', () => {
    const r = sleepRhythm(week(13, 20), iso(20), 120, now)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.rhythm.period).toBe(7)
    expect(r.rhythm.nights).toBe(7)
    expect(r.rhythm.fullDays).toBe(6)
    expect(r.rhythm.wake).toMatchObject({ lo: 420, hi: 420 })
    expect(r.rhythm.bedtime!.lo).toBeGreaterThanOrEqual(8 * 60 + 30)
    expect(r.rhythm.naps).toMatchObject({ mode: 2, modeDays: 6, mixed: false })
    expect(r.rhythm.awake.map((a) => a.slot)).toContain('levantarse')
  })

  it('si en 7 días no hay bastante, mira 14', () => {
    const r = sleepRhythm([...week(7, 10), ...week(17, 19)], iso(20), 120, now)
    expect(r.ok && r.rhythm.period).toBe(14)
  })
})

describe('Siestas al día', () => {
  it('lo habitual y si alterna', () => {
    const days = [1, 1, 2, 1, 2, 1, 1].map((naps) => ({ naps })) as Parameters<typeof napCount>[0]
    expect(napCount(days)).toMatchObject({ mode: 1, modeDays: 5, mixed: false })
    const mixed = [1, 2, 2, 1, 2, 1, 1].map((naps) => ({ naps })) as Parameters<typeof napCount>[0]
    expect(napCount(mixed)).toMatchObject({ mode: 1, mixed: true })
  })
})

describe('Día natural (franja de 0:00 a 24:00)', () => {
  it('parte en dos filas un sueño que cruza la medianoche, sin duplicar ni tocar el registro', async () => {
    const { calendarDay } = await import('./sleepRhythm')
    const night = mk(at(9, 20, 30), at(10, 7), 'noche')
    const before = JSON.stringify(night)
    const now = at(10, 12)
    const d9 = calendarDay([night], iso(9), now)
    const d10 = calendarDay([night], iso(10), now)
    expect(d9.segments[0]).toMatchObject({ cutStart: false, cutEnd: true, minutes: 630 })
    expect(d10.segments[0]).toMatchObject({ cutStart: true, cutEnd: false, minutes: 630 })
    const drawn = [...d9.segments, ...d10.segments].reduce((a, s) => a + (s.to - s.from) / 60000, 0)
    expect(drawn).toBe(630)
    expect(JSON.stringify(night)).toBe(before)
  })
})

describe('Despertares con y sin hora', () => {
  it('cuenta el total escrito y los que tienen hora, sin inventar', async () => {
    const { wakeCount, allWakesTimed } = await import('./sleep')
    const w = (h: number) => ({ start: at(10, h).toISOString(), end: at(10, h, 20).toISOString() })
    const base = { start: at(9, 21).toISOString(), end: at(10, 7).toISOString(), kind: 'noche' as const }
    expect(wakeCount({ ...base, wakings: 3 })).toBe(3)
    expect(wakeCount({ ...base, wakes: [w(1), w(3)] })).toBe(2)
    expect(wakeCount({ ...base, wakings: 3, wakes: [w(1)] })).toBe(3)
    expect(wakeCount({ ...base, wakes: [] })).toBeNull()
    expect(allWakesTimed({ ...base, wakings: 3, wakes: [w(1)] })).toBe(false)
    expect(allWakesTimed({ ...base, wakes: [w(1)] })).toBe(true)
    expect(allWakesTimed({ ...base, wakings: 0 })).toBe(true)
    expect(allWakesTimed({ ...base, wakings: 2 })).toBe(false)
  })

  it('la noche cuenta lo dormido: el despertar de 1 h se resta (D100; antes no, D21)', () => {
    const wakes = [{ start: at(10, 1).toISOString(), end: at(10, 2).toISOString() }]
    const d = rhythmDay([mk(at(9, 21), at(10, 7), 'noche', { wakes })], iso(10), 6, at(20, 12))
    // De 21:00 a 07:00 son 10 h; menos 1 h despierta.
    expect(d.night!.minutes).toBe(540)
    expect(d.totalMinutes).toBe(540)
  })
})
