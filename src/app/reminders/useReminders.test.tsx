// @vitest-environment jsdom
/**
 * Los avisos con la app entera: los del cuaderno real siguen puestos con el de prueba abierto, y tocar uno abre lo suyo
 * a la vista sin llevarse por delante lo que se estaba escribiendo.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Capacitor } from '@capacitor/core'
import { App } from '../App'
import { useNav } from '../router'
import type { Notebook, Services } from '../services'
import { DEMO_OFFSET, markDemoStore } from './childSlot'
import { testServices } from '../../test/render'
import { twoSiblings } from '../../test/siblings'
import { META_ACTIVE_CHILD } from '../../domain/children'
import { addDays, today } from '../../domain/dates'
import { to, type Path } from '../../domain/paths'

const h = vi.hoisted(() => ({
  services: {} as Record<string, unknown>,
  last: 'real',
  permission: 'granted',
  pending: new Map<number, { id: number; title: string; extra?: Record<string, string> }>(),
  tap: null as ((a: unknown) => void) | null,
  resume: new Set<() => void>(),
}))
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    registerActionTypes: async () => undefined,
    addListener: async (_: string, fn: (a: unknown) => void) => {
      h.tap = fn
      return { remove: () => undefined }
    },
    getPending: async () => ({ notifications: [...h.pending.values()] }),
    getDeliveredNotifications: async () => ({ notifications: [] }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => notifications.forEach((n) => h.pending.delete(n.id)),
    checkPermissions: async () => ({ display: h.permission }),
    requestPermissions: async () => ({ display: h.permission }),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    schedule: async ({ notifications }: { notifications: { id: number; title: string }[] }) => notifications.forEach((n) => h.pending.set(n.id, n)),
  },
}))
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: async (name: string, fn: () => void) => {
      if (name === 'resume') h.resume.add(fn)
      return { remove: () => h.resume.delete(fn) }
    },
    minimizeApp: async () => undefined,
    getLaunchUrl: async () => null,
    getInfo: async () => ({ version: '0', build: '0' }),
  },
}))
vi.mock('../services', async (load) => ({ ...(await load<object>()), bootstrap: async (n: string) => h.services[n], lastNotebook: () => h.last }))

const WAIT = { timeout: 5000 }
const settle = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)))
/** Los avisos se programan de un tirón, 1,5 s después del último cambio. */
const synced = () => settle(2200)
let real: Awaited<ReturnType<typeof twoSiblings>>
let demo: Awaited<ReturnType<typeof testServices>>

