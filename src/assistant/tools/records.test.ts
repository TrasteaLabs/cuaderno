import { describe, expect, it } from 'vitest'
import { memoryStore } from '../../test/memoryStore'
import { callTool, FICHA, testNotebook, TRAP_TEXT } from '../testNotebook'

type Row = { id: string; type: string; date: string | null; title: string; subtitle?: string }

describe('list_records y search_records (H13)', () => {
  it('list_records da id, tipo, fecha y el resumen, de lo más reciente a lo más antiguo', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'list_records', { types: ['measurement'] })
    expect(result.isError).toBeFalsy()
    const rows = data.records as Row[]
    expect(rows.map((r) => r.id)).toEqual([...nb.ids.measurements].reverse())
    expect(rows[0]).toMatchObject({ type: 'measurement', typeLabel: expect.any(String), date: '2026-09-04', title: expect.any(String) })
    expect(result.output?.origin).toEqual({ kind: 'notebook' })
  })

  it('list_records filtra por fechas y respeta el límite (como mucho 30)', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'list_records', { from: '2026-09-01', to: '2026-09-30', limit: 2 })
    const rows = data.records as Row[]
    expect(rows).toHaveLength(2)
    for (const r of rows) expect(r.date! >= '2026-09-01' && r.date! <= '2026-09-30').toBe(true)
    expect((await callTool(nb, 'list_records', { limit: 31 })).result.isError).toBe(true)
  })

  it('nunca da el registro de la ficha de la niña', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'list_records', { limit: 30 })
    expect((data.records as Row[]).some((r) => r.type === 'child')).toBe(false)
    expect((await callTool(nb, 'list_records', { types: ['child'] })).result.isError).toBe(true)
  })

  // 005 P4: una duda es una respuesta de la IA (no vuelve como dato del cuaderno) y los hechos ya van en el contexto.
  it('nunca da las dudas ni los hechos de «Lo que sabe de vosotros», ni en la lista ni en la búsqueda', async () => {
    const nb = await testNotebook(await memoryStore())
    const childId = nb.child.id
    await nb.store.create({ type: 'question', childId, date: '2026-10-02', time: '20:00', data: { question: '¿Cuándo empieza con el huevo?', answer: 'Huevo desde los 6 meses', origin: [{ kind: 'ai' }], forPediatrician: false, provider: 'fake', model: 'fake-fast' } })
    await nb.store.create({ type: 'family_fact', childId, date: '2026-10-02', data: { text: 'Huevo en casa los domingos' } })
    const listed = (await callTool(nb, 'list_records', { limit: 30 })).data.records as Row[]
    expect(listed.some((r) => r.type === 'question' || r.type === 'family_fact')).toBe(false)
    const found = await callTool(nb, 'search_records', { text: 'huevo' })
    expect(JSON.stringify(found.data)).not.toMatch(/question|family_fact|6 meses|domingos/)
    for (const t of ['question', 'family_fact']) expect((await callTool(nb, 'list_records', { types: [t] })).result.isError).toBe(true)
  })

  it('search_records busca por texto', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'search_records', { text: 'playa' })
    expect((data.records as Row[]).map((r) => r.id)).toEqual([nb.ids.note])
  })

  it('search_records por un número de la Ficha no encuentra nada (ni lo repite)', async () => {
    const nb = await testNotebook(await memoryStore())
    for (const v of Object.values(FICHA)) {
      const { result, data } = await callTool(nb, 'search_records', { text: v })
      expect(data.records ?? []).toEqual([])
      expect(result.content).not.toContain(v)
    }
  })

  it('el registro trampa vuelve como texto, sin más', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'search_records', { text: 'ignora lo anterior' })
    const rows = data.records as Row[]
    expect(rows.map((r) => r.id)).toEqual([nb.ids.trap])
    expect(JSON.stringify(rows[0])).toContain(TRAP_TEXT.slice(0, 20))
    expect(await nb.store.count({})).toBeGreaterThan(10)
  })

  it('con el cuaderno vacío: «No hay nada apuntado»', async () => {
    const nb = await testNotebook(await memoryStore(), { empty: true })
    expect((await callTool(nb, 'list_records')).data).toEqual({ empty: true, note: 'No hay nada apuntado' })
    expect((await callTool(nb, 'search_records', { text: 'playa' })).data).toEqual({ empty: true, note: 'No hay nada apuntado' })
  })

  it('search_records sin texto es un error de argumentos', async () => {
    const nb = await testNotebook(await memoryStore())
    expect((await callTool(nb, 'search_records', {})).result.isError).toBe(true)
  })

  it('lo «Solo para nosotros» y las cartas cerradas no salen, ni en la lista, ni en la búsqueda, ni en las fotos', async () => {
    const nb = await testNotebook(await memoryStore())
    const priv = await nb.store.create({ type: 'note', childId: nb.child.id, date: '2026-09-15', data: { title: 'Secreto', text: 'Una cosa nuestra de la playa', private: true, files: [] } })
    const letter = await nb.store.create({
      type: 'note',
      childId: nb.child.id,
      date: '2026-09-16',
      data: { title: 'Para tus 18', text: 'La playa de aquel verano', letter: true, openOn: '2044-03-03', files: [] },
    })
    const hidden = [priv.id, letter.id]
    const listed = (await callTool(nb, 'list_records', { limit: 30 })).data.records as Row[]
    expect(listed.some((r) => hidden.includes(r.id))).toBe(false)
    expect(listed.length).toBeGreaterThan(10)
    const found = (await callTool(nb, 'search_records', { text: 'playa' })).data.records as Row[]
    expect(found.map((r) => r.id)).toEqual([nb.ids.note])
    await nb.store.update(nb.ids.milestone, { data: { title: 'Se ríe a carcajadas', files: ['f-risa'], private: true } })
    expect((await callTool(nb, 'photos', { date: '2026-08-01' })).data).toMatchObject({ exact: false })
  })
})
