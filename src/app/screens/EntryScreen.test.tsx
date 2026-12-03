// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EntryScreen } from './EntryScreen'
import { EditorScreen } from '../editor/EditorScreen'
import { renderScreen, testServices } from '../../test/render'
import { addDays, today } from '../../domain/dates'

/** Unas cuantas tareas: lo que tardaría en llegar una consulta que se hubiera lanzado. */
const idle = () => new Promise((r) => setTimeout(r, 50))

describe('El detalle de un registro escucha sus tipos', () => {
  it('la toma recién dada aparece en la hoja de una medicina sin tomas, y vuelve con «Deshacer»', async () => {
    const ctx = await testServices({ ageDays: 120 })
    // «Si hace falta» y sin tomas: «Dada» apunta la toma al momento, sin preguntar por su hora.
    const med = await ctx.services.store.create({ type: 'medication', childId: ctx.child.id, date: today(), time: null, data: { name: 'Paracetamol', dose: '2,5 ml', everyHours: null } })
    renderScreen(<EntryScreen />, ctx, { params: { id: med.id } })
    expect(await screen.findByText(/Ninguna toma todavía/)).toBeInTheDocument()
    // Como una persona: se toca cuando la hoja ya está quieta (y escucha lo que va a escuchar).
    await idle()

    fireEvent.click(screen.getByRole('button', { name: 'Apuntar una toma de Paracetamol' }))
    expect(await screen.findByRole('heading', { name: 'Tomas apuntadas (1)' })).toBeInTheDocument()
    expect(screen.queryByText(/Ninguna toma todavía/)).toBeNull()
    await idle()

    fireEvent.click(screen.getByRole('button', { name: 'Quitar esta toma' }))
    expect(await screen.findByText(/Ninguna toma todavía/)).toBeInTheDocument()
    await idle()
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByRole('heading', { name: 'Tomas apuntadas (1)' })).toBeInTheDocument()
  })

  it('una siesta nueva no recarga la hoja de una nota', async () => {
    const ctx = await testServices({ ageDays: 120 })
    const { store } = ctx.services
    const note = await store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: 'Con los patos', files: [] } })
    renderScreen(<EntryScreen />, ctx, { params: { id: note.id } })
    expect(await screen.findByText('Con los patos')).toBeInTheDocument()
    await idle()

    const reads = [vi.spyOn(store, 'get'), vi.spyOn(store, 'list'), vi.spyOn(store, 'count')]
    store.emit(['sleep'])
    await idle()
    for (const read of reads) expect(read).not.toHaveBeenCalled()
  })
})

describe('Mientras se lee (014)', () => {
  it('la hoja sube con la forma del registro, no vacía ni con «ya no existe»', async () => {
    const ctx = await testServices({ ageDays: 120 })
    const note = await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: 'Con los patos', files: [] } })
    renderScreen(<EntryScreen />, ctx, { params: { id: note.id } })
    expect(screen.getByLabelText('Llegando')).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByText('Este registro ya no existe')).toBeNull()
    expect(await screen.findByText('Con los patos')).toBeInTheDocument()
    expect(screen.queryByLabelText('Llegando')).toBeNull()
  })
})

describe('Un registro borrado (una lápida, quizá llegada del otro móvil)', () => {
  it('su hoja dice que ya no existe, sin «Editar» ni «Eliminar»', async () => {
    const ctx = await testServices({ ageDays: 120 })
    const note = await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: 'Con los patos', files: [] } })
    await ctx.services.store.remove(note.id)
    renderScreen(<EntryScreen />, ctx, { params: { id: note.id } })
    expect(await screen.findByText('Este registro ya no existe')).toBeInTheDocument()
    expect(screen.queryByText('Con los patos')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Eliminar/ })).toBeNull()
  })

  it('al eliminarlo desde su hoja, la hoja que se va sigue enseñándolo y «Deshacer» lo devuelve', async () => {
    const ctx = await testServices({ ageDays: 120 })
    const note = await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: 'Con los patos', files: [] } })
    renderScreen(<EntryScreen />, ctx, { params: { id: note.id } })
    expect(await screen.findByText('Con los patos')).toBeInTheDocument()
    await idle()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    await screen.findByRole('button', { name: 'Deshacer' })
    await idle()
    expect(screen.queryByText('Este registro ya no existe')).toBeNull()
    expect(screen.getByText('Con los patos')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    await vi.waitFor(async () => expect((await ctx.services.store.get(note.id))?.deletedAt).toBeNull())
  })

  it('su formulario de editar no se queda en blanco', async () => {
    const ctx = await testServices({ ageDays: 120 })
    const note = await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: 'Con los patos', files: [] } })
    await ctx.services.store.remove(note.id)
    renderScreen(<EditorScreen />, ctx, { params: { id: note.id } })
    expect(await screen.findByText('Este registro ya no existe')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
  })

  it('el formulario de uno que nunca existió, tampoco', async () => {
    const ctx = await testServices({ ageDays: 120 })
    renderScreen(<EditorScreen />, ctx, { params: { id: 'no-existe' } })
    expect(await screen.findByText('Este registro ya no existe')).toBeInTheDocument()
  })
})

describe('Una visita y «Para el pediatra» (006 P6, H16)', () => {
  it('en una visita futura, «Preparar lo del pediatra» lleva al resumen con la cita', async () => {
    const ctx = await testServices({ ageDays: 250 })
    const v = await ctx.services.store.create({ type: 'health', childId: ctx.child.id, date: addDays(today(), 20), time: '10:30', data: { kind: 'revision', title: 'Revisión de los 9 meses', files: [] } })
    const r = renderScreen(<EntryScreen />, ctx, { params: { id: v.id } })
    const btn = await screen.findByRole('button', { name: 'Preparar lo del pediatra' })
    fireEvent.click(btn)
    expect(r.nav()).toBe(`#/pediatra?cita=${v.id}`)
  })

  it('en una visita pasada no hay botón', async () => {
    const ctx = await testServices({ ageDays: 250 })
    const v = await ctx.services.store.create({ type: 'health', childId: ctx.child.id, date: addDays(today(), -20), time: '10:30', data: { kind: 'revision', title: 'Revisión de los 6 meses', files: [] } })
    renderScreen(<EntryScreen />, ctx, { params: { id: v.id } })
    expect(await screen.findByText('Revisión de los 6 meses')).toBeInTheDocument()
    await idle()
    expect(screen.queryByRole('button', { name: 'Preparar lo del pediatra' })).toBeNull()
  })
})
