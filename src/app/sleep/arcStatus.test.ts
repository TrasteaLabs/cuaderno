import { describe, expect, it } from 'vitest'
import { arcStatus } from './arcStatus'
import { dayArc, nightArc } from '../../domain/sleepArc'
import { toIsoDate } from '../../domain/dates'
import type { Entry, SleepWake } from '../../domain/types'

let seq = 0
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', wakes: SleepWake[] = []) =>
  ({ id: `s${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes } }) as Entry<'sleep'>
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const iso = (day: number) => toIsoDate(at(day, 12))

/** Una semana tipo: noche de 20:30 a 7:00 y siestas a las 9:00 (45 min) y a las 12:00 (1 h 30). */
const week = (last: number, nap2 = (d: number) => at(d, 12)) =>
  Array.from({ length: 7 }, (_, i) => last - i).flatMap((d) => [mk(at(d - 1, 20, 30), at(d, 7), 'noche'), mk(at(d, 9), at(d, 9, 45), 'siesta'), mk(nap2(d), new Date(nap2(d).getTime() + 90 * 60000), 'siesta')])

describe('El centro del arco', () => {
  it('sin nada apuntado lo dice', () => {
    const now = at(20, 10)
    expect(arcStatus({ arc: dayArc([], iso(20), 120, now), running: null, awakeSince: null, isToday: true, now })).toEqual({ label: 'Sueño de hoy', big: null, small: 'Aún no hay nada apuntado' })
  })

  it('con una siesta en marcha, cuánto lleva y desde cuándo', () => {
    const now = at(20, 10, 40)
    const nap = mk(at(20, 10), null, 'siesta')
    expect(arcStatus({ arc: dayArc([nap], iso(20), 120, now), running: nap, awakeSince: null, isToday: true, now })).toEqual({ label: 'Durmiendo', big: '40 min', small: 'desde las 10:00' })
  })

  it('sin propuesta, cuánto lleva sin dormir y desde cuándo (un hecho, no una previsión)', () => {
    const now = at(20, 11, 20)
    const night = mk(at(19, 20, 30), at(20, 7), 'noche')
    const nap = mk(at(20, 9), at(20, 10), 'siesta')
    expect(arcStatus({ arc: dayArc([night, nap], iso(20), 120, now), running: null, awakeSince: at(20, 10), isToday: true, now })).toEqual({ label: 'Lleva sin dormir', big: '1 h 20', small: 'desde las 10:00' })
  })

  it('un día pasado: lo dormido de día y cuántas siestas', () => {
    const now = at(21, 10)
    const sleeps = [mk(at(19, 20, 30), at(20, 7), 'noche'), mk(at(20, 9), at(20, 10), 'siesta'), mk(at(20, 13), at(20, 14, 30), 'siesta'), mk(at(20, 20), at(21, 7), 'noche')]
    expect(arcStatus({ arc: dayArc(sleeps, iso(20), 120, now), running: null, awakeSince: null, isToday: false, now })).toEqual({ label: 'De día durmió', big: '2 h 30', small: '2 siestas' })
  })

  it('un día pasado sin nada apuntado', () => {
    const now = at(21, 10)
    expect(arcStatus({ arc: dayArc([], iso(20), 120, now), running: null, awakeSince: null, isToday: false, now })).toEqual({ label: 'De día', big: null, small: 'Nada apuntado' })
  })

  it('la noche: en marcha, despierta dentro de ella y ya terminada', () => {
    const wakes = [{ start: at(21, 1).toISOString(), end: at(21, 1, 20).toISOString() }]
    const running = mk(at(20, 21), null, 'noche', wakes)
    const n1 = at(21, 3)
    expect(arcStatus({ arc: nightArc([running], iso(20), 120, n1), running, awakeSince: null, isToday: true, now: n1 })).toMatchObject({ label: 'Durmiendo', small: '1 despertar' })
    const open = mk(at(20, 21), null, 'noche', [{ start: at(21, 3).toISOString(), end: null }])
    const n2 = at(21, 3, 25)
    expect(arcStatus({ arc: nightArc([open], iso(20), 120, n2), running: open, awakeSince: null, isToday: true, now: n2 })).toEqual({ label: 'Sin dormir', big: '25 min', small: 'desde las 03:00' })
    const done = mk(at(20, 21), at(21, 7), 'noche', wakes)
    const n3 = at(21, 9)
    expect(arcStatus({ arc: nightArc([done], iso(20), 120, n3), running: null, awakeSince: null, isToday: true, now: n3 })).toEqual({ label: 'Anoche durmió', big: '9 h 40', small: '1 despertar' })
  })

  it('esta noche aún no ha empezado', () => {
    const now = at(20, 18)
    expect(arcStatus({ arc: nightArc([], iso(20), 120, now), running: null, awakeSince: null, isToday: true, now })).toEqual({ label: 'Esta noche', big: null, small: 'Aún no ha empezado' })
  })

  it('despierta, lo que viene: cuánto falta y de dónde sale (D111)', () => {
    const now = at(20, 10, 30)
    const sleeps = [...week(19), mk(at(19, 20, 30), at(20, 7, 10), 'noche'), mk(at(20, 9, 5), at(20, 9, 50), 'siesta')]
    expect(arcStatus({ arc: dayArc(sleeps, iso(20), 120, now), running: null, awakeSince: at(20, 9, 50), isToday: true, now })).toEqual({ label: 'Próxima siesta en', big: '1 h 35', small: 'suele estar 2 h 15 sin dormir' })
    // Tras la última siesta, la noche.
    const later = at(20, 15)
    const done = [...sleeps, mk(at(20, 12), at(20, 13, 30), 'siesta')]
    expect(arcStatus({ arc: dayArc(done, iso(20), 120, later), running: null, awakeSince: at(20, 13, 30), isToday: true, now: later })).toEqual({ label: 'Noche en', big: '5 h 30', small: 'suele estar 7 h sin dormir' })
  })

  it('si no lo sabe (unos días a las 11:00 y otros a las 14:30), no propone: dice lo que lleva sin dormir', () => {
    const now = at(20, 10, 30)
    const sleeps = [...week(19, (d) => (d % 2 ? at(d, 11) : at(d, 14, 30))), mk(at(19, 20, 30), at(20, 7, 10), 'noche'), mk(at(20, 9, 5), at(20, 9, 50), 'siesta')]
    expect(arcStatus({ arc: dayArc(sleeps, iso(20), 120, now), running: null, awakeSince: at(20, 9, 50), isToday: true, now })).toEqual({ label: 'Lleva sin dormir', big: '40 min', small: 'desde las 09:50' })
  })
})
