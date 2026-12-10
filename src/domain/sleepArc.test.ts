import { describe, expect, it } from 'vitest'
import { dayArc, nextSleep, nightArc } from './sleepArc'
import { toIsoDate } from './dates'
import type { Entry, SleepWake } from './types'

let seq = 0
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', wakes: SleepWake[] = []) =>
  ({ id: `s${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes } }) as Entry<'sleep'>
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const iso = (day: number) => toIsoDate(at(day, 12))
const AGE = 120

/** Un día tipo: noche desde la víspera a las 20:30 hasta las 7:00, siestas a las 9:00 (45 min) y a las 12:00 (1 h 30). */
function day(d: number, naps: [number, number, number][] = [[9, 0, 45], [12, 0, 90]]) {
  const out = [mk(at(d - 1, 20, 30), at(d, 7), 'noche')]
  for (const [h, m, dur] of naps) out.push(mk(at(d, h, m), new Date(at(d, h, m).getTime() + dur * 60000), 'siesta'))
  return out
}
const week = (last: number, naps?: [number, number, number][]) => Array.from({ length: 7 }, (_, i) => day(last - i, naps)).flat()

describe('El arco del día', () => {
  it('va de que se levanta a su hora habitual de acostarse y sombrea lo que viene, por el rato despierta (D111)', () => {
    const today = [mk(at(19, 20, 30), at(20, 7, 10), 'noche'), mk(at(20, 9, 5), at(20, 9, 50), 'siesta')]
    const arc = dayArc([...week(19), ...today], iso(20), AGE, at(20, 10, 30))
    expect(arc.start).toBe(at(20, 7, 10).getTime())
    expect(arc.startKnown).toBe(true)
    expect(arc.end).toBe(at(20, 20, 30).getTime())
    expect(arc.endKnown).toBe(false)
    expect(arc.items.map((i) => i.kind)).toEqual(['siesta'])
    // Estos días, de las 9:45 a las 12:00 despierta (2 h 15): despierta desde las 9:50, a las 12:05.
    expect(arc.proposal).toMatchObject({ kind: 'siesta', since: at(20, 9, 50).getTime(), awake: { lo: 135, hi: 135 } })
    expect(arc.expected).toEqual([{ from: at(20, 12, 5).getTime(), to: at(20, 12, 5).getTime(), startLo: at(20, 12, 5).getTime(), startHi: at(20, 12, 5).getTime() }])
    expect(arc.usualBed).not.toBeNull()
  })

  it('termina cuando empieza la noche y no espera nada en un día pasado', () => {
    const arc = dayArc(week(19), iso(18), AGE, at(20, 10))
    expect(arc.end).toBe(at(18, 20, 30).getTime())
    expect(arc.endKnown).toBe(true)
    expect(arc.items).toHaveLength(2)
    expect(arc.expected).toEqual([])
  })

  it('sin nada apuntado, va de 06:00 a 21:00', () => {
    const arc = dayArc([], iso(20), 10, at(20, 10))
    expect(arc.start).toBe(at(20, 6).getTime())
    expect(arc.end).toBe(at(20, 21).getTime())
  })
})

describe('La cuenta atrás (D30, D111)', () => {
  it('da un rango hasta su siguiente siesta, por lo que suele aguantar despierta', () => {
    const naps = week(19).filter((s) => s.data.kind === 'noche')
    // Se levanta a las 7:00 y se duerme a las 11:40, 12:00 o 12:20 según el día.
    for (let d = 13; d <= 19; d++) naps.push(mk(at(d, 11, 40 + (d % 3) * 20), at(d, 13, 20), 'siesta'))
    const arc = dayArc([...naps, mk(at(19, 20, 30), at(20, 7), 'noche')], iso(20), AGE, at(20, 11))
    const n = nextSleep(arc, at(20, 11))!
    expect(n.kind).toBe('siesta')
    expect(n.lo).toBe(40)
    expect(n.hi).toBe(80)
  })

  it('no dice nada sin datos o cuando ya se ha pasado', () => {
    expect(nextSleep(dayArc([], iso(20), AGE, at(20, 11)), at(20, 11))).toBeNull()
    const arc = dayArc(week(19), iso(20), AGE, at(20, 23))
    expect(nextSleep(arc, at(20, 23))).toBeNull()
  })
})

describe('El arco de la noche', () => {
  it('la de un día es la que empieza al acostarla ese día, con sus despertares (D52)', () => {
    const wakes = [{ start: at(20, 1, 40).toISOString(), end: at(20, 2).toISOString() }]
    const night = mk(at(19, 20, 15), at(20, 7, 10), 'noche', wakes)
    expect(nightArc([night], iso(20), AGE, at(20, 15)).night).toBeNull()
    const arc = nightArc([night], iso(19), AGE, at(20, 15))
    expect(arc.night).toBe(night)
    expect(arc.start).toBe(at(19, 20, 15).getTime())
    expect(arc.end).toBe(at(20, 7, 10).getTime())
    expect(arc.items[0].gaps).toHaveLength(1)
  })

  it('en plena noche enseña la de hoy, en marcha, con su hora habitual de despertarse', () => {
    const running = mk(at(20, 20, 30), null, 'noche')
    const arc = nightArc([...week(20), running], iso(20), AGE, at(20, 23))
    expect(arc.night).toBe(running)
    expect(arc.endKnown).toBe(false)
    expect(arc.usualWake).toEqual({ lo: at(21, 7).getTime(), hi: at(21, 7).getTime() })
    expect(arc.end).toBe(at(21, 7).getTime())
  })

  it('junta los trozos de la noche de las primeras semanas', () => {
    const parts = [mk(at(19, 22), at(20, 1), 'noche'), mk(at(20, 1, 30), at(20, 4), 'noche'), mk(at(20, 4, 30), at(20, 6, 40), 'noche')]
    const arc = nightArc(parts, iso(19), 12, at(20, 10))
    expect(arc.start).toBe(at(19, 22).getTime())
    expect(arc.end).toBe(at(20, 6, 40).getTime())
    expect(arc.items).toHaveLength(3)
    // El día empieza al terminar el último trozo.
    expect(dayArc(parts, iso(20), 12, at(20, 10)).start).toBe(at(20, 6, 40).getTime())
  })
})

describe('La noche de un día pasado', () => {
  it('es la de esa tarde, no la que terminó esa mañana (D52)', () => {
    const arc = nightArc(week(19), iso(17), AGE, at(20, 10))
    expect(arc.start).toBe(at(17, 20, 30).getTime())
    expect(arc.end).toBe(at(18, 7).getTime())
  })

  it('el día dice cuál es su noche', () => {
    const arc = dayArc(week(19), iso(17), AGE, at(20, 10))
    expect(arc.evening && new Date(arc.evening.data.start).getTime()).toBe(at(17, 20, 30).getTime())
  })
})
