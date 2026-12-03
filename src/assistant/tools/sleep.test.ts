import { describe, expect, it } from 'vitest'
import { sleepDayDetail } from '../../domain/sleepDay'
import { statsRange } from '../../domain/sleepTrends'
import { memoryStore } from '../../test/memoryStore'
import { callTool, TEST_BIRTH, TEST_NOW, testNotebook } from '../testNotebook'

describe('sleep_day y sleep_period (H13, H14)', () => {
  it('sleep_day da las cifras de sleepDayDetail, ya escritas', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'sleep_day', { date: '2026-10-01' })
    const sessions = await nb.store.list<'sleep'>({ types: ['sleep'] })
    const d = sleepDayDetail(sessions, '2026-10-01', 212, TEST_NOW)
    expect(data).toMatchObject({
      date: '2026-10-01',
      wokeAt: '07:00',
      bedAt: '20:15',
      naps: [
        { from: '09:30', to: '10:30', duration: '1 h' },
        { from: '13:00', to: '14:30', duration: '1 h 30 min' },
      ],
      // La noche, de 20:15 a 06:45 menos los 20 min de la toma (D100).
      totals: { sleep: '12 h 40 min', naps: '2 h 30 min', napCount: 2, night: '10 h 10 min', nightWakes: 1, nightFeeds: 1 },
    })
    expect(d.totals.sleepMinutes).toBe(760)
    expect(result.output?.status).toMatch(/sueño/)
  })

  it('sleep_day de un día sin nada: «No hay nada apuntado»', async () => {
    const nb = await testNotebook(await memoryStore())
    expect((await callTool(nb, 'sleep_day', { date: '2026-08-01' })).data).toEqual({ empty: true, note: 'No hay nada apuntado' })
    expect((await callTool(nb, 'sleep_day', {})).result.isError).toBe(true)
  })

  it('sleep_period da cada día de statsRange y las medias', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'sleep_period', { from: '2026-09-30', to: '2026-10-02' })
    const sessions = await nb.store.list<'sleep'>({ types: ['sleep'] })
    const days = statsRange(sessions, '2026-09-30', '2026-10-02', TEST_BIRTH, TEST_NOW)
    const out = data.days as { date: string; total: string | null; naps: number | null }[]
    // Solo los días con algo apuntado (el 30/9 tiene su noche; el 2/10, a qué hora se despertó).
    expect(out.map((d) => d.date)).toEqual(['2026-09-30', '2026-10-01', '2026-10-02'])
    expect(days.map((d) => d.date)).toEqual(['2026-09-30', '2026-10-01', '2026-10-02'])
    expect(out.find((d) => d.date === '2026-10-01')).toMatchObject({ total: '12 h 40 min', napCount: 2 })
    expect(data.average).toMatchObject({ total: '12 h 40 min', daysWithData: 1 })
  })

  it('sleep_period no acepta más de 62 días ni un «desde» posterior al «hasta»', async () => {
    const nb = await testNotebook(await memoryStore())
    expect((await callTool(nb, 'sleep_period', { from: '2026-05-01', to: '2026-09-30' })).result.isError).toBe(true)
    expect((await callTool(nb, 'sleep_period', { from: '2026-10-02', to: '2026-10-01' })).result.isError).toBe(true)
  })

  it('con el cuaderno vacío: «No hay nada apuntado»', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    expect((await callTool(nb, 'sleep_period', { from: '2026-09-01', to: '2026-09-30' })).data).toEqual({ empty: true, note: 'No hay nada apuntado' })
  })
})
