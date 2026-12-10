import { describe, expect, it } from 'vitest'
import { readSleeps, sleepKinds } from './sleepKinds'
import type { Entry } from './types'

let seq = 0
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche' = 'siesta') =>
  ({ id: `k${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes: [] } }) as unknown as Entry<'sleep'>
const at = (day: number, h: number, m = 0) => new Date(2027, 1, day, h, m)
const kinds = (list: Entry<'sleep'>[]) => list.map((s) => sleepKinds(list).get(s.id))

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
    expect(kinds([mk(at(10, 19), at(10, 19, 40)), mk(at(10, 20), null, 'noche')])).toEqual(['noche', 'noche'])
    expect(kinds([mk(at(11, 5, 50), null, 'siesta')])).toEqual(['siesta'])
  })

  it('al leer no se toca lo guardado, y una parte de una lista ya leída no se vuelve a decidir', () => {
    const list = [mk(at(9, 21), at(10, 4), 'noche'), mk(at(10, 4, 20), at(10, 7))]
    const read = readSleeps(list)
    expect(list[1].data.kind).toBe('siesta')
    expect(read[1].data.kind).toBe('noche')
    expect(read[0]).toBe(list[0])
    // Solo el trozo de la mañana, sin la noche de antes: sigue siendo noche.
    expect(readSleeps([read[1]])[0].data.kind).toBe('noche')
    expect(readSleeps(read)).toBe(read)
  })
})
