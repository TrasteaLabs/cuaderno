// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { EditorScreen } from '../editor/EditorScreen'
import { ContactsScreen } from './ContactsScreen'
import { FichaScreen } from '../health/FichaScreen'
import { EntryScreen } from '../screens/EntryScreen'
import { AidScreen } from './Aids'

type Ctx = Awaited<ReturnType<typeof testServices>>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-09-20T10:00:00'))
})

const idle = () => act(() => new Promise<void>((r) => setTimeout(r, 50)))
const contacts = (ctx: Ctx) => ctx.services.store.list<'contact'>({ types: ['contact'] })
const school = (ctx: Ctx) => ctx.services.store.create({ type: 'contact', childId: ctx.child.id, data: { name: 'EI Los Olivos', role: 'Escuela infantil', kind: 'escuela', phone: '957 000 111' } })
const pediatra = (ctx: Ctx) => ctx.services.store.create({ type: 'contact', childId: ctx.child.id, data: { name: 'Marta Ruiz', role: 'Pediatra', kind: 'persona', sector: 'publica' } })

// Con el PC cargado puede pasar de los 5 s de fábrica.
describe('La escuela infantil como contacto (tarea 12)', { timeout: 20_000 }, () => {
  it('el formulario la guarda con su rol fijo, sin sanidad ni roles', async () => {
    const ctx = await testServices({ ageDays: 330 })
    renderScreen(<EditorScreen />, ctx, { params: { type: 'contact' } })
    fireEvent.click(await screen.findByRole('radio', { name: 'Una escuela infantil' }))
    expect(screen.queryByRole('radio', { name: 'Sanidad pública' })).toBeNull()
    expect(screen.queryByRole('radio', { name: 'Otro' })).toBeNull()
    fireEvent.change(screen.getByLabelText('Nombre de la escuela'), { target: { value: 'EI Los Olivos' } })
    fireEvent.change(screen.getByLabelText('Teléfono'), { target: { value: '957 000 111' } })
    fireEvent.change(screen.getByLabelText('Notas'), { target: { value: 'Tutora: Rocío. De 9:00 a 15:30.' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0])
    await waitFor(async () => expect(await contacts(ctx)).toHaveLength(1))
    const [c] = await contacts(ctx)
    expect(c.data).toMatchObject({ name: 'EI Los Olivos', role: 'Escuela infantil', kind: 'escuela', phone: '957 000 111', text: 'Tutora: Rocío. De 9:00 a 15:30.' })
    expect(c.data.sector).toBeUndefined()
  })

  it('en Médicos y centros, en su grupo, al final', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await school(ctx)
    await pediatra(ctx)
    renderScreen(<ContactsScreen />, ctx)
    await screen.findByText('EI Los Olivos')
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Sanidad pública', 'Escuela infantil'])
  })

  it('su hoja no ofrece apuntarle una cita', async () => {
    const ctx = await testServices({ ageDays: 330 })
    const { id } = await school(ctx)
    renderScreen(<EntryScreen />, ctx, { params: { id } })
    expect(await screen.findByText('957 000 111')).toBeInTheDocument()
    await idle()
    expect(screen.queryByText(/Apuntar una cita/)).toBeNull()
  })

  it('en su grupo, sin repetir «Escuela infantil» en cada fila', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await ctx.services.store.create({ type: 'contact', childId: ctx.child.id, data: { name: 'EI Los Olivos', role: 'Escuela infantil', kind: 'escuela', address: 'C/ Olivo, 3' } })
    renderScreen(<ContactsScreen />, ctx)
    const row = (await screen.findByText('EI Los Olivos')).closest('button')!
    expect(row.textContent).toBe('EI Los OlivosC/ Olivo, 3')
  })

  it('no se ofrece como médico de una visita', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await school(ctx)
    await pediatra(ctx)
    renderScreen(<EditorScreen />, ctx, { params: { type: 'health' } })
    await idle()
    fireEvent.click(await screen.findByRole('button', { name: /Médico o centro/ }))
    expect(await screen.findByRole('radio', { name: /Marta Ruiz/ })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /EI Los Olivos/ })).toBeNull()
  })

  it('con solo la escuela guardada, la visita pide escribir el sitio', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await school(ctx)
    renderScreen(<EditorScreen />, ctx, { params: { type: 'health' } })
    await idle()
    expect(await screen.findByRole('button', { name: /Guardar su pediatra o centro/ })).toBeInTheDocument()
  })

  it('la Ficha no la cuenta entre sus médicos', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await school(ctx)
    renderScreen(<FichaScreen />, ctx)
    await idle()
    await waitFor(() => expect(screen.queryByText('EI Los Olivos')).toBeNull())
    expect(await screen.findByText(/Añadid a su pediatra/)).toBeInTheDocument()
  })

  it('«Dónde» de una nota propone la escuela guardada, sin notas antes (incidencias)', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await school(ctx)
    renderScreen(<EditorScreen />, ctx, { params: { type: 'note' } })
    fireEvent.click(await screen.findByRole('button', { name: /Dónde/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'EI Los Olivos' }))
    expect(screen.getByRole('textbox', { name: 'Dónde' })).toHaveValue('EI Los Olivos')
  })
})

