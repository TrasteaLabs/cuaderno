// @vitest-environment jsdom
/**
 * El niño activo (017): una clave de `meta` por móvil; si falta o apunta a uno que no existe, el primero creado. Con
 * hermanos, la foto abre la hoja para cambiar, y cambiar vuelve a Hoy sin pantallas del anterior. Monta `<App />` de
 * verdad con los dos hermanos de `twoSiblings()`.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { byCreation, META_ACTIVE_CHILD, pickActive, readActiveChild } from './child'
import { twoSiblings } from '../test/siblings'
import { testServices } from '../test/render'
import type { Services } from './services'
import type { Entry } from '../domain/types'

const holder = vi.hoisted(() => ({ services: null as unknown }))
vi.mock('./services', async (load) => {
  const real = await load<typeof import('./services')>()
  return {
    ...real,
    bootstrap: async () => holder.services,
    lastNotebook: () => 'prueba' as const,
  }
})

const WAIT = { timeout: 5000 }
let ctx: Awaited<ReturnType<typeof twoSiblings>>

beforeEach(async () => {
  window.location.hash = '#/'
  localStorage.clear()
  ctx = await twoSiblings()
  holder.services = ctx.services
  vi.stubGlobal('ResizeObserver', function () {
    return { observe: () => undefined, unobserve: () => undefined, disconnect: () => undefined }
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const store = () => (holder.services as Services).store
/** El nombre del niño en la cabecera de Hoy. */
const hoyName = () => screen.findByRole('heading', { level: 1, name: /Lucía|Hugo/ })

const child = (id: string, createdAt: string) => ({ id, createdAt }) as Entry<'child'>

describe('El niño activo', { timeout: 20_000 }, () => {
  it('el orden es por alta y, a igualdad, por id; el activo que falta o no existe es el primero', () => {
    const a = child('b', '2026-01-01T00:00:00.000Z')
    const b = child('a', '2026-01-01T00:00:00.000Z')
    const c = child('0', '2025-12-31T00:00:00.000Z')
    expect([a, b, c].sort(byCreation).map((x) => x.id)).toEqual(['0', 'a', 'b'])
    const sorted = [c, b, a]
    expect(pickActive(sorted, null)?.id).toBe('0')
    expect(pickActive(sorted, 'no-existe')?.id).toBe('0')
    expect(pickActive(sorted, 'b')?.id).toBe('b')
    expect(pickActive([], 'b')).toBeNull()
  })

  it('sin clave, con una que no existe y con la de Hugo', async () => {
    expect((await readActiveChild(store()))?.id).toBe(ctx.a.id)
    await store().setMeta(META_ACTIVE_CHILD, 'un-niño-que-no-está')
    expect((await readActiveChild(store()))?.id).toBe(ctx.a.id)
    await store().setMeta(META_ACTIVE_CHILD, ctx.b.id)
    expect((await readActiveChild(store()))?.id).toBe(ctx.b.id)
  })

  it('abre en el que recuerda el móvil y, si ya no está, en el primero', async () => {
    await store().setMeta(META_ACTIVE_CHILD, ctx.b.id)
    render(<App />)
    expect((await hoyName()).textContent).toContain('Hugo')
    cleanup()
    await store().setMeta(META_ACTIVE_CHILD, 'un-niño-que-no-está')
    render(<App />)
    expect((await hoyName()).textContent).toContain('Lucía')
  })

  it('la foto abre la hoja de hermanos; elegir a otro vuelve a Hoy con él y lo recuerda', async () => {
    window.location.hash = '#/diario'
    render(<App />)
    // El Diario de Lucía, montado (y oculto al pasar a su pestaña): al cambiar no puede quedar nada suyo.
    await screen.findByRole('button', { name: /Paseo LUCIAA/ }, WAIT)
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    fireEvent.click(within(nav).getByRole('button', { name: 'Lucía' }))
    fireEvent.click(await screen.findByRole('button', { name: /Lucía · cambiar de hijo/ }, WAIT))
    const sheet = await screen.findByRole('dialog', { name: 'Elegid a quién ver' })
    expect(within(sheet).getByRole('button', { name: /^Lucía/ })).toHaveAttribute('aria-current', 'true')
    fireEvent.click(within(sheet).getByRole('button', { name: /^Hugo/ }))
    await waitFor(async () => expect(await store().getMeta(META_ACTIVE_CHILD)).toBe(ctx.b.id), WAIT)
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: /Hugo/ })).toBeInTheDocument(), WAIT)
    expect(['#/', '#/hoy']).toContain(window.location.hash)
    expect(within(screen.getByRole('navigation', { name: 'Navegación principal' })).getByRole('button', { name: 'Hugo' })).toBeInTheDocument()
    // Ni en Hoy ni en las otras pestañas queda nada de Lucía.
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Navegación principal' })).getByRole('button', { name: 'Diario' }))
    await screen.findByRole('button', { name: /Paseo HUGOB/ }, WAIT)
    expect(document.querySelectorAll('section[data-root="false"]').length).toBe(0)
    expect(document.body.textContent).not.toContain('LUCIAA')
  })

  it('con un solo hijo, la foto abre su perfil como antes', async () => {
    holder.services = (await testServices({ name: 'Lucía', ageDays: 300 })).services
    render(<App />)
    const photo = await screen.findByRole('button', { name: /Foto de Lucía|Añadir una foto de Lucía/ }, WAIT)
    fireEvent.click(photo)
    await waitFor(() => expect(window.location.hash).toBe('#/perfil'), WAIT)
    expect(screen.queryByRole('dialog', { name: 'Elegid a quién ver' })).toBeNull()
  })
})
