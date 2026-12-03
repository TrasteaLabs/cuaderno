import { describe, expect, it } from 'vitest'
import { manualClock, memoryStore } from '../test/memoryStore'
import { HlcClock, parseHlc } from './hlc'
import { changesSince, mergeInto } from './merge'
import type { RecordType } from '../domain/types'

describe('HLC', () => {
  it('es monótono aunque el reloj retroceda', () => {
    let t = 1000
    const c = new HlcClock('a', () => t)
    const a = c.tick()
    t = 500
    const b = c.tick()
    const d = c.tick()
    expect(b > a).toBe(true)
    expect(d > b).toBe(true)
    expect(parseHlc(d).ms).toBe(1000)
  })

  it('tras observar una marca remota, la siguiente local es posterior', () => {
    const c = new HlcClock('a', () => 1000)
    const remote = new HlcClock('b', () => 99999).tick()
    c.observe(remote)
    expect(c.tick() > remote).toBe(true)
  })
})

describe('Store', () => {
  it('crea, lee, actualiza y borra de forma lógica', async () => {
    const s = await memoryStore()
    const e = await s.create({ type: 'note', date: '2026-03-01', data: { text: 'Hola Lucía', files: [] } })
    expect((await s.get(e.id))?.data).toEqual({ text: 'Hola Lucía', files: [] })

    const u = await s.update<'note'>(e.id, { data: { text: 'Hola de nuevo', files: [] } })
    expect(u.hlc > e.hlc).toBe(true)

    await s.remove(e.id)
    expect(await s.list()).toHaveLength(0)
    expect(await s.list({ includeDeleted: true })).toHaveLength(1)
    await s.restore(e.id)
    expect(await s.list()).toHaveLength(1)
  })

  it('busca sin importar tildes ni mayúsculas, con varias palabras', async () => {
    const s = await memoryStore()
    await s.create({ type: 'milestone', date: '2026-04-01', data: { title: 'Primer diente', text: 'Abajo, en el centro', files: [] } })
    await s.create({ type: 'note', date: '2026-04-02', data: { text: 'Día de playa', files: [] } })
    expect(await s.list({ search: 'DIENTE centro' })).toHaveLength(1)
    expect(await s.list({ search: 'dia' })).toHaveLength(1)
    expect(await s.list({ search: '100%' })).toHaveLength(0)
  })

  it('ordena por fecha y filtra por tipo, rango y nivel', async () => {
    const s = await memoryStore()
    const visit = await s.create({ type: 'health', date: '2026-05-10', data: { kind: 'revision', title: 'Revisión 2 meses', files: [] } })
    await s.create({ type: 'measurement', parentId: visit.id, date: '2026-05-10', data: { weightKg: 5.1 } })
    await s.create({ type: 'note', date: '2026-05-01', data: { text: 'a', files: [] } })
    const top = await s.list({ topLevel: true })
    expect(top.map((e) => e.type)).toEqual(['health', 'note'])
    expect(await s.list({ types: ['measurement'] })).toHaveLength(1)
    expect(await s.list({ from: '2026-05-05', to: '2026-05-31' })).toHaveLength(2)
  })

  it('cuenta por rango de fechas y solo los principales, sin traerlos (ir a un mes del Diario)', async () => {
    const s = await memoryStore()
    const childId = 'nina'
    for (const date of ['2026-04-30', '2026-05-01', '2026-05-20', '2026-06-30', '2026-07-01']) await s.create({ type: 'note', childId, date, data: { text: date, files: [] } })
    const parent = await s.create({ type: 'note', childId, date: '2026-06-01', data: { text: 'con hijo', files: [] } })
    await s.create({ type: 'note', childId, parentId: parent.id, date: '2026-06-01', data: { text: 'hijo', files: [] } })
    await s.create({ type: 'note', childId: 'otra', date: '2026-05-10', data: { text: 'de otra niña', files: [] } })
    await s.create({ type: 'health', childId, date: '2026-05-10', data: { kind: 'revision', title: 'otro tipo', files: [] } })
    const gone = await s.create({ type: 'note', childId, date: '2026-05-15', data: { text: 'borrada', files: [] } })
    await s.remove(gone.id)

    const q = { types: ['note' as const], childId, from: '2026-05-01', to: '2026-06-30', topLevel: true }
    // Los dos extremos entran; ni el hijo, ni la otra niña, ni otro tipo, ni lo borrado.
    expect(await s.count(q)).toBe(4)
    expect(await s.count(q)).toBe((await s.list(q)).length)
    expect(await s.count({ ...q, topLevel: false })).toBe(5)
    expect(await s.count({ types: ['note'], childId, from: '2026-07-01' })).toBe(1)
    expect(await s.count({ types: ['note'], childId, to: '2026-04-30' })).toBe(1)
    // Sin rango, como hasta ahora.
    expect(await s.count({ types: ['note'], childId })).toBe(7)
  })

  it('al borrar un registro se borran sus hijos, y al restaurarlo vuelven', async () => {
    const s = await memoryStore()
    const visit = await s.create({ type: 'health', date: '2026-05-10', data: { kind: 'revision', title: 'R', files: [] } })
    await s.create({ type: 'measurement', parentId: visit.id, date: '2026-05-10', data: { weightKg: 5.1 } })
    await s.remove(visit.id)
    expect(await s.list()).toHaveLength(0)
    await s.restore(visit.id)
    expect(await s.list()).toHaveLength(2)
  })

  it('notifica los tipos que cambian', async () => {
    const s = await memoryStore()
    const seen: string[] = []
    s.subscribe((types) => seen.push(...types))
    await s.create({ type: 'sleep', date: '2026-05-10', data: { start: '2026-05-10T20:00:00Z', end: null, kind: 'noche' } })
    expect(seen).toEqual(['sleep'])
  })

  it('no reutiliza marcas anteriores tras reiniciar', async () => {
    const clock = manualClock()
    const s = await memoryStore('a', clock.now)
    const e = await s.create({ type: 'note', date: '2026-03-01', data: { text: 'x', files: [] } })
    clock.set('2020-01-01T00:00:00Z')
    const fresh = new (s.constructor as typeof import('./records').Store)(s.db, 'a', clock.now)
    await fresh.init()
    const u = await fresh.update(e.id, { date: '2026-03-02' })
    expect(u.hlc > e.hlc).toBe(true)
  })
})