describe('Desde la ayuda, su escuela', () => {
  const openAid = (ctx: Ctx, id = 'escuela-infantil') => renderScreen(<AidScreen />, ctx, { params: { id } })

  it('sin escuela guardada, «Guardar su escuela» abre el formulario de escuela', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await pediatra(ctx)
    const r = openAid(ctx)
    fireEvent.click(await screen.findByRole('button', { name: /Guardar su escuela/ }))
    expect(r.nav()).toBe('#/nuevo/contact?role=Escuela+infantil')
  })

  it('con una guardada, su fila con el teléfono abre su hoja', async () => {
    const ctx = await testServices({ ageDays: 330 })
    const { id } = await school(ctx)
    const r = openAid(ctx)
    expect(await screen.findByText('La escuela de Lucía')).toBeInTheDocument()
    const row = await screen.findByRole('button', { name: /EI Los Olivos/ })
    expect(screen.getByRole('link', { name: 'Llamar a EI Los Olivos' })).toHaveAttribute('href', 'tel:957000111')
    expect(screen.queryByRole('button', { name: /Guardar su escuela/ })).toBeNull()
    fireEvent.click(row)
    expect(r.nav()).toBe(`#/registro/${id}`)
  })

  it('con varias, una fila por escuela; las quitadas no salen', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await school(ctx)
    await ctx.services.store.create({ type: 'contact', childId: ctx.child.id, data: { name: 'EI Arcoíris', role: 'Escuela infantil', kind: 'escuela' } })
    const old = await ctx.services.store.create({ type: 'contact', childId: ctx.child.id, data: { name: 'EI Antigua', role: 'Escuela infantil', kind: 'escuela' } })
    await ctx.services.store.remove(old.id)
    openAid(ctx)
    await screen.findByRole('button', { name: /EI Los Olivos/ })
    expect(screen.getByText('Las escuelas de Lucía')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'EI Arcoíris' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /EI Antigua/ })).toBeNull()
  })

  // Revisión de la 2.2.0: el apartado aparecía al llegar los datos (empujando el resto) y, si fallaba, no salía nunca.
  it('el apartado está desde el primer pintado y, si no se pueden leer, lo dice', async () => {
    const ctx = await testServices({ ageDays: 330 })
    vi.spyOn(ctx.services.store, 'list').mockRejectedValue(new Error('roto'))
    openAid(ctx)
    expect(screen.getByText('La escuela de Lucía')).toBeInTheDocument()
    expect(await screen.findByText(/No se ha podido leer/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Guardar su escuela/ })).toBeNull()
  })

  it('solo en la ayuda de la escuela', async () => {
    const ctx = await testServices({ ageDays: 330 })
    await school(ctx)
    openAid(ctx, 'deduccion-maternidad')
    await screen.findByRole('heading', { level: 1 })
    await idle()
    expect(screen.queryByText('EI Los Olivos')).toBeNull()
    expect(screen.queryByRole('button', { name: /Guardar su escuela/ })).toBeNull()
  })
})
