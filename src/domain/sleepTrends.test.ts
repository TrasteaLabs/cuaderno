import { describe, expect, it } from 'vitest'
import { byNapCount, dayStats, mean, napsByOrdinal, statsRange, weeksRange } from './sleepTrends'
import type { Entry, SleepWake } from './types'

let seq = 0
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', wakes: SleepWake[] = []) =>
  ({ id: `t${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes } }) as Entry<'sleep'>
const iso = (d: number) => `2027-03-${String(d).padStart(2, '0')}`

function day(d: number, naps: [number, number][] = [[9, 45], [13, 90]]) {
  return [
    ...naps.map(([h, m]) => mk(at(d, h), new Date(at(d, h).getTime() + m * 60000), 'siesta')),
    mk(at(d, 20), at(d + 1, 7), 'noche', [{ start: at(d + 1, 2).toISOString(), end: at(d + 1, 2, 20).toISOString(), what: ['toma'] }]),
  ]
}
const first = mk(at(9, 20), at(10, 7), 'noche')

describe('Tendencias (D54)', () => {
  it('las cifras de un día entero', () => {
    const s = dayStats([first, ...day(10)], iso(10), 120, at(12, 10))
    expect(s).toMatchObject({ totalSleep: 135 + 640, daySleep: 135, nightSleep: 640, wokeAt: 420, bedAt: 480, napCount: 2, awakeTotal: 13 * 60 - 135, nightWakes: 1, nightAwake: 20, nightFeeds: 1, feedTimes: [840] })
    expect(s.wakeWindows.map((w) => w.minutes)).toEqual([120, 195, 330])
    expect(s.naps[0]).toEqual({ from: 540, to: 585, minutes: 45 })
    expect(s.wakeWindows[0]).toMatchObject({ from: 420, to: 540 })
  })

  it('un día a medias deja vacías las cifras que necesitan el día entero', () => {
    const s = dayStats([first, ...day(10).slice(0, 2)], iso(10), 120, at(10, 16))
    expect(s.totalSleep).toBeNull()
    expect(s.daySleep).toBeNull()
    expect(s.wokeAt).toBe(420)
  })

  it('agrupa por orden de siesta y por número de siestas al día', () => {
    const sessions = [first, ...day(10), ...day(11, [[9, 60], [12, 60], [15, 30]]), ...day(12)]
    const days = statsRange(sessions, iso(10), iso(12), iso(1), at(13, 10))
    const ord = napsByOrdinal(days)
    expect(ord.map((o) => o.ordinal)).toEqual([1, 2, 3])
    expect(ord[0].mean).toBe(50)
    const groups = byNapCount(days, 'naps')
    expect(groups.map((g) => [g.count, g.days])).toEqual([[2, 2], [3, 1]])
    expect(groups[0].parts).toEqual([45, 90])
    expect(byNapCount(days, 'windows')[1].parts).toHaveLength(4)
    expect(mean([1, null, 3])).toBe(2)
  })

  it('semanas de lunes a domingo', () => {
    const weeks = weeksRange([first, ...day(10)], iso(14), 2, iso(1), at(15, 10))
    expect(weeks.map((w) => w.monday)).toEqual(['2027-03-01', '2027-03-08'])
    expect(weeks[1].days).toHaveLength(7)
  })
})
