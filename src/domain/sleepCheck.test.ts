import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FORGOTTEN_NAP_HOURS, FORGOTTEN_NIGHT_HOURS, forgottenHours, sleepIssues } from './sleepCheck'
import { sleepDayDetail } from './sleepDay'
import { dayStats, mean, statsRange } from './sleepTrends'
import type { Entry } from './types'

/** Lo raro, marcado (encargo 013, D100): un sueño que se pisa con otro o que dura de más no cuenta en las medias. */

let seq = 0
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const iso = (d: number) => `2027-03-${String(d).padStart(2, '0')}`
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche') => ({ id: `k${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes: [] } }) as unknown as Entry<'sleep'>

/** Un día entero: la noche de la víspera, dos siestas y su noche. */
const day = (d: number) => [mk(at(d - 1, 21), at(d, 7), 'noche'), mk(at(d, 10), at(d, 11), 'siesta'), mk(at(d, 14), at(d, 15, 30), 'siesta')]

describe('lo raro de lo apuntado (D100)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at(25, 12))
  })
  afterEach(() => vi.useRealTimers())

  it('marca los dos sueños que se pisan, no los que solo se tocan', () => {
    const a = mk(at(20, 12), at(20, 14), 'siesta')
    const b = mk(at(20, 12, 5), at(20, 13, 55), 'siesta')
    const touching = mk(at(20, 14, 0), at(20, 15), 'siesta')
    const issues = sleepIssues([a, b, touching])
    expect(issues.get(a.id)?.kind).toBe('overlap')
    expect(issues.get(b.id)?.kind).toBe('overlap')
    expect(issues.has(touching.id)).toBe(false)
  })

  it('marca la siesta de 9 h, la noche de 15 h y la siesta olvidada en marcha; no una de 3 h ni una en marcha de 2 h', () => {
    const long = mk(at(20, 12), at(20, 21), 'siesta')
    const night = mk(at(21, 20), at(22, 11), 'noche')
    const ok = mk(at(23, 12), at(23, 15), 'siesta')
    const running = mk(at(25, 6), null, 'siesta')
    const issues = sleepIssues([long, night, ok, running], at(25, 12))
    expect(issues.get(long.id)).toEqual({ kind: 'long', hours: 9 })
    expect(issues.get(night.id)?.kind).toBe('long')
    expect(issues.has(ok.id)).toBe(false)
    // En marcha 6 h: el mismo umbral que el aviso del cronómetro olvidado (013, revisión).
    expect(issues.get(running.id)).toEqual({ kind: 'long', hours: 6 })
    expect(sleepIssues([mk(at(25, 10), null, 'siesta')], at(25, 12)).size).toBe(0)
    expect(FORGOTTEN_NAP_HOURS).toBe(4)
  })

  it('acostado a las 18:45, no parece olvidado a las 4 h: a esa hora ya es la noche (D115)', () => {
    const early = mk(at(24, 18, 45), null, 'siesta')
    expect(forgottenHours(early.data)).toBe(FORGOTTEN_NIGHT_HOURS)
    expect(sleepIssues([early], at(24, 23, 30)).size).toBe(0)
    expect(forgottenHours(mk(at(24, 13), null, 'siesta').data)).toBe(FORGOTTEN_NAP_HOURS)
  })

  it('un día con un sueño marcado no entra en la media, y vuelve a entrar al corregirlo', () => {
    const base = [...day(20), ...day(21), mk(at(21, 21), at(22, 7), 'noche')]
    const dup = mk(at(21, 10, 5), at(21, 10, 55), 'siesta')
    const good = statsRange(base, iso(20), iso(21), iso(1), at(25, 12))
    expect(good.map((d) => d.totalSleep)).toEqual([150 + 600, 150 + 600])

    const marked = statsRange([...base, dup], iso(20), iso(21), iso(1), at(25, 12))
    const d21 = marked.find((d) => d.date === iso(21))!
    expect(d21.review).toBe(true)
    expect(d21).toMatchObject({ totalSleep: null, daySleep: null, nightSleep: null, napCount: null, nightWakes: null })
    expect(mean(marked.map((d) => d.totalSleep))).toBe(750)
    // En «Su día» sale en la lista con su motivo.
    const detail = sleepDayDetail([...base, dup], iso(21), 50, at(25, 12))
    const rows = detail.rows.filter((r) => (r.type === 'nap' || r.type === 'night') && r.issue)
    expect(rows.map((r) => (r.type === 'nap' || r.type === 'night') && r.entry.id).sort()).toEqual([base[4].id, dup.id].sort())

    // Corregido (el duplicado, a la papelera): el día vuelve a contar.
    expect(dayStats(base, iso(21), 50, at(25, 12)).totalSleep).toBe(750)
  })
})
