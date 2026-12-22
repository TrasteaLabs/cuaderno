// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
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

  it('la foto del día no pasa de hoy', async () => {
    const ctx = await testServices({ ageDays: 3 })
    renderScreen(<EditorScreen />, ctx, { params: { type: 'daily', day: '3' } })
    const next = await screen.findByRole('button', { name: 'Día siguiente' })
    fireEvent.click(next)
    expect(screen.getByRole('button', { name: /^Día 4\./ })).toBeInTheDocument()
    expect(next).toBeDisabled()
  })
})
