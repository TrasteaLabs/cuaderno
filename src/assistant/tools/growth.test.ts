import { describe, expect, it } from 'vitest'
import { formatAge } from '../../domain/age'
import { addDays } from '../../domain/dates'
import { assess, formatPercentile } from '../../domain/growth'
import { MAX_RESULT_CHARS } from '../ask'
import { LAST_MEASUREMENTS } from './growth'
import { memoryStore } from '../../test/memoryStore'
import { callTool, TEST_BIRTH, testNotebook } from '../testNotebook'

type Measure = {
  id: string
  date: string
  age: string
  exact?: boolean
  weight?: { value: string; percentile: number; percentileLabel: string; change?: string }
  length?: { value: string; percentile: number }
  head?: { value: string; percentile: number }
}

const round1 = (n: number) => Math.round(n * 10) / 10

describe('growth (H13, H14)', () => {
  it('«peso al mes»: la medida de ese mes con el percentil de assess', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'growth', { indicator: 'weight', ageMonths: 1 })
    const m = (data.measurements as Measure[])[0]
    expect(m).toMatchObject({ id: nb.ids.measurements[1], date: '2026-04-03', exact: true, age: formatAge(TEST_BIRTH, '2026-04-03') })
    expect(m.weight!.value).toBe('4,2 kg')
    expect(m.weight!.percentile).toBe(round1(assess('weight', TEST_BIRTH, '2026-04-03', 4.2, 'f')!.percentile))
    expect(m.weight!.change).toBe('+1 kg desde el 3 mar')
    expect(m.length).toBeUndefined()
    expect(result.output?.status).toMatch(/medidas/)
  })

  it('sin medida ese día, la más cercana con su fecha, y lo dice', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'growth', { ageMonths: 3 })
    const m = (data.measurements as Measure[])[0]
    expect(m).toMatchObject({ date: '2026-05-05', exact: false })
    expect(data.note).toMatch(/más cercana/)
    expect(m.length!.percentile).toBe(round1(assess('length', TEST_BIRTH, '2026-05-05', 57.5, 'f')!.percentile))
    expect(m.head!.percentile).toBe(round1(assess('head', TEST_BIRTH, '2026-05-05', 38.6, 'f')!.percentile))
  })

  it('por fecha, también', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'growth', { date: '2026-07-03', indicator: 'length' })
    expect((data.measurements as Measure[])[0]).toMatchObject({ date: '2026-07-03', exact: true, length: { value: '62 cm' } })
  })

  it('sin fecha ni edad: todas, de la primera a la última', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'growth', {})
    expect((data.measurements as Measure[]).map((m) => m.id)).toEqual(nb.ids.measurements)
  })

  it('la diferencia desde el nacimiento y el rango de percentiles, calculados por la app (H14; H31 pregunta 2)', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'growth', {})
    const since = data.sinceFirst as Record<string, { from: { date: string; dateLabel: string; value: string }; to: { date: string; value: string }; atBirth: boolean; change: string; percentileRange: string }>
    expect(since.length).toMatchObject({ from: { date: '2026-03-03', dateLabel: '3 de marzo de 2026', value: '49 cm' }, to: { date: '2026-09-04', value: '66 cm' }, atBirth: true, change: '+17 cm' })
    expect(since.weight.change).toBe('+4,1 kg')
    const ps = [['2026-03-03', 3.2], ['2026-04-03', 4.2], ['2026-05-05', 5.1], ['2026-07-03', 6.4], ['2026-09-04', 7.3]] as const
    const weights = ps.map(([d, v]) => assess('weight', TEST_BIRTH, d, v, 'f')!.percentile)
    expect(since.weight.percentileRange).toBe(`entre ${formatPercentile(Math.min(...weights))} y ${formatPercentile(Math.max(...weights))}`)
  })

  it('aunque las medidas no quepan, la diferencia sale desde la primera de todas', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    for (let i = 0; i < 20; i++) {
      await nb.store.create({ type: 'measurement', childId: nb.child.id, date: addDays(TEST_BIRTH, i * 15), data: { weightKg: 3.2 + i * 0.3, lengthCm: 49 + i, headCm: 34 + i * 0.4 } })
    }
    const { data } = await callTool(nb, 'growth', { indicator: 'length', ageMonths: 2 })
    const since = data.sinceFirst as Record<string, { from: { date: string }; change: string }>
    expect(since.length).toMatchObject({ from: { date: TEST_BIRTH }, change: '+19 cm' })
    expect(since.weight).toBeUndefined()
  })

  it('cada medida lleva su fecha como en la app, además de la ISO', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'growth', { indicator: 'weight', ageMonths: 1 })
    expect((data.measurements as (Measure & { dateLabel: string })[])[0].dateLabel).toBe('3 de abril de 2026')
  })

  it('con el cuaderno vacío: «No hay nada apuntado», sin marca del cuaderno', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    expect((await callTool(nb, 'growth', { ageMonths: 1 })).result.output?.origin).toBeNull()
  })

  it('con el cuaderno vacío: «No hay nada apuntado»', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    expect((await callTool(nb, 'growth', { ageMonths: 1 })).data).toEqual({ empty: true, note: 'No hay nada apuntado' })
  })

  it('una fecha que no existe es un error de argumentos', async () => {
    const nb = await testNotebook(await memoryStore())
    expect((await callTool(nb, 'growth', { date: '2026-02-30' })).result.isError).toBe(true)
  })

  it(`con muchas medidas, sin día ni edad da las ${LAST_MEASUREMENTS} últimas y cabe en el tope`, async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    for (let i = 0; i < 20; i++) {
      await nb.store.create({ type: 'measurement', childId: nb.child.id, date: addDays(TEST_BIRTH, i * 15), data: { weightKg: 3.2 + i * 0.3, lengthCm: 49 + i, headCm: 34 + i * 0.4 } })
    }
    const { data, result } = await callTool(nb, 'growth', {})
    const ms = data.measurements as Measure[]
    expect(ms).toHaveLength(LAST_MEASUREMENTS)
    expect(ms.at(-1)!.date).toBe(addDays(TEST_BIRTH, 19 * 15))
    expect(data.note).toMatch(`${20 - LAST_MEASUREMENTS} más antiguas`)
    // Con margen: datos reales con más texto no deben rozar el tope (revisión de los arreglos tras H31).
    expect(result.content.length).toBeLessThan(MAX_RESULT_CHARS * 0.85)
  })
})
