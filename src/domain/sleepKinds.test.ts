import { describe, expect, it } from 'vitest'
import { readSleeps, recordId, runningKind, sleepKinds } from './sleepKinds'
import type { Entry, SleepWake } from './types'

let seq = 0
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche' = 'siesta', wakes: SleepWake[] = []) =>
  ({ id: `k${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes } }) as unknown as Entry<'sleep'>
const at = (day: number, h: number, m = 0) => new Date(2027, 1, day, h, m)
const kinds = (list: Entry<'sleep'>[], now?: Date) => list.map((s) => sleepKinds(list, now).get(s.id))
const wake = (s: Date, e: Date | null): SleepWake => ({ start: s.toISOString(), end: e ? e.toISOString() : null })
/** Cada trozo leído: su registro, su tipo y sus horas. */
const pieces = (list: Entry<'sleep'>[], now: Date) => readSleeps(list, now).map((s) => [recordId(s.id), s.data.kind, s.data.start, s.data.end])

describe('Noche o siesta, mirando el día (D111)', () => {
  it('lo que toca la madrugada es noche, también el trozo que empieza a las 05:30 tras un rato despierta', () => {
    const list = [mk(at(9, 21), at(10, 1), 'noche'), mk(at(10, 1, 30), at(10, 4), 'noche'), mk(at(10, 5, 30), at(10, 7))]
    expect(kinds(list)).toEqual(['noche', 'noche', 'noche'])
  })

  it('la siesta corta de última hora de la tarde, con un buen rato despierta antes de acostarse, es siesta', () => {
    const list = [mk(at(10, 19, 30), at(10, 20, 15), 'noche'), mk(at(10, 21, 30), at(11, 2), 'noche'), mk(at(11, 2, 30), at(11, 7), 'noche')]
    expect(kinds(list)).toEqual(['siesta', 'noche', 'noche'])
  })

  it('al acostarse: lo que empieza desde las 18:00 y llega a las 23:00, o dura 2 h 30, es noche', () => {
    expect(kinds([mk(at(10, 19, 37), at(10, 22, 21)), mk(at(10, 23, 55), at(11, 2, 9), 'noche')])).toEqual(['noche', 'noche'])
    expect(kinds([mk(at(10, 18, 5), at(10, 20, 26)), mk(at(10, 21, 54), at(11, 6), 'noche')])).toEqual(['siesta', 'noche'])
    expect(kinds([mk(at(10, 20, 30), at(10, 23, 10)), mk(at(11, 0, 30), at(11, 6), 'noche')])).toEqual(['noche', 'noche'])
  })

  it('un trozo de la mañana con un despertar corto es de la noche; tras una hora despierta, la primera siesta', () => {
    expect(kinds([mk(at(10, 20), at(11, 6), 'noche'), mk(at(11, 6, 30), at(11, 7, 30))])).toEqual(['noche', 'noche'])
    expect(kinds([mk(at(10, 20), at(11, 6, 40), 'noche'), mk(at(11, 7, 40), at(11, 8, 30))])).toEqual(['noche', 'siesta'])
  })

  it('hacia atrás, un despertar corto antes de la noche también es de ella, pero nunca antes de las 18:00', () => {
    expect(kinds([mk(at(10, 18, 30), at(10, 19, 20)), mk(at(10, 19, 50), at(11, 6), 'noche')])).toEqual(['noche', 'noche'])
    expect(kinds([mk(at(10, 17, 20), at(10, 18, 10)), mk(at(10, 18, 40), at(11, 6), 'noche')])).toEqual(['siesta', 'noche'])
  })

  it('si después falta algo por apuntar, el de la tarde-noche usa la regla de la hora', () => {
    expect(kinds([mk(at(10, 21, 30), at(10, 22, 50)), mk(at(11, 9), at(11, 10))])).toEqual(['noche', 'siesta'])
    // Pero lo que toca la madrugada es noche, aunque después falte la siesta de la mañana.
    expect(kinds([mk(at(10, 18, 40), at(11, 6, 30)), mk(at(11, 15), at(11, 16))])).toEqual(['noche', 'siesta'])
  })

  it('un sueño en marcha conserva el suyo y sirve de ancla para el trozo de antes', () => {
    expect(kinds([mk(at(10, 19), at(10, 19, 40)), mk(at(10, 20), null, 'noche')], at(10, 21))).toEqual(['noche', 'noche'])
    expect(kinds([mk(at(11, 9, 50), null, 'siesta')], at(11, 11))).toEqual(['siesta'])
  })

  it('el día del cambio de hora, las 05:30 siguen siendo de madrugada', () => {
    const oct = (h: number, m = 0) => new Date(2026, 9, 25, h, m)
    const mar = (h: number, m = 0) => new Date(2026, 2, 29, h, m)
    for (const d of [oct, mar]) expect(kinds([mk(d(5, 30), d(7, 30))])).toEqual(['noche'])
    for (const d of [oct, mar]) expect(kinds([mk(d(6, 10), d(7, 30))])).toEqual(['siesta'])
  })

  it('al leer no se toca lo guardado, y una parte de una lista ya leída no se vuelve a decidir', () => {
    const list = [mk(at(9, 21), at(10, 4), 'noche'), mk(at(10, 4, 20), at(10, 7))]
    const read = readSleeps(list)
    expect(list[1].data.kind).toBe('siesta')
    expect(read[1].data.kind).toBe('noche')
    // Copias siempre: lo guardado se vuelve a leer con cada hora (D115).
    expect(read[0]).not.toBe(list[0])
    expect(read[0]).toEqual(list[0])
    // Solo el trozo de la mañana, sin la noche de antes: sigue siendo noche.
    expect(readSleeps([read[1]])[0].data.kind).toBe('noche')
    expect(readSleeps(read)).toBe(read)
  })
})

describe('Un sueño en marcha pasa a noche cuando ya no puede ser siesta (D115)', () => {
  const at1845 = { start: at(10, 18, 45).toISOString(), kind: 'siesta' as const }

  it('acostarse a las 18:45: siesta al principio, noche a las 2 h 30', () => {
    expect(runningKind(at1845, at(10, 20))).toBe('siesta')
    expect(runningKind(at1845, at(10, 21, 15))).toBe('noche')
    expect(runningKind(at1845, at(11, 3))).toBe('noche')
    expect(readSleeps([mk(at(10, 18, 45), null)], at(10, 22))[0].data.kind).toBe('noche')
  })

  it('la siesta de la tarde que se alarga sigue siendo siesta hasta la madrugada', () => {
    expect(runningKind({ start: at(10, 16, 30).toISOString(), kind: 'siesta' }, at(10, 20))).toBe('siesta')
    expect(runningKind({ start: at(10, 16, 30).toISOString(), kind: 'siesta' }, at(11, 0, 10))).toBe('noche')
    // La de la mañana olvidada en marcha no se vuelve noche.
    expect(runningKind({ start: at(10, 11).toISOString(), kind: 'siesta' }, at(11, 1))).toBe('siesta')
  })
})

describe('Los despertares largos parten el sueño al leerlo (D115)', () => {
  it('la noche que se dejó abierta al levantarse termina cuando se despertó', () => {
    const list = [mk(at(9, 21), at(10, 12), 'noche', [wake(at(10, 7), at(10, 10, 30))])]
    expect(pieces(list, at(10, 13))).toEqual([
      [list[0].id, 'noche', at(9, 21).toISOString(), at(10, 7).toISOString()],
      [list[0].id, 'siesta', at(10, 10, 30).toISOString(), at(10, 12).toISOString()],
    ])
    expect(list[0].data.end).toBe(at(10, 12).toISOString())
  })

  it('un despertar de una hora de madrugada no parte la noche', () => {
    const list = [mk(at(9, 21), at(10, 7), 'noche', [wake(at(10, 2), at(10, 3))])]
    expect(pieces(list, at(10, 13))).toHaveLength(1)
  })

  it('un despertar abierto: de madrugada la noche sigue en marcha; a media mañana, ya terminó', () => {
    const night = (w: Date) => [mk(at(9, 21), null, 'noche', [wake(w, null)])]
    expect(readSleeps(night(at(10, 3)), at(10, 4))[0].data.end).toBeNull()
    expect(readSleeps(night(at(10, 7)), at(10, 7, 30))[0].data.end).toBeNull()
    const late = readSleeps(night(at(10, 7)), at(10, 9))
    expect(late.map((s) => s.data.end)).toEqual([at(10, 7).toISOString()])
    expect(late[0].data.wakes).toEqual([])
  })

  it('la noche que se dejó abierta no se une a la noche siguiente, aunque no se apunte nada en todo el día', () => {
    const night = [mk(at(9, 21), null, 'noche', [wake(at(10, 7), null)])]
    for (const now of [at(10, 9), at(10, 18), at(10, 21), at(11, 3), at(11, 21)]) expect(readSleeps(night, now).map((s) => s.data.end)).toEqual([at(10, 7).toISOString()])
    // Y si ya se había unido, se leen las dos.
    const joined = [mk(at(9, 21), at(11, 7), 'noche', [wake(at(10, 7), at(10, 21))])]
    expect(pieces(joined, at(11, 9)).map((p) => [p[1], p[2], p[3]])).toEqual([
      ['noche', at(9, 21).toISOString(), at(10, 7).toISOString()],
      ['noche', at(10, 21).toISOString(), at(11, 7).toISOString()],
    ])
  })

  it('un despertar que acaba a la vez que el sueño lo termina, sin una siesta de 0 minutos', () => {
    const list = [mk(at(9, 21), at(10, 7), 'noche', [wake(at(10, 6), at(10, 7))])]
    expect(pieces(list, at(10, 13))).toEqual([[list[0].id, 'noche', at(9, 21).toISOString(), at(10, 6).toISOString()]])
  })

  it('una siesta con un despertar largo son dos siestas', () => {
    const list = [mk(at(10, 11), at(10, 15), 'siesta', [wake(at(10, 12), at(10, 13, 30))])]
    expect(pieces(list, at(10, 18)).map((p) => p[1])).toEqual(['siesta', 'siesta'])
  })
})
