import { describe, expect, it } from 'vitest'
import { memoryStore } from '../../test/memoryStore'
import { callTool, testNotebook } from '../testNotebook'

type Photo = { recordId: string; title: string }
const fileIds = (r: { output?: { cards?: { kind: string }[] } }) => (r.output?.cards ?? []).map((c) => (c as unknown as { fileId: string }).fileId)

describe('photos (H13, H15)', () => {
  it('«cuando tenía 4 días»: el recuerdo de ese día, exacto, con su tarjeta', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'photos', { ageDays: 4 })
    expect(data).toMatchObject({ day: '2026-03-07', exact: true, age: '4 días' })
    expect((data.photos as Photo[]).map((p) => p.recordId)).toEqual([nb.ids.daily5])
    expect(result.output?.cards).toEqual([{ kind: 'photo', recordId: nb.ids.daily5, fileId: 'f-dia-5', day: '2026-03-07', exact: true }])
    expect(result.output?.status).toMatch(/fotos/)
  })

  it('por fecha: vale el día de la foto (takenAt) antes que el del recuerdo', async () => {
    const nb = await testNotebook(await memoryStore())
    const on14 = await callTool(nb, 'photos', { date: '2026-06-14' })
    expect(on14.data).toMatchObject({ day: '2026-06-14', exact: true })
    expect(fileIds(on14.result)).toEqual(['f-playa'])
    // El recuerdo es del 15, pero la foto es del 14: el 15 no tiene fotos y la más cercana es la del 14.
    expect((await callTool(nb, 'photos', { date: '2026-06-15' })).data).toMatchObject({ day: '2026-06-14', exact: false })
  })

  it('sin takenAt vale el día del recuerdo', async () => {
    const nb = await testNotebook(await memoryStore())
    const d2 = await callTool(nb, 'photos', { ageDays: 1 })
    expect(d2.data).toMatchObject({ day: '2026-03-04', exact: true, photos: [{ recordId: nb.ids.daily2 }] })
    expect(fileIds(d2.result)).toEqual(['f-dia-2'])
    const risa = await callTool(nb, 'photos', { date: '2026-08-01' })
    expect(risa.data).toMatchObject({ day: '2026-08-01', exact: true, photos: [{ recordId: nb.ids.milestone }] })
    expect(fileIds(risa.result)).toEqual(['f-risa'])
  })

  it('sin fotos ese día: las más cercanas, diciendo de qué día son', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'photos', { ageMonths: 5 })
    expect(data).toMatchObject({ day: '2026-08-01', exact: false })
    expect(data.note).toMatch(/más cercan/)
    expect(result.output?.cards?.[0]).toMatchObject({ kind: 'photo', day: '2026-08-01', exact: false })
  })

  it('de los ficheros, al modelo solo le llega la fecha: ni ids, ni nombres, ni rutas, ni bytes', async () => {
    const nb = await testNotebook(await memoryStore())
    const { result } = await callTool(nb, 'photos', { ageDays: 4 })
    expect(result.content).not.toMatch(/base64|data:|blob:|https?:|f-dia-5|\.jpe?g|image\/|mime|size|width/)
    expect(result.content.length).toBeLessThan(600)
  })

  it('sin fecha ni edad es un error; con el cuaderno vacío, «No hay nada apuntado»', async () => {
    const nb = await testNotebook(await memoryStore())
    expect((await callTool(nb, 'photos', {})).result.isError).toBe(true)
    const empty = await testNotebook(await memoryStore(), { empty: true })
    expect((await callTool(empty, 'photos', { ageDays: 4 })).data).toEqual({ empty: true, note: 'No hay nada apuntado' })
  })
})
