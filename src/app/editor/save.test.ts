import { describe, expect, it } from 'vitest'
import type { AnyEntry, Entry } from '../../domain/types'
import { memoryFileStore } from '../../store/files'
import { testServices } from '../../test/render'
import { dropFile, swapFile } from '../storage/storage'
import { moduleOf } from '../types/registry'
import { saveDraft } from './save'

async function setup() {
  const { services, child } = await testServices()
  const { store } = services
  const files = memoryFileStore()
  const add = (id: string) => store.addFile({ id, mime: 'video/mp4', name: `${id}.mp4`, ext: 'mp4', size: 3, width: null, height: null, hasThumb: true, takenAt: null })
  const [a, b] = [await add('a'), await add('b')]
  await add('nueva')
  const draftOf = (e: AnyEntry, kids: AnyEntry[] = []) => moduleOf(e.type).editor!.draftFromEntry(e as never, kids)
  return { store, child, files, add, a, b, draftOf }
}

describe('guardar un formulario mientras el otro móvil cambia los archivos del registro', () => {
  it('un vídeo aligerado en el otro móvil se queda, y también lo añadido y quitado aquí', async () => {
    const { store, child, files, add, a, draftOf } = await setup()
    const e = await store.create({ type: 'note', childId: child.id, date: '2026-11-10', data: { title: 'En el parque', text: '', files: ['a', 'b'], coverFileId: 'a', captions: { a: 'Con los patos', b: 'El columpio' } } as never })
    const draft = draftOf(e)
    await add('ligero')
    await swapFile(store, files, a, 'ligero')
    Object.assign(draft.data, { text: 'Una tarde larga', files: ['a', 'nueva'] })
    await saveDraft(store, child, draft, e, [])
    const saved = (await store.get<'note'>(e.id))!.data as unknown as Record<string, unknown>
    expect(saved).toMatchObject({ text: 'Una tarde larga', files: ['ligero', 'nueva'], coverFileId: 'ligero' })
    expect(saved.captions).toEqual({ ligero: 'Con los patos' })
  })

  it('un vídeo quitado aquí mientras el otro móvil lo aligeraba no reaparece', async () => {
    const { store, child, files, add, a, draftOf } = await setup()
    const e = await store.create({ type: 'note', childId: child.id, date: '2026-11-10', data: { title: 'En el parque', text: '', files: ['a', 'b'], captions: { a: 'Con los patos' } } as never })
    const draft = draftOf(e)
    await add('ligero')
    await swapFile(store, files, a, 'ligero')
    Object.assign(draft.data, { files: ['b'], captions: {} })
    await saveDraft(store, child, draft, e, [])
    const saved = (await store.get<'note'>(e.id))!.data as unknown as Record<string, unknown>
    expect(saved.files).toEqual(['b'])
    expect(saved.captions ?? {}).toEqual({})
  })

  it('una foto quitada en el otro móvil no vuelve, y la portada elegida aquí manda', async () => {
    const { store, child, files, add, a, draftOf } = await setup()
    await add('c')
    const e = await store.create({ type: 'note', childId: child.id, date: '2026-11-10', data: { title: 'En el parque', text: '', files: ['a', 'b', 'c'], coverFileId: 'a' } as never })
    const draft = draftOf(e)
    await dropFile(store, files, a)
    Object.assign(draft.data, { files: ['c', 'b', 'a'], coverFileId: 'c' })
    await saveDraft(store, child, draft, e, [])
    expect((await store.get<'note'>(e.id))!.data).toMatchObject({ files: ['b', 'c'], coverFileId: 'c' })
  })

  it('sin cambios del otro móvil, la lista es la del formulario, con su orden', async () => {
    const { store, child, draftOf } = await setup()
    const e = await store.create({ type: 'note', childId: child.id, date: '2026-11-10', data: { title: 'En el parque', text: '', files: ['a', 'b'] } })
    const draft = draftOf(e)
    // El otro móvil solo cambia el texto.
    await store.update<'note'>(e.id, { data: { title: 'Otro título', text: '', files: ['a', 'b'] } })
    Object.assign(draft.data, { files: ['b', 'nueva', 'a'] })
    await saveDraft(store, child, draft, e, [])
    expect((await store.get<'note'>(e.id))!.data).toMatchObject({ title: 'En el parque', files: ['b', 'nueva', 'a'] })
  })

  it('la cartilla de una vacuna apuntada con la visita conserva la foto de ahora', async () => {
    const { store, child, files, add, a, draftOf } = await setup()
    const visit = await store.create({ type: 'health', childId: child.id, date: '2026-11-10', data: { kind: 'revision', title: '', text: '', files: [] } })
    const vaccine = await store.create({ type: 'vaccine', childId: child.id, parentId: visit.id, date: '2026-11-10', data: { name: 'Hexavalente', doseIds: [], files: ['a'] } })
    const kids: Entry[] = [vaccine]
    const draft = draftOf(visit, kids as AnyEntry[])
    await add('recortada')
    await swapFile(store, files, a, 'recortada')
    await saveDraft(store, child, draft, visit, kids)
    expect((await store.get<'vaccine'>(vaccine.id))!.data.files).toEqual(['recortada'])
  })
})
