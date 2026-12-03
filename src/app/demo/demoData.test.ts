import { describe, expect, it } from 'vitest'
import { memoryStore } from '../../test/memoryStore'
import { seedDemo } from './demoData'
import { addDays, today } from '../../domain/dates'
import { distinctWords } from '../../domain/words'

describe('Cuaderno de prueba', () => {
  it('con hermanos o gemelos, dos hijos del distinto sexo, cada uno con lo suyo y un solo pediatra (017)', async () => {
    for (const stage of ['hermanos', 'gemelos'] as const) {
      const store = await memoryStore()
      const first = await seedDemo(store, { name: 'Bebé de prueba', ageDays: 400, stage })
      const children = await store.list<'child'>({ types: ['child'], order: 'asc' })
      expect(children).toHaveLength(2)
      const [a, b] = [children.find((c) => c.id === first)!, children.find((c) => c.id !== first)!]
      expect([a.data.sex, b.data.sex]).toEqual(['f', 'm'])
      expect(b.data.birthDate === a.data.birthDate, stage).toBe(stage === 'gemelos')
      for (const c of children) expect(await store.count({ types: ['measurement'], childId: c.id }), c.data.name).toBeGreaterThan(0)
      expect((await store.list<'contact'>({ types: ['contact'] })).filter((c) => c.data.role === 'Pediatra')).toHaveLength(1)
    }
  })

  it('crea una niña con datos de ejemplo de todos los módulos', async () => {
    const store = await memoryStore()
    await seedDemo(store, { name: 'Bebé de prueba', ageDays: 460 })
    const children = await store.list({ types: ['child'] })
    expect(children).toHaveLength(1)
    for (const type of ['measurement', 'vaccine', 'sleep', 'milestone', 'food_try', 'procedure', 'contact', 'note', 'health'] as const) {
      expect(await store.count({ types: [type] }), type).toBeGreaterThan(0)
    }
  })

  it('con el catarro, suelto, el antitérmico «si hace falta» con sus tomas en esos días', async () => {
    const store = await memoryStore()
    await seedDemo(store, { name: 'Bebé de prueba', ageDays: 460 })
    const [cold] = (await store.list<'health'>({ types: ['health'] })).filter((v) => v.data.kind === 'enfermedad')
    const [loose] = (await store.list<'medication'>({ types: ['medication'] })).filter((m) => !m.parentId && m.data.everyHours == null)
    expect(loose.data.name).toBe('Paracetamol')
    const doses = await store.list<'dose'>({ parentId: loose.id })
    expect(doses.length).toBeGreaterThan(0)
    expect(doses.every((d) => d.date! >= cold.date! && d.date! <= cold.data.endDate!)).toBe(true)
  })

  it('desde el año tiene sus palabras, sin repetir ninguna y tres un mismo día; antes, ninguna', async () => {
    const store = await memoryStore()
    await seedDemo(store, { name: 'Bebé de prueba', ageDays: 460 })
    const words = await store.list<'word'>({ types: ['word'] })
    expect(words.length).toBeGreaterThanOrEqual(8)
    expect(distinctWords(words)).toHaveLength(words.length)
    const perDay = new Map<string, number>()
    for (const w of words) perDay.set(w.date!, (perDay.get(w.date!) ?? 0) + 1)
    expect(Math.max(...perDay.values())).toBe(3)
    const young = await memoryStore()
    await seedDemo(young, { name: 'Bebé de prueba', ageDays: 300 })
    expect(await young.count({ types: ['word'] })).toBe(0)
  })

  it('a dos años sin siestas (sleepUntilMonths): el sueño acaba a los 20 meses', async () => {
    const store = await memoryStore()
    await seedDemo(store, { name: 'Bebé de prueba', ageDays: 730, sleepUntilMonths: 20 })
    const birth = (await store.list<'child'>({ types: ['child'] }))[0].data.birthDate
    const last = (await store.list<'sleep'>({ types: ['sleep'], limit: 1 }))[0]
    expect(last.date! < addDays(birth, Math.ceil(20 * 30.44))).toBe(true)
    expect(last.date! > addDays(birth, 19 * 30)).toBe(true)
  })

  it('sin la opción, el sueño sigue hasta hoy', async () => {
    const store = await memoryStore()
    await seedDemo(store, { name: 'Bebé de prueba', ageDays: 730 })
    const last = (await store.list<'sleep'>({ types: ['sleep'], limit: 1 }))[0]
    expect(last.date! >= addDays(today(), -1)).toBe(true)
  })
})