describe('Fusión', () => {
  // D79: la 2.2.1 ya no conoce `temperature` ni `tooth`; lo apuntado con la 2.2.0 tiene que seguir viajando entero.
  it('un tipo retirado (temperatura, diente) pasa de un móvil a otro tal cual, y es idempotente', async () => {
    const clock = manualClock()
    const a = await memoryStore('a', clock.now)
    const b = await memoryStore('b', clock.now)
    const temp = await a.create({ type: 'temperature' as RecordType, date: '2026-10-26', time: '07:40', data: { celsius: 38.2, method: 'axilar' } as never })
    const tooth = await a.create({ type: 'tooth' as RecordType, date: '2026-10-26', data: { tooth: 81 } as never })
    const fromA = await changesSince(a)
    await mergeInto(b, fromA.records, [])
    await mergeInto(b, fromA.records, [])
    for (const e of [temp, tooth]) {
      const inB = await b.get(e.id)
      expect(inB).toMatchObject({ type: e.type, date: e.date, time: e.time, data: e.data, hlc: e.hlc })
      expect(inB?.deletedAt ?? null).toBeNull()
    }
    expect(await b.count()).toBe(await a.count())
  })

  it('gana el cambio más reciente, en cualquier orden, y es idempotente', async () => {
    const clock = manualClock()
    const a = await memoryStore('a', clock.now)
    const b = await memoryStore('b', clock.now)

    const e = await a.create({ type: 'note', date: '2026-03-01', data: { text: 'original', files: [] } })
    await mergeInto(b, (await changesSince(a)).records, [])
    clock.advance(1000)
    await a.update(e.id, { data: { text: 'editado en A', files: [] } })
    clock.advance(1000)
    await b.update(e.id, { data: { text: 'editado en B (después)', files: [] } })

    const fromA = await changesSince(a)
    const fromB = await changesSince(b)
    await mergeInto(a, fromB.records, [])
    await mergeInto(b, fromA.records, [])
    await mergeInto(b, fromA.records, []) // repetido: no cambia nada

    const inA = await a.get<'note'>(e.id)
    const inB = await b.get<'note'>(e.id)
    expect(inA?.data.text).toBe('editado en B (después)')
    expect(inB?.data).toEqual(inA?.data)
    expect(inB?.hlc).toBe(inA?.hlc)
  })

  it('una copia antigua no pisa datos más nuevos y los borrados viajan', async () => {
    const clock = manualClock()
    const a = await memoryStore('a', clock.now)
    const e = await a.create({ type: 'note', date: '2026-03-01', data: { text: 'v1', files: [] } })
    const other = await a.create({ type: 'note', date: '2026-03-02', data: { text: 'otro', files: [] } })
    const oldBackup = await changesSince(a)
    clock.advance(5000)
    await a.update(e.id, { data: { text: 'v2', files: [] } })
    await a.remove(other.id)

    const r = await mergeInto(a, oldBackup.records, [])
    expect(r.applied).toBe(0)
    expect((await a.get<'note'>(e.id))?.data.text).toBe('v2')
    expect(await a.get(other.id)).toMatchObject({ deletedAt: expect.any(String) })
  })

  // 005 P4 (H25): las dudas y los hechos son registros normales: viajan, se fusionan y sus borrados son lápidas.
  it('dos móviles guardan dudas y hechos a la vez y se fusionan; un hecho borrado queda como lápida', async () => {
    const clock = manualClock()
    const a = await memoryStore('a', clock.now)
    const b = await memoryStore('b', clock.now)
    const qA = await a.create({ type: 'question', date: '2026-10-03', time: '10:00', data: { question: '¿Cuándo puede tomar huevo?', answer: 'Desde los 6 meses.', origin: [{ kind: 'ai' }], forPediatrician: false, author: 'Mamá', provider: 'fake', model: 'fake-fast' } })
    const fA = await a.create({ type: 'family_fact', date: '2026-10-03', data: { text: 'Vamos a la guardería desde enero', author: 'Mamá' } })
    const qB = await b.create({ type: 'question', date: '2026-10-03', time: '10:01', data: { question: '¿Es normal que babee tanto?', answer: 'Suele ser normal…', origin: [{ kind: 'guide', title: 'Los dientes', sourceTitle: 'AEP', url: 'https://example.org', reviewedAt: '2026-10-01' }], forPediatrician: true, author: 'Papá', provider: 'fake', model: 'fake-deep' } })
    const fB = await b.create({ type: 'family_fact', date: '2026-10-03', data: { text: 'Duerme en su cuarto', author: 'Papá' } })

    const fromA = await changesSince(a)
    const fromB = await changesSince(b)
    await mergeInto(a, fromB.records, [])
    await mergeInto(b, fromA.records, [])
    for (const s of [a, b]) {
      expect((await s.list({ types: ['question'] })).map((e) => e.id).sort()).toEqual([qA.id, qB.id].sort())
      expect((await s.list({ types: ['family_fact'] })).map((e) => e.id).sort()).toEqual([fA.id, fB.id].sort())
      expect((await s.get<'question'>(qB.id))?.data).toEqual(qB.data)
    }

    // B borra el hecho de A: viaja como lápida (borrado lógico) y A no lo resucita al fusionar otra vez lo suyo.
    clock.advance(1000)
    await b.remove(fA.id)
    const again = await changesSince(b)
    await mergeInto(a, again.records, [])
    await mergeInto(b, (await changesSince(a)).records, [])
    for (const s of [a, b]) {
      const tomb = await s.get<'family_fact'>(fA.id)
      expect(tomb).toMatchObject({ deletedAt: expect.any(String), data: { text: 'Vamos a la guardería desde enero' } })
      expect((await s.list({ types: ['family_fact'] })).map((e) => e.id)).toEqual([fB.id])
      expect((await s.list({ types: ['family_fact'], includeDeleted: true })).map((e) => e.id).sort()).toEqual([fA.id, fB.id].sort())
    }
  })

  // Caso límite de la versión anterior (D78): un móvil sin estos tipos los guarda tal cual y los devuelve enteros.
  it('una duda o un hecho pasan por un móvil que no los conoce sin perder nada', async () => {
    const clock = manualClock()
    const a = await memoryStore('a', clock.now)
    const old = await memoryStore('old', clock.now)
    const q = await a.create({ type: 'question', date: '2026-10-03', data: { question: '¿Fiebre con 38?', answer: '…', origin: [{ kind: 'ai' }], forPediatrician: false, provider: 'fake', model: 'fake-fast' } })
    await mergeInto(old, (await changesSince(a)).records, [])
    const c = await memoryStore('c', clock.now)
    await mergeInto(c, (await changesSince(old)).records, [])
    expect(await c.get(q.id)).toMatchObject({ type: 'question', data: q.data, hlc: q.hlc, deletedAt: null })
  })

  it('detecta archivos cuyo contenido falta', async () => {
    const a = await memoryStore('a')
    const b = await memoryStore('b')
    await a.addFile({ id: 'f1', mime: 'image/jpeg', name: 'x.jpg', ext: 'jpg', size: 10, width: 1, height: 1, hasThumb: true, takenAt: null })
    const r = await mergeInto(b, [], (await changesSince(a)).files, async () => false)
    expect(r.missingFileIds).toEqual(['f1'])
    expect(await b.getFile('f1')).not.toBeNull()
  })
})

describe('Store.listWithChildren', () => {
  it('trae los principales con límite y todos sus hijos', async () => {
    const s = await memoryStore()
    for (const d of ['2026-01-01', '2026-02-01', '2026-03-01']) {
      const v = await s.create({ type: 'health', date: d, data: { kind: 'revision', title: d, files: [] } })
      for (let i = 0; i < 4; i++) await s.create({ type: 'vaccine', parentId: v.id, date: d, data: { name: `v${i}`, doseIds: [], files: [] } })
    }
    const r = await s.listWithChildren({ limit: 2 })
    expect(r.filter((e) => !e.parentId).map((e) => e.date)).toEqual(['2026-03-01', '2026-02-01'])
    expect(r.filter((e) => e.parentId)).toHaveLength(8)
  })
})
