import { describe, expect, it } from 'vitest'
import { planTap, widgetSnapshot, describeTap, type WidgetTap } from './sleepWidget'
import { toIsoDate } from './dates'
import type { Entry, SleepWake } from './types'

let seq = 0
const mk = (s: Date, e: Date | null, kind: 'siesta' | 'noche', wakes: SleepWake[] = []) =>
  ({ id: `s${seq++}`, type: 'sleep', data: { start: s.toISOString(), end: e ? e.toISOString() : null, kind, wakes } }) as Entry<'sleep'>
const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
const child = (ageDays: number, born = true) =>
  ({ id: 'c', type: 'child', data: { name: 'Lucía', born, birthDate: toIsoDate(new Date(2027, 2, 20 - ageDays)) } }) as unknown as Entry<'child'>
const tap = (action: WidgetTap['action'], d: Date): WidgetTap => ({ id: `t${seq++}`, action, at: d.getTime() })

/** Un día tipo: noche de 20:30 a 7:00 y siestas a las 9:00 (45 min) y a las 12:00 (1 h 30). */
function day(d: number) {
  return [
    mk(at(d - 1, 20, 30), at(d, 7), 'noche'),
    mk(at(d, 9), at(d, 9, 45), 'siesta'),
    mk(at(d, 12), at(d, 13, 30), 'siesta'),
  ]
}
const week = (last: number) => Array.from({ length: 7 }, (_, i) => day(last - i)).flat()

describe('La foto para el widget', () => {
  it('con un sueño en marcha: desde cuándo, de qué tipo y si está despierta dentro de él', () => {
    const night = mk(at(19, 21, 50), null, 'noche', [{ start: at(20, 1).toISOString(), end: at(20, 1, 20).toISOString() }, { start: at(20, 3).toISOString(), end: null }])
    const s = widgetSnapshot([night], child(120), 'always', at(20, 3, 12))
    expect(s.sleep).toEqual({ start: at(19, 21, 50).getTime(), kind: 'noche', wakes: 2, awakeMs: 20 * 60000, openWake: at(20, 3).getTime() })
    expect(s.expected).toEqual([])
  })

  it('el cronómetro cuenta con segundos; las siestas del día, por sus horas (D115)', () => {
    const sec = (d: Date, s: number) => new Date(d.getTime() + s * 1000)
    const wake = { start: sec(at(20, 15, 20), 10).toISOString(), end: sec(at(20, 15, 30), 5).toISOString() }
    const nap = mk(sec(at(20, 9), 5), sec(at(20, 9, 33), 56), 'siesta')
    const s = widgetSnapshot([nap, mk(sec(at(20, 15), 40), null, 'siesta', [wake])], child(120), 'always', sec(at(20, 15, 48), 59))
    expect(s.sleep?.start).toBe(sec(at(20, 15), 40).getTime())
    expect(s.sleep?.awakeMs).toBe(9 * 60_000 + 55_000)
    expect(s.day?.napMinutes).toBe(33)
  })

  it('despierta: desde cuándo y lo que viene, como rango de hora (lo mismo que en Hoy, D111)', () => {
    const today = [mk(at(19, 20, 30), at(20, 7), 'noche'), mk(at(20, 9, 5), at(20, 9, 50), 'siesta')]
    const s = widgetSnapshot([...week(19), ...today], child(120), 'asleep', at(20, 10, 30))
    expect(s.sleep).toBeNull()
    expect(s.awakeSince).toBe(at(20, 9, 50).getTime())
    // Estos días, unas 2 h 15 sin dormir tras la siesta de la mañana.
    expect(s.expected).toEqual([{ kind: 'siesta', lo: at(20, 11, 50).getTime(), hi: at(20, 12, 10).getTime() }])
    expect(s.notify).toBe('asleep')
  })

  it('tras la última siesta, lo que viene es la noche', () => {
    const today = [mk(at(19, 20, 30), at(20, 7), 'noche'), mk(at(20, 9), at(20, 9, 45), 'siesta'), mk(at(20, 12), at(20, 13, 30), 'siesta')]
    const s = widgetSnapshot([...week(19), ...today], child(120), 'always', at(20, 15))
    expect(s.expected).toEqual([{ kind: 'noche', lo: at(20, 20, 20).getTime(), hi: at(20, 20, 40).getTime() }])
  })

  it('lleva el resumen del día para el widget ancho: siestas terminadas y la noche de esta mañana (D52)', () => {
    const today = [mk(at(19, 20, 30), at(20, 7), 'noche', [{ start: at(20, 2).toISOString(), end: at(20, 2, 30).toISOString() }]), mk(at(20, 9, 5), at(20, 9, 50), 'siesta'), mk(at(20, 12), null, 'siesta')]
    const s = widgetSnapshot([...week(19), ...today], child(120), 'always', at(20, 12, 30))
    expect(s.day).toEqual({ naps: 1, napMinutes: 45, lastNight: { minutes: 600, wakes: 1 } })
  })

  it('«Anoche» suma todos los trozos y los despertares entre ellos, como en Sueño (D115)', () => {
    const parts = [mk(at(19, 17, 50), at(20, 1), 'siesta', [{ start: at(19, 22).toISOString(), end: at(19, 22, 10).toISOString() }]), mk(at(20, 1, 20), at(20, 6, 30), 'noche')]
    expect(widgetSnapshot(parts, child(120), 'always', at(20, 8)).day?.lastNight).toEqual({ minutes: 12 * 60 + 10, wakes: 2 })
  })

  it('con una siesta en marcha no lleva hora siguiente: depende de cuándo se despierte (D111)', () => {
    const today = [mk(at(19, 20, 30), at(20, 7), 'noche'), mk(at(20, 9, 5), null, 'siesta')]
    const s = widgetSnapshot([...week(19), ...today], child(120), 'always', at(20, 9, 30))
    expect(s.expected).toEqual([])
  })

  it('antes de las 8 semanas no hay previsión (D30)', () => {
    const today = [mk(at(19, 20, 30), at(20, 7), 'noche')]
    const s = widgetSnapshot([...week(19), ...today], child(40), 'always', at(20, 10, 30))
    expect(s.awakeSince).toBe(at(20, 7).getTime())
    expect(s.expected).toEqual([])
  })

  it('antes de nacer no dice nada', () => {
    expect(widgetSnapshot(week(19), child(0, false), 'always', at(20, 10))).toMatchObject({ born: false, sleep: null, awakeSince: null })
  })
})

