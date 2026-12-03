import { describe, expect, it, vi } from 'vitest'
import { memoryStore } from '../test/memoryStore'
import { memoryFileStore } from '../store/files'
import type { Notebook, Services } from '../app/services'
import { addDays } from '../domain/dates'
import { emptyRefusal, seed } from './seed'
import { homeWords } from '../test/casa'

async function services(notebook: Notebook): Promise<Services> {
  const mem = memoryFileStore()
  return { notebook, store: await memoryStore(), files: Object.assign(mem, { clearAll: async () => mem.files.clear() }), sync: null }
}

describe('__seed desde la consola', () => {
  it('vaciar solo vale con el cuaderno de prueba y fuera del móvil', () => {
    expect(emptyRefusal('prueba', false)).toBeNull()
    expect(emptyRefusal('real', false)).toMatch(/cuaderno de prueba/)
    expect(emptyRefusal('prueba', true)).toMatch(/móvil/)
  })

  it('con el cuaderno real se niega a vaciar y no toca nada', async () => {
    const sv = await services('real')
    const empty = vi.fn(async () => undefined)
    await expect(seed(sv, empty, 60, { reset: true })).rejects.toThrow(/cuaderno de prueba/)
    expect(empty).not.toHaveBeenCalled()
    expect(await sv.store.count()).toBe(0)
  })

  it('con el de prueba vacía primero y, sin sueño, siembra una niña que dejó de apuntarlo a los 20 meses', async () => {
    const sv = await services('prueba')
    const empty = vi.fn(async () => undefined)
    await seed(sv, empty, 730, { reset: true, noSleep: true })
    expect(empty).toHaveBeenCalledOnce()
    const birth = (await sv.store.list<'child'>({ types: ['child'] }))[0].data.birthDate
    const last = (await sv.store.list<'sleep'>({ types: ['sleep'], limit: 1 }))[0]
    expect(last.date! < addDays(birth, Math.ceil(20 * 30.44))).toBe(true)
  })

  it('siembra una niña por defecto, un niño o un bebé sin sexo, con su nombre inventado', async () => {
    for (const [sex, name, want] of [[undefined, 'Lucía', 'f'], ['m', 'Hugo', 'm'], [null, 'Alex', null]] as const) {
      const sv = await services('prueba')
      await seed(sv, async () => undefined, 6, sex === undefined ? {} : { sex })
      const child = (await sv.store.list<'child'>({ types: ['child'] }))[0]
      expect(child.data.sex).toBe(want)
      expect(child.data.name).toBe(name)
      expect(homeWords(JSON.stringify(child.data))).toEqual([])
      expect(JSON.stringify(child.data)).not.toMatch(/Reina Sofía/)
    }
  })

  it('sin vaciar, añade al cuaderno abierto como hasta ahora', async () => {
    const sv = await services('real')
    const empty = vi.fn(async () => undefined)
    await seed(sv, empty, 6)
    expect(empty).not.toHaveBeenCalled()
    expect(await sv.store.count({ types: ['child'] })).toBe(1)
  })
})
