import { describe, expect, it } from 'vitest'
import { napName, sleepDayDetail } from './sleepDay'
import type { Entry, SleepWake } from './types'

let seq = 0
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', wakes: SleepWake[] = []) =>
  ({ id: `s${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes } }) as Entry<'sleep'>
const iso = (d: number) => `2027-03-${String(d).padStart(2, '0')}`

function day(d: number) {
  return [
    mk(at(d - 1, 20, 30), at(d, 7), 'noche'),
    mk(at(d, 9), at(d, 9, 45), 'siesta'),
    mk(at(d, 12), at(d, 13, 30), 'siesta'),
    mk(at(d, 20), at(d + 1, 6, 30), 'noche', [
      { start: at(d + 1, 1).toISOString(), end: at(d + 1, 1, 30).toISOString(), what: ['toma'] },
      { start: at(d + 1, 4).toISOString(), end: at(d + 1, 4, 10).toISOString() },
    ]),
  ]
}

describe('Un día en detalle (D53)', () => {
  it('va de que se despierta a su noche, con los ratos despierta entre medias, lo más reciente arriba', () => {
    const d = sleepDayDetail(day(20), iso(20), 120, at(22, 10))
    expect(d.rows.map((r) => r.type)).toEqual(['night', 'awake', 'nap', 'awake', 'nap', 'awake', 'woke'])
    const night = d.rows[0]
    expect(night.type === 'night' && [night.wakes, night.feeds]).toEqual([2, 1])
    const nap = d.rows[2]
    expect(nap.type === 'nap' && napName(nap.ordinal)).toBe('Segunda siesta')
    expect(d.totals).toMatchObject({ napCount: 2, napMinutes: 135, nightMinutes: 590, sleepMinutes: 725, nightWakes: 2, nightFeeds: 1 })
    // De 7:00 a 20:00 son 13 h; menos 2 h 15 de siestas.
    expect(d.totals.awakeMinutes).toBe(13 * 60 - 135)
  })

  it('hoy, sin noche aún: lo que lleva despierta queda abierto hasta ahora', () => {
    const today = day(20).slice(0, 3)
    const d = sleepDayDetail(today, iso(20), 120, at(20, 15))
    expect(d.rows[0]).toEqual({ type: 'awake', from: at(20, 13, 30).getTime(), to: at(20, 15).getTime(), open: true, night: false })
    expect(d.totals.awakeMinutes).toBe(8 * 60 - 135)
    expect(d.totals.nightMinutes).toBeNull()
  })

  it('a qué hora se levantó lleva la noche de la que sale, para corregirla', () => {
    const list = day(20)
    const woke = sleepDayDetail(list, iso(20), 120, at(22, 10)).rows.at(-1)!
    expect(woke.type === 'woke' && [woke.at, woke.entry.id]).toEqual([at(20, 7).getTime(), list[0].id])
  })

  it('el hueco entre dos trozos de la noche es un despertar, no un rato sin dormir del día (D115)', () => {
    const list = [...day(20).slice(0, 3), mk(at(20, 20), at(21, 1), 'noche'), mk(at(21, 1, 40), at(21, 7), 'noche')]
    const d = sleepDayDetail(list, iso(20), 120, at(22, 10))
    expect(d.rows.flatMap((r) => (r.type === 'awake' ? [[(r.to - r.from) / 60000, r.night]] : []))).toEqual([[40, true], [390, false], [135, false], [120, false]])
    expect(d.totals.nightWakes).toBe(1)
  })
})
