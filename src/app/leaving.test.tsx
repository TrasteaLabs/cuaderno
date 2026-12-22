// @vitest-environment jsdom
/**
 * Salir de un formulario con cambios: por donde sea (atrás de Android, la cruz, el atrás del navegador), pregunta cada
 * vez. Y el historial del navegador, siempre a la par de la pila.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Shell } from './Shell'
import { useNav } from './router'
import { RestoreSheet } from './settings/BackupScreen'
import { renderScreen, testServices } from '../test/render'
import { addDays, today } from '../domain/dates'
import { to } from '../domain/paths'
import { handleBack } from '../ui/back'

const restore = vi.hoisted(() => ({ run: () => new Promise<never>(() => undefined) }))
vi.mock('../store/backup/backup', async (load) => ({ ...(await load<object>()), restoreBackup: () => restore.run() }))

const WAIT = { timeout: 5000 }
const ASK = '¿Descartar los cambios?'
const stacked = () => document.querySelectorAll('section[data-root="false"]:not(.is-leaving)').length
/** Lo que tardan en asentarse el historial y las salidas. */
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 300)))

async function open() {
  const ctx = await testServices({ ageDays: 200 })
  const note = await ctx.services.store.create({ type: 'note', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { title: 'En el parque', text: 'Con los patos', files: [] } })
  let nav!: ReturnType<typeof useNav>
  function Grab() {
    nav = useNav()
    return null
  }
  window.location.hash = '#/diario'
  const r = renderScreen(<><Shell /><Grab /></>, ctx)
  await screen.findByRole('heading', { level: 1, name: 'Diario' }, WAIT)
  await settle()
  /** El atrás de Android: lo que haya abierto o, si nada responde, la pantalla. */
  const back = () => act(() => void (handleBack() || nav.back()))
  return { ...ctx, note, r, nav, back }
}

async function editing() {
  const o = await open()
  act(() => o.nav.push(to.edit(o.note.id)))
  fireEvent.change(await screen.findByDisplayValue('Con los patos', {}, WAIT), { target: { value: 'Una historia larga' } })
  await settle()
  return o
}

async function keepEditing() {
  await screen.findByText(ASK, {}, WAIT)
  fireEvent.click(screen.getByRole('button', { name: 'Seguir editando' }))
  await waitFor(() => expect(screen.queryByText(ASK)).toBeNull(), WAIT)
}

describe('Un formulario con cambios', { timeout: 30_000 }, () => {
  it('tras «Seguir editando», el siguiente atrás vuelve a preguntar', async () => {
    const { back, note, r } = await editing()
    back()
    await keepEditing()
    fireEvent.change(screen.getByDisplayValue('Una historia larga'), { target: { value: 'Y más larga aún' } })
    back()
    await keepEditing()
    expect(r.nav()).toBe(`#/editar/${note.id}`)
    expect(screen.getByDisplayValue('Y más larga aún')).toBeInTheDocument()
  })

  it('dos atrás seguidos preguntan y no cierran nada', async () => {
    const { back, note, r } = await editing()
    back()
    back()
    await settle()
    expect(r.nav()).toBe(`#/editar/${note.id}`)
    expect(screen.getByDisplayValue('Una historia larga')).toBeInTheDocument()
  })

  it('«Descartar» cierra solo el formulario', async () => {
    const { nav, note, r, back } = await open()
    act(() => nav.push(to.entry(note.id)))
    await screen.findByText('Con los patos', {}, WAIT)
    act(() => nav.push(to.edit(note.id)))
    fireEvent.change(await screen.findByDisplayValue('Con los patos', {}, WAIT), { target: { value: 'Otra cosa' } })
    await settle()
    back()
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }, WAIT))
    await waitFor(() => expect(r.nav()).toBe(`#/registro/${note.id}`), WAIT)
    await settle()
    expect(screen.queryByText(ASK)).toBeNull()
    expect(window.history.state?.depth).toBe(1)
  })

  it('el atrás del navegador también pregunta, y descartar vuelve a donde se estaba', async () => {
    const { note, r } = await editing()
    window.history.back()
    await keepEditing()
    expect(r.nav()).toBe(`#/editar/${note.id}`)
    expect(window.history.state?.depth).toBe(1)
    expect(screen.getByDisplayValue('Una historia larga')).toBeInTheDocument()
    window.history.back()
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }, WAIT))
    await waitFor(() => expect(r.nav()).toBe('#/diario'), WAIT)
    await waitFor(() => expect(stacked()).toBe(0), WAIT)
    expect(window.history.state?.depth).toBe(0)
  })

  it('el Perfil con cambios pregunta; sin cambios, se cierra', async () => {
    const { nav, back, r } = await open()
    act(() => nav.push(to.profile))
    fireEvent.change(await screen.findByLabelText('Lugar de nacimiento', {}, WAIT), { target: { value: 'Hospital de prueba' } })
    await settle()
    back()
    await keepEditing()
    expect(r.nav()).toBe('#/perfil')
    fireEvent.change(screen.getByLabelText('Lugar de nacimiento'), { target: { value: '' } })
    back()
    await waitFor(() => expect(r.nav()).toBe('#/diario'), WAIT)
    expect(screen.queryByText(ASK)).toBeNull()
  })
})

describe('El historial del navegador', { timeout: 30_000 }, () => {
  it('tras «adelante», un solo volver cierra la pantalla siguiente', async () => {
    const { nav, note, r } = await open()
    act(() => nav.push(to.entry(note.id)))
    await screen.findByText('Con los patos', {}, WAIT)
    act(() => nav.back())
    await waitFor(() => expect(stacked()).toBe(0), WAIT)
    window.history.forward()
    await settle()
    act(() => nav.push(to.search))
    await waitFor(() => expect(stacked()).toBe(1), WAIT)
    act(() => nav.back())
    await waitFor(() => expect(stacked()).toBe(0), WAIT)
    expect(r.nav()).toBe('#/diario')
  })
})

describe('Traer datos de una copia', { timeout: 30_000 }, () => {
  it('mientras lee, atrás no la cierra, tampoco la segunda vez', async () => {
    const ctx = await testServices()
    const onClose = vi.fn()
    renderScreen(<RestoreSheet file={new File(['x'], 'copia.cuaderno')} defaultPass="una frase" onClose={onClose} onDone={vi.fn()} />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: 'Traer datos' }))
    await screen.findByRole('button', { name: /Leyendo/ }, WAIT)
    // `true` es que la hoja se ha quedado con el atrás: la pantalla de debajo no se cierra.
    for (let i = 0; i < 2; i++) act(() => expect(handleBack()).toBe(true))
    expect(onClose).not.toHaveBeenCalled()
  })
})
