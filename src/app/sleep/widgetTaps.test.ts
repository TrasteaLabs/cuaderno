import { afterEach, describe, expect, it, vi } from 'vitest'
import { twoSiblings } from '../../test/siblings'
import { memoryStore } from '../../test/memoryStore'
import { applyAllWidgetTaps, currentWidgetSnapshot, tapMainAction, tapsByChild } from './widgetTaps'
import type { WidgetTap } from '../../domain/sleepWidget'
import { sleepProfile, sleepsAsOf } from '../../dev/sleepProfiles'
import { addDays, toIsoDate } from '../../domain/dates'

/**
 * El widget con hermanos (017): su foto lleva el id (y el nombre) del niño que enseña, cada toque va al niño de la
 * foto que se veía al tocarlo, aunque después se haya abierto a otro, y un toque de antes, sin niño, va al primero.
 */
const tap = (action: WidgetTap['action'], minutesAgo: number, child?: string): WidgetTap => ({ id: crypto.randomUUID(), action, at: Date.now() - minutesAgo * 60_000, ...(child ? { child } : {}) })

describe('El widget con hermanos', () => {
  it('la foto lleva el id y, con hermanos, el nombre de pila', async () => {
    const { services, a, b } = await twoSiblings()
    const sa = await currentWidgetSnapshot(services.store, a)
    const sb = await currentWidgetSnapshot(services.store, b)
    expect(sa).toMatchObject({ child: a.id, name: 'Lucía' })
    expect(sb).toMatchObject({ child: b.id, name: 'Hugo' })
  })

  it('con un solo hijo, la foto lleva el id y no el nombre', async () => {
    const store = await memoryStore()
    const id = crypto.randomUUID()
    const child = await store.create({ id, type: 'child', childId: id, date: '2026-01-01', data: { name: 'Lucía', sex: 'f', born: true, birthDate: '2026-01-01', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    const s = await currentWidgetSnapshot(store, child)
    expect(s.child).toBe(id)
    expect('name' in s).toBe(false)
  })

  it('cada toque va al niño de su foto, aunque esté abierto el otro; uno sin niño, al primero', async () => {
    const { services, a, b } = await twoSiblings()
    const store = services.store
    const before = async (id: string) => (await store.list<'sleep'>({ types: ['sleep'], childId: id })).length
    const [na, nb] = [await before(a.id), await before(b.id)]
    // Hugo se durmió desde el widget hace 40 min; el toque viejo (sin niño) es de una siesta de Lucía hace 20.
    const taps = [tap('sleep', 40, b.id), tap('sleep', 20)]
    const r = await applyAllWidgetTaps(store, taps)
    expect(r.handled.map((t) => t.id).sort()).toEqual(taps.map((t) => t.id).sort())
    expect(r.changed.map((c) => c.id).sort()).toEqual([a.id, b.id].sort())
    expect(await before(b.id)).toBe(nb + 1)
    expect(await before(a.id)).toBe(na + 1)
    const hugo = (await store.list<'sleep'>({ types: ['sleep'], childId: b.id })).find((s) => !s.data.end)
    expect(new Date(hugo!.data.start).getTime()).toBe(taps[0].at)
  })

  it('el toque de un niño que este cuaderno no tiene no va a nadie (se queda en la cola), ni el de uno sin nacer', () => {
    const kid = (id: string, born = true) => ({ id, data: { born } }) as never
    const groups = tapsByChild([kid('a'), kid('b', false)], [tap('sleep', 5, 'zz'), tap('sleep', 4, 'b'), tap('wake', 3, 'a'), tap('wake', 2)])
    expect(groups).toHaveLength(1)
    expect(groups[0].child).toMatchObject({ id: 'a' })
    expect(groups[0].taps.map((t) => t.child ?? null)).toEqual(['a', null])
  })
})

describe('El widget, tras tocar «Se ha despertado» (D111)', () => {
  afterEach(() => vi.useRealTimers())

  it('con la siesta en marcha no lleva hora siguiente; al despertarla, la foto nueva trae lo que viene', async () => {
    const p = sleepProfile('diez-meses')
    const nap = p.sleeps.find((s) => s.truth === 'siesta' && toIsoDate(s.start) === p.today)!
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(nap.start.getTime() + 20 * 60_000))
    const store = await memoryStore()
    const id = crypto.randomUUID()
    const child = await store.create({ id, type: 'child', childId: id, date: '2026-01-01', data: { name: 'Lucía', sex: 'f', born: true, birthDate: addDays(p.today, -p.ageDays), ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    for (const e of sleepsAsOf(p, new Date(), id)) await store.create({ type: 'sleep', childId: id, date: e.date, time: e.time, data: e.data })
    const asleep = await currentWidgetSnapshot(store, child)
    expect(asleep.sleep).not.toBeNull()
    expect(asleep.expected).toEqual([])

    vi.setSystemTime(nap.end)
    await applyAllWidgetTaps(store, [{ id: 'w', action: 'wake', at: nap.end.getTime(), child: id }])
    const awake = await currentWidgetSnapshot(store, child)
    expect(awake.sleep).toBeNull()
    expect(awake.expected).toHaveLength(1)
    expect(awake.expected[0].kind).toBe('siesta')
    expect(awake.expected[0].lo).toBeGreaterThan(nap.end.getTime())
  })
})

describe('El acceso directo del icono y la noche que se dejó abierta (D115)', () => {
  const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m)
  const setup = async (kind: 'siesta' | 'noche', start: Date, wake: Date | null) => {
    const store = await memoryStore()
    const id = crypto.randomUUID()
    const child = await store.create({ id, type: 'child', childId: id, date: '2026-10-01', data: { name: 'Lucía', sex: 'f', born: true, birthDate: '2026-10-01', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    const sleep = await store.create({ type: 'sleep', childId: id, date: toIsoDate(start), time: '20:00', data: { start: start.toISOString(), end: null, kind, wakes: wake ? [{ start: wake.toISOString(), end: null }] : [] } })
    const list = async () => (await store.list<'sleep'>({ types: ['sleep'], childId: id })).sort((a, b) => a.data.start.localeCompare(b.data.start))
    return { store, child, sleep, list }
  }

  it('de noche abre un despertar, como el botón de Hoy; «Deshacer» lo quita', async () => {
    const { store, child, sleep, list } = await setup('noche', at(19, 21), null)
    const r = await tapMainAction(store, child, at(20, 3))
    expect(r.tap.action).toBe('nightWake')
    expect((await list())[0].data).toMatchObject({ end: null, wakes: [{ start: at(20, 3).toISOString(), end: null }] })
    await r.undo!()
    expect((await list()).map((s) => s.data)).toEqual([sleep.data])
  })

  it('por la mañana, con la noche abierta, la cierra al despertarse y empieza la siesta; «Deshacer», las dos cosas', async () => {
    const { store, child, sleep, list } = await setup('noche', at(19, 21), at(20, 7))
    const r = await tapMainAction(store, child, at(20, 9, 30))
    expect((await list()).map((s) => [s.data.kind, s.data.start, s.data.end])).toEqual([
      ['noche', at(19, 21).toISOString(), at(20, 7).toISOString()],
      ['siesta', at(20, 9, 30).toISOString(), null],
    ])
    await r.undo!()
    expect((await list()).map((s) => s.data)).toEqual([sleep.data])
  })

  it('si se corta entre cerrar la noche y apuntar la siesta, no queda ninguna de las dos: el toque se repite entero', async () => {
    const { store, child, sleep, list } = await setup('noche', at(19, 21), at(20, 7))
    vi.spyOn(store, 'create').mockRejectedValueOnce(new Error('corte'))
    await expect(tapMainAction(store, child, at(20, 9, 30))).rejects.toThrow('corte')
    expect((await list()).map((s) => s.data)).toEqual([sleep.data])
    await tapMainAction(store, child, at(20, 9, 30))
    expect(await list()).toHaveLength(2)
  })
})
