// @vitest-environment jsdom
/** Cambiar de cuaderno o de niño: no arrastra ni el error ni los avisos de lo que se deja. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import type { useNav } from './router'
import { to } from '../domain/paths'
import { twoSiblings } from '../test/siblings'

const h = vi.hoisted(() => ({ real: null as unknown, last: 'real' }))
vi.mock('./services', async (load) => ({
  ...(await load<object>()),
  bootstrap: async (n: string) => {
    if (n === 'prueba') throw new Error('disco lleno')
    return h.real
  },
  lastNotebook: () => h.last,
}))

const WAIT = { timeout: 5000 }
beforeEach(async () => {
  window.location.hash = '#/'
  localStorage.clear()
  h.last = 'real'
  h.real = { ...(await twoSiblings()).services, notebook: 'real' }
  vi.stubGlobal('ResizeObserver', function () {
    return { observe: () => undefined, unobserve: () => undefined, disconnect: () => undefined }
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const hoy = (name: string) => screen.findByRole('heading', { level: 1, name: new RegExp(name) }, WAIT)

describe('Al cambiar', { timeout: 30_000 }, () => {
  it('si el cuaderno de prueba no se abre, volver al real lo abre', async () => {
    h.last = 'prueba'
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Volver al cuaderno real' }, WAIT))
    await hoy('Lucía')
    expect(screen.queryByText('No se ha podido abrir el cuaderno')).toBeNull()
  })

  it('el «Ver» de lo guardado con un niño no sigue al pasar a su hermano', async () => {
    render(<App />)
    await hoy('Lucía')
    act(() => (window as unknown as { __nav: ReturnType<typeof useNav> }).__nav.push(to.create('note')))
    fireEvent.change(await screen.findByLabelText(/Qué ha pasado/, {}, WAIT), { target: { value: 'Un relato' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await screen.findByRole('button', { name: 'Ver' }, WAIT)
    const bar = () => within(screen.getByRole('navigation', { name: 'Navegación principal' }))
    await waitFor(() => expect(bar().getByRole('button', { name: 'Lucía' })).toBeInTheDocument(), WAIT)
    fireEvent.click(bar().getByRole('button', { name: 'Lucía' }))
    fireEvent.click(await screen.findByRole('button', { name: /Lucía · cambiar de hijo/ }, WAIT))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Elegid a quién ver' }, WAIT)).getByRole('button', { name: /^Hugo/ }))
    await hoy('Hugo')
    await waitFor(() => expect(document.querySelector('.snackbar:not(.is-leaving)')).toBeNull(), { timeout: 800 })
  })
})
