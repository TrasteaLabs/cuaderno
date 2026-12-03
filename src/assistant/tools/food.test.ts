import { describe, expect, it } from 'vitest'
import { FOOD_STATUS_LABEL } from '../../domain/food'
import { memoryStore } from '../../test/memoryStore'
import { callTool, testNotebook } from '../testNotebook'

type Food = { name: string; status: string; statusLabel: string; history: string; times: number; first: string; last: string }

describe('foods (H13, H14)', () => {
  it('lo probado y cómo lo toleró, con foodHistories', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'foods')
    const foods = data.foods as Food[]
    const banana = foods.find((f) => f.name === 'Plátano')!
    expect(banana).toMatchObject({ status: 'reaccion', statusLabel: FOOD_STATUS_LABEL.reaccion, times: 2, first: '2026-09-10', last: '2026-09-20' })
    expect(banana.history).toMatch(/notasteis algo/)
    expect(foods.find((f) => f.name === 'Calabacín')).toMatchObject({ status: 'tolerado', times: 2 })
    expect(result.output?.origin).toEqual({ kind: 'notebook' })
  })

  it('el total y cuántos hay de cada estado, contados por la app como en Alimentación › Probados (H14; H31 pregunta 7)', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'foods')
    expect(data.total).toBe(2)
    expect(data.byStatus).toEqual({ [FOOD_STATUS_LABEL.tolerado]: 1, [FOOD_STATUS_LABEL.reaccion]: 1 })
    expect(String(data.note)).toMatch(/total/)
  })

  it('con un estado, el total es el de ese estado', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'foods', { status: 'tolerado' })
    expect(data.total).toBe(1)
  })

  it('sin nada probado, sin marca del cuaderno (no hay datos en que apoyarse)', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    const { result } = await callTool(nb, 'foods')
    expect(result.output?.origin).toBeNull()
  })

  it('filtra por estado', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'foods', { status: 'tolerado' })
    expect((data.foods as Food[]).map((f) => f.name)).toEqual(['Calabacín'])
    expect((await callTool(nb, 'foods', { status: 'regular' })).result.isError).toBe(true)
  })

  it('suggest_food con 7 meses y el plátano mal tolerado: no propone plátano y trae la fuente (H18)', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'suggest_food')
    const ideas = data.ideas as { name: string; reason: string; availability: string }[]
    expect(ideas.length).toBeGreaterThan(0)
    expect(ideas.length).toBeLessThanOrEqual(5)
    const names = ideas.map((i) => i.name.toLowerCase())
    expect(names).not.toContain('plátano')
    expect(names).not.toContain('calabacín')
    expect(JSON.stringify(ideas)).not.toMatch(/pl[aá]tano/i)
    expect(data.notOffered).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Plátano' })]))
    expect(data.source).toMatchObject({ title: expect.any(String), url: expect.stringMatching(/^https:\/\//) })
    expect(result.output!.origin!.kind).toBe('guide')
  })

  it('suggest_food antes de los 6 meses: dice que aún no y no propone ninguno (H18)', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'suggest_food', {}, new Date('2026-07-10T10:00:00'))
    expect(data.tooEarly).toBe(true)
    expect(data.ideas).toEqual([])
    expect(String(data.note)).toMatch(/aún no/i)
    expect(data.startsAt).toBe('2026-09-03')
    expect(result.output!.origin!.kind).toBe('guide')
  })

  it('suggest_food antes de nacer: sin edades ni sugerencias (H21)', async () => {
    const nb = await testNotebook(await memoryStore(), { born: false })
    const { data } = await callTool(nb, 'suggest_food')
    expect(data.notBorn).toBe(true)
    expect(data.ideas).toEqual([])
    expect(JSON.stringify(data)).not.toMatch(/meses/)
  })

  it('con el cuaderno vacío: «No hay nada apuntado»', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    expect((await callTool(nb, 'foods')).data).toEqual({ empty: true, note: 'No hay nada apuntado' })
  })
})
