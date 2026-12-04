import { describe, expect, it } from 'vitest'
import { memoryStore, manualClock } from '../test/memoryStore'
import { memoryFileStore } from '../store/files'
import { META_PASSPHRASE } from '../store/backup/backup'
import { syncOnce } from '../sync/engine'
import { memoryRemote, RemoteError } from '../sync/remote'
import { META_SYNC_BACKEND, META_SYNC_ERROR } from '../sync/service'
import type { HeadlessNative } from '../store/db/headlessDriver'
import type { WidgetSnapshot } from '../domain/sleepWidget'
import type { Store } from '../store/records'
import { runHeadless } from './run'

const PASS = 'frase de la familia'
const ITER = 1000

/** Lo que da Android, sin Android: la cola del widget y lo que se le pinta. */
function fakeNative(token: () => string = () => JSON.stringify({ token: 't' })) {
  const painted: WidgetSnapshot[] = []
  const native: HeadlessNative = {
    sql: () => {
      throw new Error('En los tests la base de datos va aparte')
    },
    token,
    queue: () => JSON.stringify({ taps: [] }),
    ack: (_ids, snapshot) => void painted.push(JSON.parse(snapshot) as WidgetSnapshot),
    finish: () => undefined,
  }
  return { native, painted }
}

async function phone(id: string, clock: ReturnType<typeof manualClock>) {
  const store = await memoryStore(id, clock.now)
  await store.setMeta('device_id', id)
  await store.setMeta(META_PASSPHRASE, PASS)
  await store.setMeta(META_SYNC_BACKEND, 'dev')
  return { store, files: memoryFileStore() }
}

const sync = (p: { store: Store; files: ReturnType<typeof memoryFileStore> }, remote: ReturnType<typeof memoryRemote>) =>
  syncOnce({ store: p.store, files: p.files, remote, passphrase: PASS, keepOriginal: true, iterations: ITER })

/** Android con su hija y el iPhone, ya sincronizados una vez. */
async function family() {
  const remote = memoryRemote()
  const clock = manualClock(new Date(Date.now() - 3600_000).toISOString())
  const android = await phone('andr0020', clock)
  const iphone = await phone('ipho0020', clock)
  await android.store.create({ type: 'child', date: '2026-07-01', data: { name: 'Prueba', birthDate: '2026-07-01', born: true } as never })
  await sync(android, remote)
  await sync(iphone, remote)
  const [child] = await iphone.store.list({ types: ['child'] })
  return { remote, clock, android, iphone, child }
}

const run = (store: Store, remote: ReturnType<typeof memoryRemote>, mode: 'toques' | 'al-dia', native = fakeNative().native) =>
  runHeadless(native, mode, { db: store.db, remote: () => remote, app: 'test' })

describe('la app sin pantalla (D67, D110)', { timeout: 30_000 }, () => {
  it('cada 15 minutos baja el sueño empezado en el otro móvil y pinta el widget «dormida»', async () => {
    const { remote, clock, android, iphone, child } = await family()
    clock.advance(60_000)
    const start = new Date(clock.now()).toISOString()
    await iphone.store.create({ type: 'sleep', childId: child.id, date: start.slice(0, 10), data: { kind: 'siesta', start, end: null } })
    await sync(iphone, remote)

    const { native, painted } = fakeNative()
    const r = await run(android.store, remote, 'al-dia', native)
    expect(r).toMatchObject({ state: 'ok', received: 1, sent: 0 })
    expect(painted.at(-1)?.sleep?.start).toBe(new Date(start).getTime())
    // Nada se devuelve al otro móvil.
    expect([...remote.dirs.get('cambios')!.keys()].some((n) => n.startsWith('andr0020w-'))).toBe(false)

    // Termina en el iPhone: la vuelta siguiente lo pinta despierta.
    clock.advance(60_000)
    const [sleep] = await iphone.store.list({ types: ['sleep'] })
    await iphone.store.update(sleep.id, { data: { ...(sleep.data as object), end: new Date(clock.now()).toISOString() } as never })
    await sync(iphone, remote)
    const again = fakeNative()
    expect(await run(android.store, remote, 'al-dia', again.native)).toMatchObject({ state: 'ok', received: 1 })
    expect(again.painted.at(-1)?.sleep).toBeNull()
  })

  it('tras un toque (modo de siempre) no baja nada', async () => {
    const { remote, clock, android, iphone } = await family()
    clock.advance(60_000)
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Del iPhone', files: [] } })
    await sync(iphone, remote)
    expect(await run(android.store, remote, 'toques')).toMatchObject({ state: 'ok', received: 0 })
    expect(await android.store.list({ types: ['note'] })).toHaveLength(0)
  })

  it('con un aviso de la sincronización que necesita a la familia, espera a la app', async () => {
    const { remote, clock, android, iphone } = await family()
    clock.advance(60_000)
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Del iPhone', files: [] } })
    await sync(iphone, remote)
    await android.store.setMeta(META_SYNC_ERROR, JSON.stringify({ code: 'auth', message: 'Google pide volver a conectar' }))
    remote.calls.length = 0
    expect(await run(android.store, remote, 'al-dia')).toMatchObject({ state: 'espera-app', received: 0 })
    expect(remote.calls).toEqual([])
    // Sin conexión la última vez no es un aviso: sí baja.
    await android.store.setMeta(META_SYNC_ERROR, JSON.stringify({ code: 'red', message: 'Sin conexión' }))
    expect(await run(android.store, remote, 'al-dia')).toMatchObject({ state: 'ok', received: 1 })
  })

  it('si la app se abre a mitad, se lo deja a ella', async () => {
    const { remote, clock, android, iphone } = await family()
    clock.advance(60_000)
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Del iPhone', files: [] } })
    await sync(iphone, remote)
    const { native } = fakeNative()
    native.visible = () => true
    expect(await run(android.store, remote, 'al-dia', native)).toMatchObject({ state: 'espera-app', received: 0 })
    expect(await android.store.list({ types: ['note'] })).toHaveLength(0)
  })

  it('sin sincronizar, o si Google pide volver a entrar, no hace nada', async () => {
    const { remote, android } = await family()
    await android.store.setMeta(META_SYNC_BACKEND, null)
    expect(await run(android.store, remote, 'al-dia')).toMatchObject({ state: 'sin-sincronizar' })
    await android.store.setMeta(META_SYNC_BACKEND, 'google')
    const noAuth = fakeNative(() => JSON.stringify({ error: 'Hay que volver a conectar la cuenta de Google', code: 'auth' })).native
    const r = await runHeadless(noAuth, 'al-dia', {
      db: android.store.db,
      remote: (_b, token) => ({ ...remote, list: async () => (await token(), []) }),
      app: 'test',
    })
    expect(r).toMatchObject({ state: 'error', received: 0 })
  })

  it('sin conexión a mitad, lo ya bajado cuenta y Android lo reintenta', async () => {
    const { remote, clock, android, iphone } = await family()
    clock.advance(60_000)
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Uno', files: [] } })
    await sync(iphone, remote)
    clock.advance(60_000)
    await iphone.store.create({ type: 'note', date: '2026-10-21', data: { text: 'Dos', files: [] } })
    await sync(iphone, remote)
    const get = remote.get.bind(remote)
    remote.get = async (dir, file) => {
      if (file.name.startsWith('ipho0020-00000002')) throw new RemoteError('red', 'Sin conexión')
      return get(dir, file)
    }
    expect(await run(android.store, remote, 'al-dia')).toMatchObject({ state: 'retry', received: 1 })
  })
})
