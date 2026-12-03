import { afterEach, describe, expect, it, vi } from 'vitest'
import { NEWBORN_DUPLICATE, NEWBORN_FED_NIGHT, NEWBORN_LONG_NAP, newbornWeekSleeps } from './newbornWeek'

const dayOf = (iso: string) => new Date(iso).toDateString()
const back = (now: Date, n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n).toDateString()

describe('la semana de recién nacida de __demo.newborn (013)', () => {
  afterEach(() => vi.useRealTimers())
  const now = new Date(2026, 10, 27, 11, 0)

  it('trae lo que hace falta ver: noches en trozos, tomas, un duplicado y una siesta de 9 h', () => {
    const list = newbornWeekSleeps(now)
    const minutes = (s: { start: string; end: string | null }) => (new Date(s.end!).getTime() - new Date(s.start).getTime()) / 60000
    expect(list.some((s) => s.end && minutes(s) === 9 * 60 && dayOf(s.start) === back(now, NEWBORN_LONG_NAP))).toBe(true)
    const fed = list.find((s) => s.wakes?.length === 3)!
    expect(dayOf(fed.start)).toBe(back(now, NEWBORN_FED_NIGHT))
    expect(fed.wakes!.every((w) => w.what?.includes('toma'))).toBe(true)
    const noon = list.filter((s) => dayOf(s.start) === back(now, NEWBORN_DUPLICATE) && new Date(s.start).getHours() === 12)
    expect(noon).toHaveLength(2)
    // Una noche en tres trozos, los tres de noche.
    const pieces = list.filter((s) => s.kind === 'noche' && new Date(s.start).getTime() >= new Date(now.getFullYear(), now.getMonth(), now.getDate() - 4, 21).getTime() && new Date(s.start).getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3, 8).getTime())
    expect(pieces).toHaveLength(3)
  })

  it('no apunta nada del futuro y deja en marcha como mucho uno', () => {
    for (const h of [0, 3, 11, 13, 20, 23]) {
      const at = new Date(2026, 10, 27, h, 10)
      const list = newbornWeekSleeps(at)
      expect(list.every((s) => new Date(s.start).getTime() <= at.getTime())).toBe(true)
      expect(list.filter((s) => !s.end).length).toBeLessThanOrEqual(1)
    }
  })
})
