import { describe, expect, it } from 'vitest'
import { average, dayStats, dayStrip, isRecorded, lastWholeDay, mean, statsRange, usual, weeksUntil } from './sleepTrends'
import type { Entry, SleepWake } from './types'

let seq = 0
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', wakes: SleepWake[] = []) =>
  ({ id: `t${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes } }) as Entry<'sleep'>
const iso = (d: number) => `2027-03-${String(d).padStart(2, '0')}`

/** Un día y su noche, de 20:00 a 07:00, con un despertar de 20 min a las 02:00 en el que ha tomado. */
function day(d: number, naps: [number, number][] = [[9, 45], [13, 90]], wakes = true) {
  return [
    ...naps.map(([h, m]) => mk(at(d, h), new Date(at(d, h).getTime() + m * 60000), 'siesta')),
    mk(at(d, 20), at(d + 1, 7), 'noche', wakes ? [{ start: at(d + 1, 2).toISOString(), end: at(d + 1, 2, 20).toISOString(), what: ['toma'] }] : []),
  ]
}
const first = mk(at(9, 20), at(10, 7), 'noche')

describe('Las cifras de un día (D54, D115)', () => {
  it('las de un día entero', () => {
    const s = dayStats([first, ...day(10)], iso(10), 120, at(12, 10))
    expect(s).toEqual({
      date: iso(10),
      totalSleep: 135 + 640,
      daySleep: 135,
      nightSleep: 640,
      wokeAt: 420,
      bedAt: 480,
      napCount: 2,
      naps: [45, 90],
      awake: [120, 195, 330],
      nightWakes: 1,
      nightFeeds: 1,
      longestNight: 6 * 60,
      review: false,
    })
  })

  it('un día a medias deja vacías las cifras que necesitan el día entero', () => {
    const s = dayStats([first, ...day(10).slice(0, 2)], iso(10), 120, at(10, 16))
    expect(s).toMatchObject({ totalSleep: null, daySleep: null, nightSleep: null, napCount: null, bedAt: null, longestNight: null, awake: [], wokeAt: 420 })
  })

  it('la noche en dos trozos: un despertar más, que no es un rato sin dormir', () => {
    const s = dayStats([first, mk(at(10, 12), at(10, 14), 'siesta'), mk(at(10, 20), at(11, 1), 'noche'), mk(at(11, 1, 30), at(11, 7), 'noche')], iso(10), 120, at(12, 10))
    expect(s).toMatchObject({ awake: [300, 360], nightWakes: 1, nightSleep: 630, longestNight: 330 })
  })
})

describe('Las semanas (D115)', () => {
  const list = [first, ...[10, 11, 12, 13, 14, 15, 16].flatMap((d) => day(d))]

  it('acaban en el último día entero: ayer o, con la noche en marcha, antes de ayer', () => {
    expect(lastWholeDay(list, at(17, 10))).toBe(iso(16))
    // De madrugada, con la noche del 16 en marcha, el 16 aún no ha acabado.
    const running = [...list.slice(0, -1), mk(at(16, 20), null, 'noche')]
    expect(lastWholeDay(running, at(17, 3))).toBe(iso(15))
  })

  it('son siete días seguidos, sin los de antes de nacer', () => {
    const weeks = weeksUntil(list, iso(16), 3, iso(8), at(17, 10))
    expect(weeks.map((w) => [w.from, w.to, w.days.length])).toEqual([
      [iso(3), iso(9), 2],
      [iso(10), iso(16), 7],
    ])
  })

  it('la media y lo habitual piden tres días con ese dato', () => {
    const days = statsRange(list, iso(10), iso(16), iso(1), at(17, 10))
    expect(average(days, 'total')).toBe(775)
    expect(average(days, 'naps')).toBe(2)
    expect(usual(days, 'nap')).toMatchObject({ lo: 45, hi: 90 })
    expect(average(days.slice(0, 2), 'total')).toBeNull()
    expect(usual(days.slice(0, 2), 'bedAt')).toBeNull()
    expect(mean([1, null, 3])).toBe(2)
  })

  it('sin ningún despertar apuntado no se sabe si no hubo', () => {
    const none = statsRange([first, ...day(10, undefined, false), ...day(11, undefined, false)], iso(10), iso(11), iso(1), at(17, 10))
    expect(isRecorded(none, 'wakes')).toBe(false)
    expect(isRecorded(none, 'feeds')).toBe(false)
    expect(isRecorded(statsRange(list, iso(10), iso(11), iso(1), at(17, 10)), 'feeds')).toBe(true)
  })
})

describe('Un día dibujado (D115)', () => {
  it('va de 06:00 a 06:00, sin los despertares y sin pasarse de los lados', () => {
    const strip = dayStrip([first, ...day(10)], iso(10), at(12, 10))
    const hours = strip.map((p) => [p.kind, +(p.from * 24).toFixed(2), +(p.to * 24).toFixed(2)])
    expect(hours).toEqual([
      ['noche', 0, 1],
      ['siesta', 3, 3.75],
      ['siesta', 7, 8.5],
      ['noche', 14, 20],
      ['noche', 20.33, 24],
    ])
  })
})
