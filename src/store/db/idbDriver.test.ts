// @vitest-environment jsdom
import initSqlJs from 'sql.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeIndexedDb, fakeLocks } from '../../test/webStorage'
import { migrate } from '../migrate'
import { Store } from '../records'
import { createDb } from './createDb'
import { idbDriver } from './idbDriver'
import { NotebookOpenError } from './notebookLock'

/** Una pestaña de la web: la base de datos de verdad, en memoria, guardada en el IndexedDB que comparten. */
async function tab(name = 'cuaderno') {
  const db = createDb(await idbDriver(await initSqlJs(), name))
  await migrate(db)
  const store = new Store(db, 'webx')
  await store.init()
  return store
}
const note = (s: Store, text: string) => s.create({ type: 'note', date: '2026-12-10', data: { text, files: [] } })
const notes = async (s: Store) => (await s.list<'note'>({ types: ['note'] })).map((e) => e.data.text).sort()

describe('el cuaderno de la web, en una sola pestaña', { timeout: 20_000 }, () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', fakeIndexedDb())
    Object.defineProperty(navigator, 'locks', { configurable: true, value: fakeLocks() })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'locks')
  })

  it('abierto en una pestaña, la segunda no lo abre; al cerrar la primera, sí, con todo lo apuntado', async () => {
    const one = await tab()
    await note(one, 'En la primera')
    await expect(tab()).rejects.toBeInstanceOf(NotebookOpenError)
    await one.db.close!()
    const two = await tab()
    await note(two, 'En la segunda')
    // Lo que aún tuviera a medias la primera ya no pisa lo de la segunda.
    await expect(one.setMeta('algo', 'viejo')).rejects.toThrow()
    await new Promise((r) => setTimeout(r, 200))
    await two.db.close!()
    expect(await notes(await tab())).toEqual(['En la primera', 'En la segunda'])
  })

  it('al recargar se espera a que la página anterior lo suelte', async () => {
    const one = await tab()
    await note(one, 'Antes de recargar')
    setTimeout(() => void one.db.close!(), 300)
    expect(await notes(await tab())).toEqual(['Antes de recargar'])
  })

  it('al salir de la página se suelta, aunque el navegador la guarde para volver atrás', async () => {
    const one = await tab()
    await note(one, 'Antes de ir a Google')
    window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }))
    expect(await notes(await tab())).toEqual(['Antes de ir a Google'])
  })

  it('el de prueba y el real van aparte, y sin bloqueos en el navegador se abre como siempre', async () => {
    await tab()
    await expect(tab('cuaderno-prueba')).resolves.toBeInstanceOf(Store)
    Reflect.deleteProperty(navigator, 'locks')
    await expect(tab()).resolves.toBeInstanceOf(Store)
  })
})
