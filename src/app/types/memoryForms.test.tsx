// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, today } from '../../domain/dates'
import { renderScreen, testServices } from '../../test/render'
import { EditorScreen } from '../editor/EditorScreen'
import { EntryScreen } from '../screens/EntryScreen'

vi.mock('../../ui/CropSheet', () => ({
  CropSheet: ({ onDone }: { onDone: (f: { id: string }) => void }) => (
    <button type="button" onClick={() => onDone({ id: 'recortada' })}>
      Recorte listo
    </button>
  ),
}))
vi.mock('../../native/location', () => ({ META_GEO: 'geo', currentGeo: async () => ({ lat: 40.1, lon: -3.7 }) }))
vi.mock('../../native/place', () => ({ placeName: async () => 'El parque' }))

const WAIT = { timeout: 5000 }
type Ctx = Awaited<ReturnType<typeof testServices>>
const photo = (ctx: Ctx, id: string) => ctx.services.store.addFile({ id, mime: 'image/jpeg', name: id, ext: 'jpg', size: 10, width: 30, height: 20, hasThumb: true, takenAt: null })
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
const settle = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)))

/** Lo que se escribe en los formularios de los recuerdos llega entero al registro. */
describe('Los formularios de los recuerdos', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-20T12:00:00'))
  })

  it('«Apuntarlo como momento» sigue con lo escrito: título, texto, fecha, fotos, con quién y dónde', async () => {
    const ctx = await testServices({ ageDays: 220 })
    const { store } = ctx.services
    await photo(ctx, 'f1')
    const { putDraft } = await import('../editor/handoff')
    const day = addDays(today(), -10)
    const key = putDraft({ type: 'milestone', date: day, time: '18:00', data: { title: '', text: '', files: ['f1'], people: ['Tía Marta'], place: 'El pueblo', captions: { f1: 'En brazos' }, suggestionId: 'una-idea' } } as never)
    renderScreen(<EditorScreen />, ctx, { params: { type: 'milestone', propuesta: key } })
    fireEvent.change(await screen.findByLabelText('Cómo fue'), { target: { value: 'Se quedó dormida' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apuntarlo como momento' }))
    expect(await screen.findByText('Nuevo momento')).toBeInTheDocument()
    expect(screen.getByLabelText('¿Qué ha pasado?')).toHaveValue('Se quedó dormida')
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Conoce a los abuelos' } })
    save()
    await waitFor(async () => expect(await store.list({ types: ['note'] })).toHaveLength(1), WAIT)
    const [note] = await store.list<'note'>({ types: ['note'] })
    expect(note).toMatchObject({ date: day, time: '18:00', data: { title: 'Conoce a los abuelos', text: 'Se quedó dormida', files: ['f1'], people: ['Tía Marta'], place: 'El pueblo', captions: { f1: 'En brazos' } } })
    expect(note.data).not.toHaveProperty('suggestionId')
    expect(await store.list({ types: ['milestone'] })).toHaveLength(0)
  })

  it.each(['note', 'milestone'] as const)('%s: al recortar una foto su pie va con ella, y al quitarla se va', async (type) => {
    const ctx = await testServices({ ageDays: 220 })
    const { store } = ctx.services
    for (const id of ['a', 'b', 'recortada']) await photo(ctx, id)
    const e = await store.create({ type, childId: ctx.child.id, date: today(), data: { title: 'En la playa', files: ['a', 'b'], captions: { a: 'La orilla', b: 'El cubo' } } } as never)
    renderScreen(<EditorScreen />, ctx, { params: { id: e.id } })
    expect(await screen.findByText('2 con pie')).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Recortar la foto 1' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Recorte listo' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Quitar la foto 2' }))
    expect(await screen.findByText('1 con pie')).toBeInTheDocument()
    save()
    await waitFor(async () => expect((await store.get(e.id))!.data).toMatchObject({ files: ['recortada'] }), WAIT)
    expect(((await store.get(e.id))!.data as { captions?: unknown }).captions).toEqual({ recortada: 'La orilla' })
  })

  it('un pie que se quedó de una foto ya quitada no se cuenta', async () => {
    const ctx = await testServices({ ageDays: 220 })
    await photo(ctx, 'a')
    const e = await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: today(), data: { title: 'En la playa', files: ['a'], captions: { quitada: 'El cubo' } } })
    renderScreen(<EditorScreen />, ctx, { params: { id: e.id } })
    expect(await screen.findByText('Pie de cada foto')).toBeInTheDocument()
    expect(screen.queryByText('1 con pie')).toBeNull()
  })

  it('«Quitarla» deja el recuerdo sin ubicación; sin tocar nada, se guarda sola (D35)', async () => {
    const ctx = await testServices({ ageDays: 220 })
    const { store } = ctx.services
    const first = renderScreen(<EditorScreen />, ctx, { params: { type: 'note' } })
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'Quitada' } })
    fireEvent.click(screen.getByRole('button', { name: /^Dónde/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Usar dónde estoy ahora' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Quitarla' }))
    save()
    await waitFor(async () => expect(await store.list({ types: ['note'] })).toHaveLength(1), WAIT)
    await settle(300)
    expect((await store.list<'note'>({ types: ['note'] }))[0].data.geo ?? null).toBeNull()
    first.unmount()

    renderScreen(<EditorScreen />, ctx, { params: { type: 'note' } })
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'Sin tocar' } })
    save()
    await waitFor(async () => expect((await store.list<'note'>({ types: ['note'] })).find((n) => n.data.title === 'Sin tocar')?.data.geo).toEqual({ lat: 40.1, lon: -3.7 }), WAIT)
  })

  it('elegir un sitio de otras veces no cuenta como quitar la ubicación', async () => {
    const ctx = await testServices({ ageDays: 220 })
    const { store } = ctx.services
    await store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -5), data: { title: 'Antes', place: 'Casa de los abuelos', files: [] } })
    renderScreen(<EditorScreen />, ctx, { params: { type: 'note' } })
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'Hoy' } })
    fireEvent.click(screen.getByRole('button', { name: /^Dónde/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Casa de los abuelos' }))
    save()
    await waitFor(async () => expect((await store.list<'note'>({ types: ['note'] })).find((n) => n.data.title === 'Hoy')?.data).toMatchObject({ place: 'Casa de los abuelos', geo: { lat: 40.1, lon: -3.7 } }), WAIT)
  })

  describe('una carta abierta antes de su fecha', () => {
    const openOn = '2032-01-20'
    const letter = async (ctx: Ctx, data: object = {}) =>
      ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: today(), data: { title: 'Para ti', text: 'Hola, pequeña', letter: true, files: [], openOn, openedEarly: '2027-01-19T10:00:00Z', ...data } })

    it('puesta en «Cuando quiera», se sigue leyendo', async () => {
      const ctx = await testServices({ ageDays: 220 })
      const e = await letter(ctx)
      const form = renderScreen(<EditorScreen />, ctx, { params: { id: e.id } })
      fireEvent.click(await screen.findByRole('radio', { name: 'Cuando quiera' }))
      save()
      await waitFor(async () => expect((await ctx.services.store.get<'note'>(e.id))!.data).toMatchObject({ openOn: null, openedEarly: null }), WAIT)
      form.unmount()
      renderScreen(<EntryScreen />, ctx, { params: { id: e.id } })
      expect(await screen.findByText('Hola, pequeña')).toBeInTheDocument()
    })

    it('la que ya se quedó sin fecha también se lee', async () => {
      const ctx = await testServices({ ageDays: 220 })
      const e = await letter(ctx, { openOn: null })
      renderScreen(<EntryScreen />, ctx, { params: { id: e.id } })
      expect(await screen.findByText('Hola, pequeña')).toBeInTheDocument()
      expect(screen.queryByText('Cerrada hasta')).toBeNull()
    })

    it('con otra fecha vuelve a cerrarse; si solo se cambia el texto, sigue abierta', async () => {
      const ctx = await testServices({ ageDays: 220 })
      const { store } = ctx.services
      const e = await letter(ctx)
      const first = renderScreen(<EditorScreen />, ctx, { params: { id: e.id } })
      fireEvent.change(await screen.findByLabelText('La carta'), { target: { value: 'Hola otra vez' } })
      save()
      await waitFor(async () => expect((await store.get<'note'>(e.id))!.data.text).toBe('Hola otra vez'), WAIT)
      expect((await store.get<'note'>(e.id))!.data.openedEarly).toBe('2027-01-19T10:00:00Z')
      first.unmount()
      renderScreen(<EditorScreen />, ctx, { params: { id: e.id } })
      fireEvent.click(await screen.findByRole('radio', { name: 'A sus 18 años' }))
      save()
      await waitFor(async () => expect((await store.get<'note'>(e.id))!.data.openedEarly).toBeNull(), WAIT)
    })
  })

  describe.each([
    ['monthly', 'month', 'Cómo está este mes (opcional)', 'Mes', 'Ese mes ya tiene su foto.'],
    ['daily', 'day', 'Cómo está hoy (opcional)', 'Día', 'Ese día ya tiene su foto.'],
  ] as const)('una sola por hueco: %s', (type, slot, label, word, message) => {
    const make = (ctx: Ctx, n: number, data: object) => ctx.services.store.create({ type, childId: ctx.child.id, date: '2026-11-02', data: { [slot]: n, files: ['a'], ...data } } as never)

    it('apuntar solo el texto de uno que ya tiene foto se une a ella', async () => {
      const ctx = await testServices({ ageDays: 220 })
      const { store } = ctx.services
      await photo(ctx, 'a')
      const e = await make(ctx, 3, { text: 'Se ríe', favorite: true })
      renderScreen(<EditorScreen />, ctx, { params: { type, [slot]: '3' } })
      fireEvent.change(await screen.findByLabelText(label), { target: { value: 'Y da palmas' } })
      save()
      await waitFor(async () => expect((await store.get(e.id))!.data).toMatchObject({ text: 'Se ríe\n\nY da palmas', files: ['a'], favorite: true }), WAIT)
      expect(await store.list({ types: [type] })).toHaveLength(1)
      expect((await store.get(e.id))!.date).toBe('2026-11-02')
      // Es de noviembre: no se lleva la ubicación de hoy (D35).
      await settle(300)
      expect((await store.get<typeof type>(e.id))!.data.geo).toBeUndefined()
    })

    it('con otra foto, se añade y es la portada', async () => {
      const ctx = await testServices({ ageDays: 220 })
      const { store } = ctx.services
      for (const id of ['a', 'b']) await photo(ctx, id)
      const e = await make(ctx, 3, {})
      renderScreen(<EditorScreen />, ctx, { params: { type, [slot]: '3', file: 'b' } })
      await screen.findByLabelText(label)
      save()
      save()
      await waitFor(async () => expect((await store.get(e.id))!.data).toMatchObject({ files: ['a', 'b'], coverFileId: 'b' }), WAIT)
      expect(await store.list({ types: [type] })).toHaveLength(1)
    })

    it('uno sin nada pide la foto, y dos toques seguidos no guardan dos', async () => {
      const ctx = await testServices({ ageDays: 220 })
      const { store } = ctx.services
      const first = renderScreen(<EditorScreen />, ctx, { params: { type, [slot]: '3' } })
      await screen.findByLabelText(label)
      save()
      expect(await screen.findByText(type === 'monthly' ? 'Falta la foto del mes' : 'Falta la foto del día')).toBeInTheDocument()
      first.unmount()
      await photo(ctx, 'b')
      renderScreen(<EditorScreen />, ctx, { params: { type, [slot]: '3', file: 'b' } })
      await screen.findByLabelText(label)
      save()
      save()
      await waitFor(async () => expect(await store.list({ types: [type] })).toHaveLength(1), WAIT)
      await settle(300)
      expect(await store.list({ types: [type] })).toHaveLength(1)
    })

    it('al editar no se pasa a uno ocupado, y sin cambiarlo se guarda', async () => {
      const ctx = await testServices({ ageDays: 220 })
      const { store } = ctx.services
      await photo(ctx, 'a')
      const three = await make(ctx, 3, {})
      const e = await make(ctx, 4, {})
      renderScreen(<EditorScreen />, ctx, { params: { id: e.id } })
      fireEvent.click(await screen.findByRole('button', { name: `${word} anterior` }))
      save()
      expect(await screen.findByText(message)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: `${word} siguiente` }))
      fireEvent.change(screen.getByLabelText(label), { target: { value: 'Otra cosa' } })
      save()
      await waitFor(async () => expect((await store.get(e.id))!.data).toMatchObject({ [slot]: 4, text: 'Otra cosa' }), WAIT)
      // Si aquel se quedó sin foto (quitada en Almacenamiento), el hueco está libre.
      await store.update(three.id, { data: { [slot]: 3, files: [] } } as never)
      cleanup()
      renderScreen(<EditorScreen />, ctx, { params: { id: e.id } })
      fireEvent.click(await screen.findByRole('button', { name: `${word} anterior` }))
      save()
      await waitFor(async () => expect((await store.get(e.id))!.data).toMatchObject({ [slot]: 3 }), WAIT)
    })
  })

  it('con dos del mismo mes de antes, la foto nueva va a la que enseña el mes', async () => {
    const ctx = await testServices({ ageDays: 220 })
    const { store } = ctx.services
    for (const id of ['a', 'b', 'c']) await photo(ctx, id)
    const mk = (date: string, files: string[]) => store.create({ type: 'monthly', childId: ctx.child.id, date, data: { month: 3, files } })
    await mk('2026-11-01', [])
    const shown = await mk('2026-11-02', ['a'])
    await mk('2026-11-05', ['b'])
    renderScreen(<EditorScreen />, ctx, { params: { type: 'monthly', month: '3', file: 'c' } })
    await screen.findByLabelText('Cómo está este mes (opcional)')
    save()
    await waitFor(async () => expect((await store.get(shown.id))!.data).toMatchObject({ files: ['a', 'c'], coverFileId: 'c' }), WAIT)
    const { monthCover } = await import('../../domain/memories')
    expect(monthCover(3, (await store.list({ types: ['monthly'], order: 'asc' })) as never)?.fileId).toBe('c')
  })

  it('la foto del día no pasa de hoy', async () => {
    const ctx = await testServices({ ageDays: 3 })
    renderScreen(<EditorScreen />, ctx, { params: { type: 'daily', day: '3' } })
    const next = await screen.findByRole('button', { name: 'Día siguiente' })
    fireEvent.click(next)
    expect(screen.getByRole('button', { name: /^Día 4\./ })).toBeInTheDocument()
    expect(next).toBeDisabled()
  })
})