describe('Un toque del widget en el cuaderno', () => {
  const now = at(20, 16)

  it('se ha dormido: un sueño en marcha a la hora del toque, siesta o noche según la hora', () => {
    const p = planTap([mk(at(20, 12), at(20, 13), 'siesta')], tap('sleep', at(20, 14, 5)), now)
    expect(p).toEqual({ kind: 'create', data: { start: at(20, 14, 5).toISOString(), end: null, kind: 'siesta', wakes: [] }, finish: null })
    const n = planTap([], tap('sleep', at(20, 21, 30)), at(20, 22))
    expect(n.kind === 'create' && n.data.kind).toBe('noche')
  })

  it('un toque repetido o ya pasado no duplica nada', () => {
    const t = tap('sleep', at(20, 14, 5))
    expect(planTap([mk(at(20, 14, 5), null, 'siesta')], t, now)).toEqual({ kind: 'done' })
    expect(planTap([mk(at(20, 14, 5), at(20, 15), 'siesta')], t, now)).toEqual({ kind: 'done' })
    expect(planTap([], tap('wake', at(20, 15)), now)).toEqual({ kind: 'done' })
  })

  it('si el otro móvil ya apuntó un sueño que se solapa, no lo pisa y lo dice', () => {
    const p = planTap([mk(at(20, 14), null, 'siesta')], tap('sleep', at(20, 14, 30)), now)
    expect(p.kind).toBe('skip')
  })

  it('se ha despertado: termina la siesta a la hora del toque', () => {
    const nap = mk(at(20, 14, 5), null, 'siesta')
    const p = planTap([nap], tap('wake', at(20, 14, 50)), now)
    expect(p).toMatchObject({ kind: 'update', entry: nap, data: { end: at(20, 14, 50).toISOString(), kind: 'siesta' } })
  })

  it('de noche: despertar, volver a dormir y fin de la noche', () => {
    let night = mk(at(19, 21, 50), null, 'noche')
    const n = at(20, 8)
    const w = planTap([night], tap('nightWake', at(20, 3)), n)
    expect(w).toMatchObject({ kind: 'update', data: { end: null, wakes: [{ start: at(20, 3).toISOString(), end: null }] } })
    night = { ...night, data: w.kind === 'update' ? w.data : night.data }
    expect(planTap([night], tap('nightWake', at(20, 3, 1)), n)).toEqual({ kind: 'done' })
    const b = planTap([night], tap('backToSleep', at(20, 3, 20)), n)
    expect(b).toMatchObject({ kind: 'update', data: { wakes: [{ start: at(20, 3).toISOString(), end: at(20, 3, 20).toISOString() }] } })
    night = { ...night, data: b.kind === 'update' ? b.data : night.data }
    const w2 = planTap([night], tap('nightWake', at(20, 7, 10)), n)
    night = { ...night, data: w2.kind === 'update' ? w2.data : night.data }
    // Fin de la noche estando despierta: terminó cuando se despertó, y ese despertar no cuenta.
    const e = planTap([night], tap('endNight', at(20, 7, 40)), n)
    expect(e).toMatchObject({ kind: 'update', data: { end: at(20, 7, 10).toISOString(), kind: 'noche' } })
    expect(e.kind === 'update' && e.data.wakes).toHaveLength(1)
  })

  it('con la noche dejada abierta al levantarse, «Se ha dormido» la cierra en su hora y empieza la siesta (D115)', () => {
    const night = mk(at(19, 21), null, 'noche', [{ start: at(20, 7).toISOString(), end: null }])
    for (const action of ['sleep', 'backToSleep'] as const) {
      const p = planTap([night], tap(action, at(20, 9, 30)), at(20, 10))
      expect(p).toMatchObject({ kind: 'create', data: { start: at(20, 9, 30).toISOString(), end: null, kind: 'siesta' }, finish: { entry: night, data: { end: at(20, 7).toISOString(), wakes: [] } } })
    }
    // De madrugada, en cambio, sigue la misma noche: se cierra el despertar.
    const early = mk(at(19, 21), null, 'noche', [{ start: at(20, 3).toISOString(), end: null }])
    expect(planTap([early], tap('sleep', at(20, 3, 50)), at(20, 4))).toMatchObject({ kind: 'update', data: { end: null, wakes: [{ end: at(20, 3, 50).toISOString() }] } })
  })

  it('acostado a las 18:45, un «Se ha despertado» de madrugada abre un despertar y no termina la noche (D115)', () => {
    const early = mk(at(19, 18, 45), null, 'siesta')
    expect(planTap([early], tap('wake', at(20, 2)), at(20, 2, 1))).toMatchObject({ kind: 'update', data: { end: null, wakes: [{ start: at(20, 2).toISOString(), end: null }] } })
    // Y a la hora de dormirse, si fue solo un rato, es una siesta que termina.
    expect(planTap([early], tap('wake', at(19, 19, 30)), at(19, 19, 31))).toMatchObject({ kind: 'update', data: { end: at(19, 19, 30).toISOString(), kind: 'siesta' } })
  })

  it('«Se ha despertado» en la siesta de un registro partido la termina, sobre el registro (D115)', () => {
    const wakes = [{ start: at(20, 7).toISOString(), end: at(20, 9, 30).toISOString() }]
    const night = mk(at(19, 21), null, 'noche', wakes)
    const when = at(20, 10, 30)
    expect(widgetSnapshot([night], child(120), 'always', when).sleep).toMatchObject({ kind: 'siesta', start: at(20, 9, 30).getTime() })
    expect(planTap([night], tap('wake', when), when)).toMatchObject({ kind: 'update', entry: { id: night.id }, data: { end: when.toISOString(), wakes } })
  })

  it('por la noche, con la de anoche abierta y nada más apuntado en el día, empieza otra (D115)', () => {
    const last = mk(at(19, 21), null, 'noche', [{ start: at(20, 7).toISOString(), end: null }])
    expect(planTap([last], tap('sleep', at(20, 21, 15)), at(20, 21, 16))).toMatchObject({ kind: 'create', data: { start: at(20, 21, 15).toISOString(), kind: 'noche' }, finish: { data: { end: at(20, 7).toISOString() } } })
  })

  it('un «Se ha despertado» repetido, ya pasado a despertar de la noche, no apunta otro (D115)', () => {
    const wakes = [{ start: at(20, 2).toISOString(), end: at(20, 2, 20).toISOString() }]
    expect(planTap([mk(at(19, 18, 45), null, 'siesta', wakes)], tap('wake', at(20, 2)), at(20, 3)).kind).toBe('done')
  })

  it('un toque anterior al sueño en marcha no lo termina', () => {
    expect(planTap([mk(at(20, 15), null, 'siesta')], tap('wake', at(20, 14, 50)), now).kind).toBe('skip')
  })

  it('se describe con su hora', () => {
    expect(describeTap(tap('sleep', at(20, 14, 5)))).toBe('se ha dormido a las 14:05')
  })
})
