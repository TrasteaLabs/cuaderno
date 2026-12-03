import { describe, expect, it } from 'vitest'
import { memoryStore } from '../../test/memoryStore'
import { saveBirth } from './birth'
import type { Entry } from '../../domain/types'

async function expectingChild() {
  const store = await memoryStore()
  const child = await store.create({
    type: 'child',
    date: '2026-10-26',
    data: { name: 'Lucía', sex: 'f', born: false, birthDate: '2026-10-26', ids: [], vaccinePlan: 'andalucia', photoFileId: null },
  })
  return { store, child: child as Entry<'child'> }
}

describe('Ha nacido', () => {
  it('marca el nacimiento y guarda las medidas al nacer sin bloquear la base de datos', async () => {
    const { store, child } = await expectingChild()
    await saveBirth(store, child, { date: '2026-10-24', time: '03:15', weight: '3250', length: '50', head: '34,5', place: 'Reina Sofía', photo: [] })

    const updated = await store.get<'child'>(child.id)
    expect(updated?.data.born).toBe(true)
    expect(updated?.data.birthDate).toBe('2026-10-24')
    const m = await store.list<'measurement'>({ types: ['measurement'] })
    expect(m).toHaveLength(1)
    expect(m[0].data).toMatchObject({ weightKg: 3.25, lengthCm: 50, headCm: 34.5 })

    // Después se puede seguir guardando con normalidad.
    await store.create({ type: 'note', childId: child.id, date: '2026-10-25', data: { text: 'Primer día en casa', files: [] } })
    expect(await store.count({ types: ['note'] })).toBe(1)
  })

  it('repetirlo no duplica la medida al nacer', async () => {
    const { store, child } = await expectingChild()
    const form = { date: '2026-10-24', time: '03:15', weight: '3,2', length: '', head: '', place: '', photo: [] }
    await saveBirth(store, child, form)
    const again = (await store.get<'child'>(child.id))!
    await saveBirth(store, again, { ...form, weight: '3,3' })
    const m = await store.list<'measurement'>({ types: ['measurement'] })
    expect(m).toHaveLength(1)
    expect(m[0].data.weightKg).toBe(3.3)
  })
})