beforeEach(async () => {
  window.location.hash = '#/'
  localStorage.clear()
  h.pending.clear()
  h.resume.clear()
  h.last = 'real'
  h.permission = 'granted'
  real = await twoSiblings()
  demo = await testServices({ name: 'Bebé de prueba', ageDays: 200 })
  markDemoStore(demo.services.store)
  h.services = { real: { ...real.services, notebook: 'real' } satisfies Services, prueba: demo.services }
  vi.stubGlobal('ResizeObserver', function () {
    return { observe: () => undefined, unobserve: () => undefined, disconnect: () => undefined }
  })
  vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function open(notebook: Notebook) {
  h.last = notebook
  render(<App />)
  await hoy(notebook === 'real' ? 'Lucía' : 'Bebé')
}
const hoy = (name: string) => screen.findByRole('heading', { level: 1, name: new RegExp(name) }, WAIT)
const push = (path: Path) => act(() => (window as unknown as { __nav: ReturnType<typeof useNav> }).__nav.push(path))
const tap = (extra: Record<string, string>, id = 4000, actionId = 'tap') => act(async () => h.tap!({ actionId, notification: { id, extra } }))
const titles = (from: number, to: number) => [...h.pending.values()].filter((n) => n.id >= from && n.id < to).map((n) => n.title).sort()
const ASK = '¿Descartar los cambios?'

describe('Los avisos y el cuaderno de prueba', { timeout: 40_000 }, () => {
  it('con el de prueba abierto siguen los del real; al volver, los de prueba se quitan', async () => {
    const start = new Date(Date.now() - 10 * 60_000)
    for (const { services, child } of [{ services: real.services, child: real.a }, demo]) {
      await services.store.create({ type: 'sleep', childId: child.id, date: today(), data: { start: start.toISOString(), end: null, kind: 'siesta' } })
      await services.store.create({ type: 'health', childId: child.id, date: addDays(today(), 4), time: '10:00', data: { kind: 'consulta', title: 'Revisión', files: [] } })
    }
    await open('real')
    await synced()
    const before = titles(0, DEMO_OFFSET)
    expect(before.some((t) => /cronómetro/.test(t))).toBe(true)
    expect(before.some((t) => /Jarabe LUCIAA/.test(t))).toBe(true)
    cleanup()
    await open('prueba')
    await synced()
    expect(titles(0, DEMO_OFFSET)).toEqual(before)
    expect(titles(DEMO_OFFSET, Infinity).some((t) => /cronómetro/.test(t))).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Volver al real' }))
    await hoy('Lucía')
    await synced()
    expect(titles(DEMO_OFFSET, Infinity)).toEqual([])
    expect(titles(0, DEMO_OFFSET)).toEqual(before)
  })

  it('tocar uno del real con el de prueba abierto vuelve al real y abre lo suyo; «Dada» apunta la toma', async () => {
    await open('prueba')
    await tap({ childId: real.b.id, path: '/vacunas' })
    await waitFor(async () => expect(await real.services.store.getMeta(META_ACTIVE_CHILD)).toBe(real.b.id), WAIT)
    await waitFor(() => expect(window.location.hash).toBe('#/vacunas'), WAIT)
    cleanup()
    window.location.hash = '#/'
    await open('prueba')
    const med = (await real.services.store.list<'medication'>({ types: ['medication'], childId: real.a.id }))[0]
    await tap({ medId: med.id, slot: new Date().toISOString() }, 3000, 'given')
    expect(await screen.findByText(/^Toma de Jarabe LUCIAA apuntada/, {}, WAIT)).toBeInTheDocument()
    expect(await real.services.store.count({ types: ['dose'] })).toBe(1)
    expect(await demo.services.store.count({ types: ['dose'] })).toBe(0)
  })

  it('tocar uno de prueba que quedó en la barra, con el real abierto, no abre nada', async () => {
    await open('real')
    await tap({ childId: demo.child.id, path: '/vacunas' }, DEMO_OFFSET + 4000)
    await settle(300)
    expect(window.location.hash).toBe('#/hoy')
  })
})

describe('Tocar un aviso con algo abierto', { timeout: 40_000 }, () => {
  it('una hoja se cierra y se ve lo que abre el aviso', async () => {
    await open('real')
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Navegación principal' })).getByRole('button', { name: /Apuntar/ }))
    await screen.findByRole('dialog', {}, WAIT)
    await tap({ childId: real.a.id, path: '/vacunas' })
    await waitFor(() => expect(window.location.hash).toBe('#/vacunas'), WAIT)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), WAIT)
  })

  it('una hoja con algo escrito pregunta antes', async () => {
    await open('real')
    await push(to.backup)
    const field = async () => screen.findByLabelText(/^Frase/, { selector: '[role=dialog] input' }, WAIT)
    fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'copia.cuaderno')] } })
    fireEvent.input(await field(), { target: { value: 'una frase larga' } })
    await tap({ childId: real.a.id, path: '/vacunas' })
    fireEvent.click(await screen.findByRole('button', { name: 'Seguir editando' }, WAIT))
    await settle(300)
    expect(window.location.hash).toBe('#/ajustes/copia')
    expect(await field()).toHaveValue('una frase larga')
    await tap({ childId: real.a.id, path: '/vacunas' })
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }, WAIT))
    await waitFor(() => expect(window.location.hash).toBe('#/vacunas'), WAIT)
  })

  it('el de un hermano pregunta si hay un formulario con cambios', async () => {
    await open('real')
    await push(to.create('note'))
    fireEvent.change(await screen.findByLabelText(/Qué ha pasado/, {}, WAIT), { target: { value: 'Un relato' } })
    await settle(100)
    await tap({ childId: real.b.id, path: '/calendario' })
    fireEvent.click(await screen.findByRole('button', { name: 'Seguir editando' }, WAIT))
    await settle(300)
    expect(window.location.hash).toBe('#/nuevo/note')
    expect(screen.getByDisplayValue('Un relato')).toBeInTheDocument()
    await tap({ childId: real.b.id, path: '/calendario' })
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }, WAIT))
    await waitFor(() => expect(window.location.hash).toBe('#/calendario'), WAIT)
    expect(screen.queryByText(ASK)).toBeNull()
  })
})

describe('Al dar el permiso en los ajustes de Android', { timeout: 40_000 }, () => {
  it('se programan también los del sueño al volver a la app', async () => {
    h.permission = 'denied'
    await real.services.store.create({ type: 'sleep', childId: real.a.id, date: today(), data: { start: new Date(Date.now() - 600_000).toISOString(), end: null, kind: 'siesta' } })
    await open('real')
    await synced()
    expect(h.pending.size).toBe(0)
    h.permission = 'granted'
    act(() => h.resume.forEach((f) => f()))
    await synced()
    expect([...h.pending.keys()]).toContain(101)
  })
})
