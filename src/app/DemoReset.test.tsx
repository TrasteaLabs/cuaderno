// @vitest-environment jsdom
/**
 * «Empezar de cero» del cuaderno de prueba (encargo 009, P2, H7 y H8): tras vaciarlo y volver a llenarlo, la app
 * llega a Hoy con el nombre del cuaderno de prueba y no se queda en «Preparando el cuaderno de prueba…».
 * Monta `<App />` de verdad; solo `bootstrap` y `lastNotebook` se sustituyen por los servicios de `testServices()`.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { DEMO } from './notebook'
import { testServices } from '../test/render'
import type { Services } from './services'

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

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-15T12:00:00'))
  window.location.hash = '#/'
  const { services } = await testServices({ name: DEMO.name, ageDays: DEMO.ageDays, demo: true })
  holder.services = services
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const store = () => (holder.services as Services).store
const childIds = async () => (await store().list<'child'>({ types: ['child'] })).map((c) => c.id)

/**
 * Hoy con el nombre del cuaderno de prueba, y sin el aviso de que se está preparando. Con `antes`, los niños de
 * antes de vaciar: solo vale cuando ya hay uno nuevo (si no, se daría por buena la Hoy de antes de vaciar).
 */
async function expectHoy(antes: string[] = []) {
  await waitFor(async () => {
    const ahora = await childIds()
    expect(ahora.length).toBe(1)
    expect(antes).not.toContain(ahora[0])
  }, WAIT)
  await waitFor(() => {
    expect(screen.queryByText('Preparando el cuaderno de prueba…')).toBeNull()
    expect(screen.getAllByText(new RegExp(DEMO.name)).length).toBeGreaterThan(0)
    expect(document.querySelector('section[data-root="true"]')).not.toBeNull()
  }, WAIT)
}

/** Ajustes › Cuaderno de prueba, pulsar el botón de empezar de cero y confirmar. */
async function reset(button: 'Rehacer con datos' | 'Rehacer antes de nacer'): Promise<string[]> {
  const antes = await childIds()
  // `__nav` lo deja el enrutador en desarrollo (y en Vitest); se vuelve a leer porque Root se monta de nuevo al vaciar.
  const nav = () => (window as unknown as { __nav?: { push: (p: string) => void } }).__nav
  await waitFor(() => expect(nav()).toBeTruthy(), WAIT)
  act(() => nav()!.push('/ajustes/prueba'))
  const b = await screen.findByRole('button', { name: new RegExp(button) }, WAIT)
  fireEvent.click(b)
  fireEvent.click(await screen.findByRole('button', { name: 'Empezar de cero' }, WAIT))
  return antes
}

describe('«Empezar de cero» del cuaderno de prueba', { timeout: 30_000 }, () => {
  it('con datos llega a Hoy', async () => {
    render(<App />)
    await expectHoy()
    await expectHoy(await reset('Rehacer con datos'))
    expect((holder.services as Services).notebook).toBe('prueba')
  })

  it('antes de nacer llega a Hoy', async () => {
    render(<App />)
    await expectHoy()
    await expectHoy(await reset('Rehacer antes de nacer'))
  })

  it('dos veces seguidas con datos llega a Hoy', async () => {
    render(<App />)
    await expectHoy()
    await expectHoy(await reset('Rehacer con datos'))
    await expectHoy(await reset('Rehacer con datos'))
  })

  it('antes de nacer y después con datos llega a Hoy', async () => {
    render(<App />)
    await expectHoy()
    await expectHoy(await reset('Rehacer antes de nacer'))
    await expectHoy(await reset('Rehacer con datos'))
  })

  // Arreglo defensivo (decidido por la coordinación): Hoy no depende de que a Root le llegue el aviso del almacén
  // al acabar la siembra; `DemoSeeder` le dice que ha terminado y Root vuelve a leer al niño.
  it('llega a Hoy aunque el almacén no avise de lo sembrado', async () => {
    render(<App />)
    await expectHoy()
    vi.spyOn(store(), 'emit').mockImplementation(() => undefined)
    await expectHoy(await reset('Rehacer con datos'))
  })
})
