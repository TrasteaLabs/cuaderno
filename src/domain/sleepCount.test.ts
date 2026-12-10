import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { asleepMinutes, sleepToday } from './sleep'
import { sleepDayDetail, sleepDays } from './sleepDay'
import { dayStats, statsRange } from './sleepTrends'
import { nightArc } from './sleepArc'
import { newbornWeekSleeps, NEWBORN_AGE_DAYS } from '../app/demo/newbornWeek'
import { addDays, toIsoDate } from './dates'
import type { Entry, SleepData, SleepWake } from './types'

/**
 * La cuenta de «dormida» (encargo 013, D100): los minutos dormidos de verdad, sin los despertares, sin contar dos veces
 * lo que se pisa y recortados a su día. La noche en trozos es una noche. Reloj fijo: las fechas van escritas a mano.
 */

let seq = 0
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const iso = (d: number) => `2027-03-${String(d).padStart(2, '0')}`
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', wakes: SleepWake[] = []) =>
  ({ id: `c${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes } }) as Entry<'sleep'>
const wake = (s: Date, e: Date | null, what?: string[]): SleepWake => ({ start: s.toISOString(), end: e ? e.toISOString() : null, ...(what ? { what } : {}) })

describe('la cuenta de «dormida» (D100)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at(25, 12))
  })
  afterEach(() => vi.useRealTimers())

  it('una noche con tres despertares de 40 min cuenta 2 h menos', () => {
    const plain = mk(at(19, 22), at(20, 7), 'noche')
    const fed = mk(at(19, 22), at(20, 7), 'noche', [wake(at(20, 1), at(20, 1, 40), ['toma']), wake(at(20, 3), at(20, 3, 40), ['toma']), wake(at(20, 5), at(20, 5, 40), ['toma'])])
    expect(asleepMinutes([plain.data])).toBe(9 * 60)
    expect(asleepMinutes([fed.data])).toBe(9 * 60 - 120)
    const morning = mk(at(19, 7), at(19, 7, 1), 'siesta')
    const d = sleepDayDetail([mk(at(18, 21), at(19, 7), 'noche'), morning, fed], iso(19), 30, at(25, 12))
    expect(d.totals.nightMinutes).toBe(9 * 60 - 120)
    expect(d.totals.nightFeeds).toBe(3)
  })

  it('dos registros a la vez (el mismo sueño en los dos móviles) no suman dos veces', () => {
    const a = mk(at(20, 12), at(20, 14), 'siesta')
    const b = mk(at(20, 12, 5), at(20, 13, 55), 'siesta')
    expect(asleepMinutes([a.data, b.data])).toBe(120)
    const list = [mk(at(19, 21), at(20, 7), 'noche'), a, b, mk(at(20, 21), at(21, 7), 'noche')]
    const d = sleepDayDetail(list, iso(20), 30, at(25, 12))
    expect(d.totals.napMinutes).toBe(120)
    expect(d.totals.sleepMinutes).toBe(120 + 600)
    expect(sleepToday(list, iso(20), at(20, 23, 59)).totalMinutes).toBe(7 * 60 + 120 + 179)
  })

  it('una noche en tres trozos da una noche y ninguna siesta de más', () => {
    const list = [
      mk(at(19, 21), at(20, 7), 'noche'),
      mk(at(20, 10), at(20, 11), 'siesta'),
      mk(at(20, 21, 50), at(21, 0, 40), 'noche'),
      mk(at(21, 1, 20), at(21, 3, 50), 'noche'),
      mk(at(21, 4, 30), at(21, 7, 20), 'noche'),
      mk(at(21, 10), at(21, 11), 'siesta'),
    ]
    const d = sleepDayDetail(list, iso(20), 30, at(25, 12))
    expect(d.totals.napCount).toBe(1)
    expect(d.nights.map((n) => n.id)).toEqual([list[2].id, list[3].id, list[4].id])
    // 2 h 50 + 2 h 30 + 2 h 50.
    expect(d.totals.nightMinutes).toBe(170 + 150 + 170)
    // Dos huecos entre trozos: dos despertares.
    expect(d.totals.nightWakes).toBe(2)
    expect(d.rows.filter((r) => r.type === 'night')).toHaveLength(3)
    // El día siguiente empieza al levantarse del último trozo y no se queda con los otros.
    const next = sleepDayDetail(list, iso(21), 31, at(25, 12))
    expect(next.wokeAt).toBe(at(21, 7, 20).getTime())
    expect(next.totals.napCount).toBe(1)
    // El arco de la noche y las tendencias dicen lo mismo.
    expect(nightArc(list, iso(20), 30, at(25, 12)).asleep).toBe(490)
    expect(dayStats(list, iso(20), 30, at(25, 12)).nightSleep).toBe(490)
  })

  // D111: un trozo de la mañana es de la noche si la separa un despertar corto (45 min o menos); antes valían 2 h, y
  // con un bebé de semanas se comían la primera siesta. El que empieza antes de las 06:00 es noche siempre.
  it('un trozo de noche que empieza pasadas las 06:00 sigue siendo noche, no una siesta', () => {
    const list = [
      mk(at(19, 21), at(20, 7), 'noche'),
      mk(at(20, 21), at(20, 23, 30), 'noche'),
      mk(at(21, 0, 15), at(21, 6), 'noche'),
      mk(at(21, 6, 30), at(21, 8), 'siesta'),
      mk(at(21, 11), at(21, 12), 'siesta'),
    ]
    const d = sleepDayDetail(list, iso(20), 30, at(25, 12))
    expect(d.nights.map((n) => n.id)).toEqual([list[1].id, list[2].id, list[3].id])
    expect(d.totals.nightMinutes).toBe(150 + 345 + 90)
    const next = sleepDayDetail(list, iso(21), 31, at(25, 12))
    expect(next.wokeAt).toBe(at(21, 8).getTime())
    expect(next.totals.napCount).toBe(1)
    // El Diario dice lo mismo.
    const diario = sleepDays(list, at(25, 12)).find((x) => x.date === iso(21))
    expect(diario?.naps).toBe(1)
  })

  it('la duración de cada siesta en Tendencias no cuenta sus despertares', () => {
    const list = [mk(at(19, 21), at(20, 7), 'noche'), mk(at(20, 12), at(20, 14), 'siesta', [wake(at(20, 12, 30), at(20, 13))]), mk(at(20, 21), at(21, 7), 'noche')]
    expect(dayStats(list, iso(20), 30, at(25, 12)).naps.map((n) => n.minutes)).toEqual([90])
  })

  it('ningún día suma más de lo que dura, tampoco en la semana de recién nacida', () => {
    const now = at(25, 12)
    const birth = toIsoDate(new Date(now.getTime() - NEWBORN_AGE_DAYS * 86_400_000))
    const list = newbornWeekSleeps(now).map((data, i) => ({ id: `n${i}`, type: 'sleep', data }) as Entry<'sleep'>)
    const days = statsRange(list, addDays(iso(25), -7), iso(25), birth, now)
    expect(days.filter((x) => x.totalSleep != null).length).toBeGreaterThan(3)
    for (let i = 0; i <= 7; i++) {
      const date = addDays(iso(25), -i)
      const d = sleepDayDetail(list, date, 20, now)
      if (d.totals.dayMinutes != null) expect(d.totals.sleepMinutes, date).toBeLessThanOrEqual(d.totals.dayMinutes)
      expect(d.totals.sleepMinutes, date).toBeLessThanOrEqual(24 * 60)
    }
    for (const x of days) if (x.totalSleep != null) expect(x.totalSleep, x.date).toBeLessThan(24 * 60)
    // Un día de la semana entera, a mano: siestas de 1 h 30, 2 h, 1 h 30 y 45 min, y la noche en tres trozos.
    expect(days.find((x) => x.date === addDays(iso(25), -5))?.totalSleep).toBe(90 + 120 + 90 + 45 + 170 + 150 + 170)
  })

  it('el Diario dice lo mismo que «Su día»', () => {
    const list = [mk(at(19, 21), at(20, 7), 'noche'), mk(at(20, 12), at(20, 14), 'siesta'), mk(at(20, 12, 5), at(20, 13, 55), 'siesta'), mk(at(20, 21, 50), at(21, 0, 40), 'noche'), mk(at(21, 1, 20), at(21, 7), 'noche', [wake(at(21, 3), at(21, 3, 30))])]
    const days = sleepDays(list, at(25, 12))
    const d20 = days.find((x) => x.date === iso(20))!
    const detail = sleepDayDetail(list, iso(20), 30, at(25, 12))
    expect(d20.totalMinutes).toBe(detail.totals.sleepMinutes)
    expect(d20.naps).toBe(2)
    // Cada registro sale una vez en el Diario.
    expect(days.flatMap((x) => x.sessions.map((s) => s.id)).sort()).toEqual(list.map((s) => s.id).sort())
  })

  describe('casos límite', () => {
    it('sin datos', () => {
      expect(asleepMinutes([])).toBe(0)
      const d = sleepDayDetail([], iso(20), 30, at(25, 12))
      expect(d.totals).toMatchObject({ sleepMinutes: 0, napCount: 0, nightMinutes: null, dayMinutes: null })
      expect(dayStats([], iso(20), 30, at(25, 12)).totalSleep).toBeNull()
      expect(sleepDays([])).toEqual([])
    })

    it('un día a medias: sin la hora de levantarse no hay total para las medias', () => {
      const d = dayStats([mk(at(20, 10), at(20, 11), 'siesta'), mk(at(20, 21), at(21, 7), 'noche')], iso(20), 30, at(25, 12))
      expect(d.totalSleep).toBeNull()
      expect(d.nightSleep).toBe(600)
    })

    it('un sueño en marcha cuenta hasta ahora, y el despertar abierto de ahora no es sueño', () => {
      const now = at(20, 14)
      const running = mk(at(20, 12), null, 'siesta')
      expect(asleepMinutes([running.data], -Infinity, Infinity, now)).toBe(120)
      const awake = mk(at(20, 12), null, 'siesta', [wake(at(20, 13, 30), null)])
      expect(asleepMinutes([awake.data], -Infinity, Infinity, now)).toBe(90)
    })

    it('un despertar sin hora de fin en un sueño ya terminado no se resta (no se sabe cuánto duró)', () => {
      const s = mk(at(19, 22), at(20, 7), 'noche', [wake(at(20, 2), null), wake(at(20, 4), at(20, 4, 20))])
      expect(asleepMinutes([s.data])).toBe(9 * 60 - 20)
    })

    it('recorta a la ventana y no cuenta lo que no ha pasado', () => {
      const s: SleepData = { start: at(20, 22).toISOString(), end: at(21, 6).toISOString(), kind: 'noche', wakes: [] }
      expect(asleepMinutes([s], at(21, 0).getTime(), at(22, 0).getTime())).toBe(6 * 60)
      expect(sleepToday([mk(at(20, 22), at(21, 6), 'noche')], iso(21), at(21, 5)).totalMinutes).toBe(5 * 60)
    })
  })
})
