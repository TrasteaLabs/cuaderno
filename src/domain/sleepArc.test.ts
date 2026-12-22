import { describe, expect, it } from 'vitest'
import { dayArc, nightArc } from './sleepArc'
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
    // Estos días aguanta 2 h 15 tras la primera siesta (de las 9:45 a las 12:00) y 2 h de recién levantado, que cuenta
    // menos. Hoy acabó a las 9:50: hacia las 12:00, con 20 min de margen como poco y a los 5 minutos hacia fuera.
    expect(arc.proposal).toEqual({ kind: 'siesta', since: at(20, 9, 50).getTime(), lo: at(20, 11, 45).getTime(), hi: at(20, 12, 10).getTime() })
    expect(arc.usualBed).not.toBeNull()
  })

  it('termina cuando empieza la noche y no espera nada en un día pasado', () => {
    const arc = dayArc(week(19), iso(18), AGE, at(20, 10))
    expect(arc.end).toBe(at(18, 20, 30).getTime())
    expect(arc.endKnown).toBe(true)
    expect(arc.items).toHaveLength(2)
    expect(arc.proposal).toBeNull()
  })

  it('sin nada apuntado, va de 06:00 a 21:00', () => {
    const arc = dayArc([], iso(20), 10, at(20, 10))
    expect(arc.start).toBe(at(20, 6).getTime())
    expect(arc.end).toBe(at(20, 21).getTime())
  })
})

describe('Lo que viene (D30, D111, D115)', () => {
  it('da entre qué horas viene la siguiente siesta, por lo que suele aguantar sin dormir', () => {
    const naps = week(19).filter((s) => s.data.kind === 'noche')
    // Se levanta a las 7:00 y se duerme a las 11:40, 12:00 o 12:20 según el día.
    for (let d = 13; d <= 19; d++) naps.push(mk(at(d, 11, 40 + (d % 3) * 20), at(d, 13, 20), 'siesta'))
    const arc = dayArc([...naps, mk(at(19, 20, 30), at(20, 7), 'noche')], iso(20), AGE, at(20, 11))
    expect(arc.proposal).toMatchObject({ kind: 'siesta', lo: at(20, 11, 40).getTime(), hi: at(20, 12, 20).getTime() })
  })

  it('no dice nada sin datos o cuando ya se ha pasado', () => {
    expect(dayArc([], iso(20), AGE, at(20, 11)).proposal).toBeNull()
    expect(dayArc(week(19), iso(20), AGE, at(20, 23)).proposal).toBeNull()
  })

  it('cuenta más lo reciente: si esta semana aguanta más, propone más tarde', () => {
    // Hace once días dormía la primera siesta a las 9:00; desde entonces, a las 9:40.
    const list = Array.from({ length: 14 }, (_, i) => day(6 + i, i < 3 ? [[9, 0, 45], [12, 0, 90]] : [[9, 40, 45], [12, 40, 90]])).flat()
    const p = dayArc([...list, mk(at(19, 20, 30), at(20, 7), 'noche')], iso(20), AGE, at(20, 7, 30)).proposal!
    expect(p.kind).toBe('siesta')
    expect(p.lo).toBeGreaterThanOrEqual(at(20, 9, 15).getTime())
    expect(p.hi).toBeGreaterThanOrEqual(at(20, 9, 40).getTime())
  })

  it('un día raro no ensancha lo que propone', () => {
    const odd = day(16, [[10, 50, 45], [14, 0, 90]])
    const list = [...[13, 14, 15, 17, 18, 19].flatMap((d) => day(d)), ...odd, ...day(20, [])]
    const p = dayArc(list, iso(20), AGE, at(20, 7, 30)).proposal!
    expect(p.kind).toBe('siesta')
    expect(p.lo).toBeLessThanOrEqual(at(20, 9).getTime())
    expect(p.hi).toBeGreaterThanOrEqual(at(20, 9).getTime())
    expect(p.hi - p.lo).toBeLessThanOrEqual(30 * 60000)
  })
})

