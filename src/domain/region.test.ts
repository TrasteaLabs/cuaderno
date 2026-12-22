import { describe, expect, it } from 'vitest'
import { homeLabel, homeOf, inheritedHome, inheritedTerritory, saveHome } from './region'
import { twoSiblings } from '../test/siblings'
import type { Entry } from './types'

const c = (vaccinePlan?: string) => ({ data: { vaccinePlan } }) as Entry<'child'>

describe('Dónde vive la familia (018)', () => {
  it('lo que se enseña', () => {
    expect(homeLabel(c())).toBe('Andalucía')
    expect(homeLabel(c('pais-vasco'))).toBe('País Vasco')
    expect(homeLabel(c('comun'))).toBe('Sin indicar')
    expect(homeLabel(c('territorio-de-una-version-nueva'))).toBe('Sin indicar')
  })

  it('lo que hereda un hijo nuevo: el del primero; sin valor, Andalucía explícito', () => {
    expect(inheritedHome([c('madrid'), c('galicia')])).toBe('madrid')
    expect(inheritedHome([c()])).toBe('andalucia')
    expect(inheritedHome([c('comun')])).toBe('comun')
    expect(inheritedHome([])).toBe('comun')
  })

  it('saveHome escribe en todos los hijos, solo ese campo, y no reescribe lo que ya lo tiene', async () => {
    const { services, a, b } = await twoSiblings()
    const store = services.store
    const others = async () => (await store.list({ includeDeleted: true })).filter((e) => e.type !== 'child')
    const before = await others()
    expect(await saveHome(store, 'murcia')).toBe(2)
    const [a2, b2] = [(await store.get<'child'>(a.id))!, (await store.get<'child'>(b.id))!]
    expect(a2.data).toEqual({ ...a.data, vaccinePlan: 'murcia' })
    expect(b2.data).toEqual({ ...b.data, vaccinePlan: 'murcia' })
    expect(await others()).toEqual(before)
    expect(await saveHome(store, 'murcia')).toBe(0)
    expect((await store.get<'child'>(a.id))!.hlc).toBe(a2.hlc)
  })

  it('saveHome no pisa un cambio llegado entre la lista y la escritura (otro móvil)', async () => {
    const { services, a } = await twoSiblings()
    const store = services.store
    // Lo que llega por sincronización justo antes de que se abra la transacción.
    const racing = new Proxy(store, {
      get(t, k, r) {
        if (k !== 'batch') return Reflect.get(t, k, r)
        return async (...args: Parameters<typeof store.batch>) => {
          const cur = (await t.get<'child'>(a.id))!
          await t.update<'child'>(a.id, { data: { ...cur.data, name: 'Nombre del otro móvil' } })
          return t.batch(...args)
        }
      },
    })
    await saveHome(racing, 'galicia')
    const a2 = (await store.get<'child'>(a.id))!
    expect(a2.data.name).toBe('Nombre del otro móvil')
    expect(a2.data.vaccinePlan).toBe('galicia')
  })

  it('el territorio histórico (019): con el País Vasco se escribe en todos; fuera de él se quita', async () => {
    const { services, a, b } = await twoSiblings()
    const store = services.store
    expect(await saveHome(store, 'pais-vasco', 'bizkaia')).toBe(2)
    for (const id of [a.id, b.id]) expect(homeOf((await store.get<'child'>(id))!)).toEqual({ region: 'pais-vasco', territory: 'bizkaia' })
    expect(await saveHome(store, 'pais-vasco', 'bizkaia')).toBe(0)
    // Cambiar solo el territorio también es un cambio.
    expect(await saveHome(store, 'pais-vasco', 'alava')).toBe(2)
    expect(inheritedTerritory([(await store.get<'child'>(a.id))!])).toBe('alava')
    expect(await saveHome(store, 'navarra')).toBe(2)
    const a2 = (await store.get<'child'>(a.id))!
    expect('foralTerritory' in a2.data).toBe(false)
    expect(a2.data).toEqual({ ...a.data, vaccinePlan: 'navarra' })
  })
})
