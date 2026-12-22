// @vitest-environment jsdom
/** La web, con el cuaderno abierto en dos pestañas: `<App />` de verdad, con el IndexedDB y los bloqueos que comparten. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import initSqlJs from 'sql.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeIndexedDb, fakeLocks } from '../test/webStorage'
import { createDb } from '../store/db/createDb'
import { idbDriver } from '../store/db/idbDriver'
import { App } from './App'
import { bootstrap } from './services'

// La base de datos de la web, con el sql.js de Node en vez del que empaqueta Vite.
vi.mock('../store/db/webDriver', () => ({ webDriver: async (name: string) => idbDriver(await initSqlJs(), name) }))

const WAIT = { timeout: 5000 }
const otherTab = async (name = 'cuaderno') => createDb(await idbDriver(await initSqlJs(), name))

describe('El cuaderno, abierto en otra pestaña', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', fakeIndexedDb())
    Object.defineProperty(navigator, 'locks', { configurable: true, value: fakeLocks() })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'locks')
  })

  it('lo dice, y «Volver a probar» lo abre al cerrar la otra', async () => {
    // Sin que se esté viendo no se abre solo: aquí se prueba el botón.
    const seen = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const other = await otherTab()
    render(<App />)
    await screen.findByText('Abierto en otra pestaña', {}, WAIT)
    await other.close!()
    fireEvent.click(screen.getByRole('button', { name: 'Volver a probar' }))
    await waitFor(() => expect(document.querySelector('.onboarding')).not.toBeNull(), WAIT)
    seen.mockRestore()
  })

  it('al cerrar la otra se abre solo, y si no se está viendo, al volver a ella', async () => {
    // El real que dejó abierto el caso anterior se suelta al pasar al de prueba.
    await bootstrap('prueba')
    const seen = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const other = await otherTab()
    render(<App />)
    await screen.findByText('Abierto en otra pestaña', {}, WAIT)
    await other.close!()
    await new Promise((r) => setTimeout(r, 100))
    expect(screen.getByText('Abierto en otra pestaña')).toBeInTheDocument()
    seen.mockReturnValue('visible')
    fireEvent(document, new Event('visibilitychange'))
    await waitFor(() => expect(document.querySelector('.onboarding')).not.toBeNull(), WAIT)
    seen.mockRestore()
  })

  it('si al pasar al de prueba no se puede guardar el real, al volver sigue ahí con lo apuntado', async () => {
    const idb = fakeIndexedDb()
    vi.stubGlobal('indexedDB', idb)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const real = await bootstrap('real')
    await real.store.setMeta('sitio', 'sin guardar')
    idb.disk.full = true
    await bootstrap('prueba')
    await waitFor(() => expect(console.error).toHaveBeenCalled(), WAIT)
    idb.disk.full = false
    expect(await (await bootstrap('real')).store.getMeta('sitio')).toBe('sin guardar')
    await bootstrap('prueba')
    await (await otherTab()).close!()
  })

  it('al pasar al de prueba se suelta el real, y al volver está lo último guardado', async () => {
    const real = await bootstrap('real')
    await real.store.setMeta('sitio', 'primera')
    const demo = await bootstrap('prueba')
    const other = await otherTab()
    expect(await other.query('SELECT value FROM meta WHERE key = ?', ['sitio'])).toEqual([{ value: 'primera' }])
    await other.run('UPDATE meta SET value = ? WHERE key = ?', ['segunda', 'sitio'])
    await other.close!()
    const back = await bootstrap('real')
    expect(await back.store.getMeta('sitio')).toBe('segunda')
    // Y el de prueba, al dejarlo, también se suelta.
    await (await otherTab('cuaderno-prueba')).close!()
    // Ida y vuelta sin esperar: sigue siendo el mismo, sin cerrar.
    void bootstrap('prueba')
    expect(await bootstrap('real')).toBe(back)
    await back.store.setMeta('sitio', 'tercera')
    expect(demo.notebook).toBe('prueba')
  })
})