describe('El arco de la noche', () => {
  it('la de un día es la que empieza al acostarla ese día, con sus despertares (D52)', () => {
    const wakes = [{ start: at(20, 1, 40).toISOString(), end: at(20, 2).toISOString() }]
    const night = mk(at(19, 20, 15), at(20, 7, 10), 'noche', wakes)
    expect(nightArc([night], iso(20), AGE, at(20, 15)).night).toBeNull()
    const arc = nightArc([night], iso(19), AGE, at(20, 15))
    expect(arc.night?.id).toBe(night.id)
    expect(arc.start).toBe(at(19, 20, 15).getTime())
    expect(arc.end).toBe(at(20, 7, 10).getTime())
    expect(arc.items[0].gaps).toHaveLength(1)
  })

  it('en plena noche enseña la de hoy, en marcha, con su hora habitual de despertarse', () => {
    const running = mk(at(20, 20, 30), null, 'noche')
    const arc = nightArc([...week(20), running], iso(20), AGE, at(20, 23))
    expect(arc.night?.id).toBe(running.id)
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

describe('La noche que empieza a media tarde (D115)', () => {
  it('sale en el arco, en marcha y ya terminada en dos trozos', () => {
    const running = nightArc([mk(at(19, 17, 50), null, 'siesta')], iso(19), AGE, at(20, 1))
    expect([running.start, running.startKnown, running.items.length]).toEqual([at(19, 17, 50).getTime(), true, 1])
    const parts = [mk(at(19, 17, 50), at(20, 1), 'siesta'), mk(at(20, 1, 20), at(20, 6, 30), 'noche')]
    const done = nightArc(parts, iso(19), AGE, at(20, 10))
    expect([done.start, done.items.length, done.asleep]).toEqual([at(19, 17, 50).getTime(), 2, 12 * 60 + 20])
  })

  it('y el domingo del cambio de hora de marzo, a las 18:30', () => {
    const d = (day: number, h: number, m = 0) => new Date(2026, 2, day, h, m)
    const arc = nightArc([mk(d(29, 18, 30), null, 'siesta')], '2026-03-29', AGE, d(29, 23, 30))
    expect([arc.start, arc.items.length]).toEqual([d(29, 18, 30).getTime(), 1])
    // Sin nada apuntado, las horas de partida son las del reloj.
    const empty = dayArc([], '2026-03-29', 10, d(29, 10))
    expect([empty.start, empty.end]).toEqual([d(29, 6).getTime(), d(29, 21).getTime()])
  })
})

describe('De madrugada (D115)', () => {
  it('entre dos trozos de la noche no propone una siesta: calla', () => {
    // Dos semanas con la noche en tres trozos y tres siestas.
    const nights = (d: number) => [mk(at(d - 1, 21), at(d, 0, 10), 'noche'), mk(at(d, 0, 45), at(d, 3, 15 + (d % 3) * 5), 'noche'), mk(at(d, 3, 50), at(d, 7), 'noche')]
    const naps = (d: number) => [mk(at(d, 8, 30), at(d, 9, 30), 'siesta'), mk(at(d, 11, 30), at(d, 13), 'siesta'), mk(at(d, 16), at(d, 17), 'siesta')]
    const past = Array.from({ length: 14 }, (_, i) => [...nights(6 + i), ...naps(6 + i)]).flat()
    const tonight = [mk(at(19, 21), at(20, 0, 10), 'noche'), mk(at(20, 0, 45), at(20, 3, 20), 'noche')]
    expect(dayArc([...past, ...tonight], iso(20), AGE, at(20, 3, 30)).proposal).toBeNull()
    // Ya levantado, sí.
    const up = [...tonight, mk(at(20, 3, 50), at(20, 7), 'noche')]
    expect(dayArc([...past, ...up], iso(20), AGE, at(20, 7, 30)).proposal).toMatchObject({ kind: 'siesta' })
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
