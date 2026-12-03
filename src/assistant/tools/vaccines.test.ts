import { describe, expect, it } from 'vitest'
import { doseStates, dueSoon, planOf } from '../../domain/vaccines'
import { memoryStore } from '../../test/memoryStore'
import { callTool, TEST_BIRTH, testNotebook } from '../testNotebook'

type Dose = { id: string; name: string; dueDate: string; status: string; givenOn?: string | null; recordId?: string | null }

describe('vaccines (H13, H14)', () => {
  it('las puestas y las siguientes, con las fechas de doseStates (Andalucía) y su fuente', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'vaccines')
    const given = data.given as Dose[]
    expect(given.map((d) => d.id)).toEqual(['hexa-1', 'vnc-1', 'menb-1', 'rv-1', 'hexa-2', 'vnc-2', 'menb-2', 'rv-2'])
    expect(given[0]).toMatchObject({ givenOn: '2026-05-04', recordId: nb.ids.vaccine })

    const vaccines = await nb.store.list<'vaccine'>({ types: ['vaccine'] })
    const states = doseStates(planOf('andalucia'), TEST_BIRTH, '2026-10-03', vaccines)
    const expectedNext = states.filter((s) => s.status !== 'puesta' && !s.dose.seasonal && !s.dose.optional).slice(0, 5)
    expect((data.next as Dose[]).map((d) => [d.id, d.dueDate])).toEqual(expectedNext.map((s) => [s.dose.id, s.dueDate]))
    expect((data.dueSoon as Dose[]).map((d) => d.id)).toEqual(dueSoon(states, '2026-10-03').map((s) => s.dose.id))
    expect(data.calendar).toMatchObject({ title: planOf('andalucia').title, authority: 'Junta de Andalucía', url: planOf('andalucia').source.url })
    expect(data.campaign).toMatchObject({ season: '2026-27', vrs: { url: planOf('andalucia').campaign!.vrs!.source.url } })
    expect(data.outsideThisCalendar).toEqual([])
    expect(result.output?.origin).toEqual({ kind: 'notebook' })
  })

  it('sin vacunas apuntadas: «No hay nada apuntado», pero las siguientes siguen saliendo', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    const { data } = await callTool(nb, 'vaccines')
    expect(data).toMatchObject({ empty: true, note: 'No hay nada apuntado' })
    expect((data.next as Dose[]).length).toBeGreaterThan(0)
  })

  it('usa el calendario de su comunidad y lo dice; lo puesto de otro calendario sale aparte (018)', async () => {
    const nb = await testNotebook(await memoryStore())
    const moved = async (vaccinePlan: string) => ({ ...nb, child: await nb.store.update<'child'>(nb.child.id, { data: { ...nb.child.data, vaccinePlan } }) })
    await nb.store.create({ type: 'vaccine', childId: nb.child.id, date: '2026-07-03', data: { name: 'MenACWY', doseIds: ['menacwy-1'], files: [] } })

    const ceuta = (await callTool(await moved('ceuta'), 'vaccines')).data
    expect(ceuta.calendar).toMatchObject({ authority: 'Ministerio de Sanidad', warning: expect.stringContaining('Ceuta') })
    expect(ceuta.campaign).toMatchObject({ vrs: { verified: false }, flu: { url: expect.stringContaining('ceuta.es') } })
    // En el común no hay MenACWY a los 4 meses: sigue puesta, aparte.
    expect(ceuta.outsideThisCalendar).toMatchObject([{ name: 'Meningococo ACWY · 1.ª dosis', givenOn: '2026-07-03' }])

    const galicia = (await callTool(await moved('galicia'), 'vaccines')).data
    expect(galicia.calendar).toMatchObject({ authority: 'Xunta de Galicia', inForceSince: '2026-06-01' })
    expect(galicia.outsideThisCalendar).toEqual([])
  })
})
