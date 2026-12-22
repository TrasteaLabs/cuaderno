import { describe, expect, it } from 'vitest'
import { dayStatus, nowStatus } from './arcStatus'
import { dayArc, nightArc } from '../../domain/sleepArc'
import { sleepDayDetail } from '../../domain/sleepDay'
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

describe('Ahora mismo, en Hoy y en Sueño (D115)', () => {
  const awake = (sleeps: Entry<'sleep'>[], since: Date | null, now: Date) => nowStatus({ arc: dayArc(sleeps, toIsoDate(now), 120, now), running: null, awakeSince: since, now })

  it('sin nada apuntado lo dice', () => {
    expect(awake([], null, at(20, 10))).toEqual({ label: 'Sueño de hoy', big: null, small: 'Nada apuntado' })
  })

  it('con una siesta en marcha, cuánto lleva durmiendo y desde cuándo', () => {
    const now = at(20, 10, 40)
    const nap = mk(at(20, 10), null, 'siesta')
    expect(nowStatus({ arc: dayArc([nap], iso(20), 120, now), running: nap, awakeSince: null, now })).toEqual({ label: 'Durmiendo', big: '40 min', small: 'desde las 10:00' })
  })

  it('de noche, lo dormido sin los despertares; con uno abierto, lo que lleva sin dormir', () => {
    const wakes = [{ start: at(21, 1).toISOString(), end: at(21, 1, 20).toISOString() }]
    const running = mk(at(20, 21), null, 'noche', wakes)
    const n1 = at(21, 3)
    expect(nowStatus({ arc: nightArc([running], iso(20), 120, n1), running, awakeSince: null, now: n1 })).toEqual({ label: 'Durmiendo', big: '5 h 40', small: 'desde las 21:00', wakes: '1 despertar' })
    const open = mk(at(20, 21), null, 'noche', [{ start: at(21, 3).toISOString(), end: null }])
    const n2 = at(21, 3, 25)
    expect(nowStatus({ arc: nightArc([open], iso(20), 120, n2), running: open, awakeSince: null, now: n2 })).toEqual({ label: 'Lleva sin dormir', big: '25 min', small: 'desde las 03:00' })
  })

  it('sin dormir, la cifra es lo que lleva y debajo lo que viene, en horas de reloj', () => {
    const sleeps = [...week(19), mk(at(19, 20, 30), at(20, 7, 10), 'noche'), mk(at(20, 9, 5), at(20, 9, 50), 'siesta')]
    expect(awake(sleeps, at(20, 9, 50), at(20, 10, 30))).toEqual({ label: 'Lleva sin dormir', big: '40 min', small: 'Siesta hacia las 11:45–12:10' })
    // Tras la última siesta, la noche.
    const done = [...sleeps, mk(at(20, 12), at(20, 13, 30), 'siesta')]
    expect(awake(done, at(20, 13, 30), at(20, 15))).toEqual({ label: 'Lleva sin dormir', big: '1 h 30', small: 'Noche hacia las 20:20–20:40' })
  })

  it('sin propuesta, desde cuándo', () => {
    const list = [mk(at(19, 20, 30), at(20, 7), 'noche'), mk(at(20, 9), at(20, 10), 'siesta')]
    expect(awake(list, at(20, 10), at(20, 11, 20))).toEqual({ label: 'Lleva sin dormir', big: '1 h 20', small: 'desde las 10:00' })
  })

  it('con más de 16 h sin nada, no cuenta lo que lleva: dice desde cuándo no hay nada apuntado', () => {
    const list = [mk(at(18, 20, 30), at(19, 7), 'noche')]
    expect(awake(list, at(19, 7), at(20, 9))).toEqual({ label: 'Sueño de hoy', big: null, small: 'Nada apuntado desde las 07:00 del 19 mar' })
  })
})

describe('Un día que ya ha terminado (D115)', () => {
  const look = (list: Entry<'sleep'>[]) => dayStatus(sleepDayDetail(list, iso(20), 120, at(22, 10)))
  const morning = mk(at(19, 20, 30), at(20, 7), 'noche')
  const naps = [mk(at(20, 9), at(20, 10), 'siesta'), mk(at(20, 13), at(20, 14, 30), 'siesta')]

  it('entero, lo que durmió; si no dura 24 h, lo dice', () => {
    expect(look([morning, ...naps, mk(at(20, 20), at(21, 7), 'noche')])).toEqual({ label: 'Durmió', big: '13 h 30', small: 'noche y siestas' })
    expect(look([morning, ...naps, mk(at(20, 20), at(21, 6), 'noche')])).toEqual({ label: 'Durmió', big: '12 h 30', small: 'en un día de 23 h' })
  })

  it('a medias, lo apuntado y lo que falta', () => {
    expect(look([morning, ...naps])).toEqual({ label: 'Apuntado', big: '2 h 30', small: 'Falta la noche' })
    expect(look([mk(at(20, 20), at(21, 7), 'noche')])).toEqual({ label: 'Apuntado', big: '11 h', small: 'Falta a qué hora se levantó' })
  })

  it('sin nada, lo dice', () => {
    expect(look([])).toEqual({ label: 'Nada apuntado', big: null, small: null })
  })
})
