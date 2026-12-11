// @vitest-environment jsdom
/**
 * La sincronización de la web sin secreto (020, D106) y los fallos a la vista: el permiso corto caduca y se
 * pide otro sin preguntar; si no se puede, «hay que volver a conectar» sin tocar nada del móvil y lo
 * pendiente sube después; y cada fallo de la nube da su código, sin borrar ni reescribir lo local.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryStore } from '../test/memoryStore'
import { mediaPath, memoryFileStore, NotHereYet, thumbPath, THUMB_STANDIN } from '../store/files'
import { META_PASSPHRASE } from '../store/backup/backup'
import { memoryRemote, RemoteError, type Remote } from './remote'
import { canLeavePage, pageIsQuiet, META_SYNC_BACKEND, META_SYNC_ERROR, META_SYNC_REFRESH, SyncService, withRemoteFiles } from './service'
import { captureWebLogin, completeWebLogin, savedWebToken, silentTried, startWebLogin, WEB_TOKEN_KEY, webLoginUrl, webNav } from './auth'

const PASS = 'frase de la familia'

/** Una nube que pide permiso: con un token que no es el bueno contesta como Drive, «hay que volver a conectar». */
function guarded(remote: ReturnType<typeof memoryRemote>, valid: () => string | null) {
  return (token: (force?: boolean) => Promise<string>): Remote => {
    const check = async () => {
      const t = await token()
      if (t !== valid()) throw new RemoteError('auth', 'Google pide volver a conectar la cuenta')
    }
    const wrap = <A extends unknown[], R>(fn: (...a: A) => Promise<R>) => async (...a: A) => {
      await check()
      return fn.apply(remote, a)
    }
    return { ...remote, list: wrap(remote.list), listSince: wrap(remote.listSince), find: wrap(remote.find), get: wrap(remote.get), put: wrap(remote.put), remove: wrap(remote.remove), peek: wrap(remote.peek), getRange: wrap(remote.getRange), putStream: wrap(remote.putStream), rootState: wrap(remote.rootState) }
  }
}

async function phone(make: (token: (force?: boolean) => Promise<string>) => Remote) {
  const store = await memoryStore('webx')
  // Un móvil con su cuaderno (un niño): el que conecta primero y puede empezar la carpeta.
  await store.create({ type: 'child', date: '2026-07-01', data: { name: 'Prueba', birthDate: '2026-07-01' } as never })
  await store.setMeta(META_PASSPHRASE, PASS)
  await store.setMeta(META_SYNC_BACKEND, 'dev')
  const sync = new SyncService(store, memoryFileStore(), false, make)
  return { store, sync }
}

const note = (store: Awaited<ReturnType<typeof memoryStore>>, text: string) => store.create({ type: 'note', date: '2026-11-30', data: { text, files: [] } })
const notes = async (store: Awaited<ReturnType<typeof memoryStore>>) => (await store.list({ types: ['note'] })).map((e) => (e.data as { text: string }).text).sort()

/** Como si Google devolviera la página con el permiso en el fragmento. */
function backFromGoogle(fragment: Record<string, string>, pending: { state: string; silent?: boolean; hash?: string }) {
  sessionStorage.setItem('cuaderno.oauth', JSON.stringify({ hash: '#/ajustes/sincronizar', ...pending }))
  const hash = `#${new URLSearchParams(fragment)}`
  const replaced: string[] = []
  const ok = captureWebLogin({ hash, pathname: '/', search: '' } as Location, { replaceState: (_s: unknown, _t: string, url?: string | URL | null) => void replaced.push(String(url)) })
  return { ok, replaced }
}

const DRIVE = 'https://www.googleapis.com/auth/drive.file'

/** Las idas a Google de cada test (en jsdom no se navega). */
let leftTo: string[] = []

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  leftTo = []
  webNav.go = (url) => void leftTo.push(url)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-30T10:00:00Z'))
})
afterEach(() => vi.useRealTimers())

describe('el permiso de la web, sin secreto (020)', { timeout: 30_000 }, () => {
  it('la ida a Google pide un permiso corto, sin secreto ni código para cambiar; sin preguntar cuando es renovar', () => {
    const url = new URL(webLoginUrl({ state: 'e1', silent: true, loginHint: 'familia@example.com', redirectUri: 'https://x.test/' }), 'https://x.test')
    expect(url.searchParams.get('response_type')).toBe('token')
    expect(url.searchParams.get('prompt')).toBe('none')
    expect(url.searchParams.get('login_hint')).toBe('familia@example.com')
    expect(url.searchParams.get('scope')).toBe(DRIVE)
    expect(url.toString()).not.toMatch(/secret|access_type=offline|response_type=code/i)
    const first = new URL(webLoginUrl({ state: 'e2', silent: false, redirectUri: 'https://x.test/' }), 'https://x.test')
    expect(first.searchParams.get('prompt')).toBe('select_account')
  })

  it('el permiso guardado deja de valer cuando caduca', () => {
    localStorage.setItem(WEB_TOKEN_KEY, JSON.stringify({ accessToken: 'a', expiresAt: Date.now() + 1000 }))
    expect(savedWebToken()?.accessToken).toBe('a')
    vi.setSystemTime(Date.now() + 2000)
    expect(savedWebToken()).toBeNull()
  })

  it('al volver de Google guarda solo el permiso corto, con su caducidad, y deja la dirección como estaba', () => {
    const { ok, replaced } = backFromGoogle({ access_token: 'ya29.corto', token_type: 'Bearer', expires_in: '3600', scope: DRIVE, state: 's1' }, { state: 's1' })
    expect(ok).toBe(true)
    expect(replaced).toEqual(['/#/ajustes/sincronizar'])
    const r = completeWebLogin()
    expect(r?.tokens.accessToken).toBe('ya29.corto')
    expect(r?.tokens.expiresAt).toBe(Date.now() + 3600_000 - 60_000)
    expect(JSON.parse(localStorage.getItem(WEB_TOKEN_KEY)!)).toEqual(r?.tokens)
    // Ningún token de renovación ni secreto en el navegador.
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/refresh|secret/i)
  })

  it('una respuesta que no es de esta conexión, o sin el permiso de Drive, no se acepta', () => {
    backFromGoogle({ access_token: 'x', expires_in: '3600', scope: DRIVE, state: 'otro' }, { state: 's1' })
    expect(() => completeWebLogin()).toThrow(/no corresponde/)
    backFromGoogle({ access_token: 'x', expires_in: '3600', scope: 'openid', state: 's2' }, { state: 's2' })
    expect(() => completeWebLogin()).toThrow(/Falta el permiso de Drive/)
    expect(localStorage.getItem(WEB_TOKEN_KEY)).toBeNull()
  })

  it('renovar sin preguntar que Google no da: «caducado», no un fallo raro', () => {
    backFromGoogle({ error: 'interaction_required', state: 's3' }, { state: 's3', silent: true })
    try {
      completeWebLogin()
      expect.unreachable()
    } catch (e) {
      expect((e as RemoteError).code).toBe('caducado')
    }
  })

  it('el token de renovación de antes se olvida al arrancar', async () => {
    const remote = memoryRemote()
    const { store, sync } = await phone(() => remote)
    await store.setMeta(META_SYNC_REFRESH, '1//viejo')
    await sync.init()
    expect(await store.getMeta(META_SYNC_REFRESH)).toBeNull()
  })

  it('con el permiso caducado: sin aviso mientras se puede renovar solo, lo local intacto, y lo pendiente sube al volver a tener permiso', async () => {
    const remote = memoryRemote()
    let good: string | null = 'uno'
    localStorage.setItem(WEB_TOKEN_KEY, JSON.stringify({ accessToken: 'uno', expiresAt: Date.now() + 3600_000 }))
    const { store, sync } = await phone(guarded(remote, () => good))
    await sync.init()
    await note(store, 'antes')
    expect((await sync.sync())?.sent).toBeGreaterThan(0)

    // Pasa la hora: el permiso caduca con la app abierta.
    vi.setSystemTime(new Date('2026-11-30T11:30:00Z'))
    good = null
    await note(store, 'durante')
    expect(await sync.sync()).toBeNull()
    // Google aún no ha dicho que no: no es un aviso, es algo que falta enviar (D112).
    expect(sync.getStatus().error).toBeNull()
    expect(sync.getStatus().unsent).toBe(true)
    expect(await notes(store)).toEqual(['antes', 'durante'])
    const before = [...remote.dirs.get('cambios')!.keys()]
    // Con la página tranquila, va a renovarlo sin preguntar.
    await until(() => leftTo.length === 1)
    expect(leftTo[0]).toMatch(/prompt=none/)

    // Google da otro (al volver a la app o con «Volver a conectar»): lo apuntado mientras tanto sube, una vez.
    good = 'dos'
    backFromGoogle({ access_token: 'dos', expires_in: '3600', scope: DRIVE, state: 's4' }, { state: 's4', silent: true })
    await sync.init()
    expect(sync.getStatus().error).toBeNull()
    expect(await store.getMeta(META_SYNC_ERROR)).toBeNull()
    await sync.sync()
    expect(sync.getStatus().error).toBeNull()
    expect(remote.dirs.get('cambios')!.size).toBe(before.length + 1)
    expect(sync.getStatus().unsent).toBe(false)
  })

  it('un permiso que aún valía y Drive rechaza: lo han retirado («auth»), y se olvida', async () => {
    const remote = memoryRemote()
    localStorage.setItem(WEB_TOKEN_KEY, JSON.stringify({ accessToken: 'retirado', expiresAt: Date.now() + 3600_000 }))
    const { store, sync } = await phone(guarded(remote, () => 'otro'))
    await sync.init()
    await note(store, 'hola')
    expect(await sync.sync()).toBeNull()
    expect(sync.getStatus().error?.code).toBe('auth')
    // Sin permiso ya, la vuelta siguiente sigue diciendo «retirado», no «caducado».
    await sync.sync()
    expect(sync.getStatus().error?.code).toBe('auth')
    expect(await notes(store)).toEqual(['hola'])
  })
})

describe('los fallos de la nube, a la vista y sin tocar lo local (020)', { timeout: 30_000 }, () => {
  async function synced() {
    const remote = memoryRemote()
    const { store, sync } = await phone(() => remote)
    await sync.init()
    await note(store, 'uno')
    await sync.sync()
    expect(sync.getStatus().lastAt).not.toBeNull()
    return { remote, store, sync }
  }

  it('la carpeta en la papelera de Drive: «papelera», sin subir nada ni crear otra', async () => {
    const { remote, store, sync } = await synced()
    remote.root = 'papelera'
    const calls = remote.calls.length
    await note(store, 'dos')
    await sync.sync()
    expect(sync.getStatus().error?.code).toBe('papelera')
    expect(remote.calls.slice(calls).filter((c) => c.startsWith('put') || c.startsWith('stream'))).toEqual([])
    expect(await notes(store)).toEqual(['dos', 'uno'])
  })

  it('otra cuenta, o la carpeta borrada: «carpeta»; empezar una nueva sube todo lo de este móvil', async () => {
    const { remote, store, sync } = await synced()
    // Otra cuenta de Google: un Drive sin la carpeta.
    for (const d of remote.dirs.values()) d.clear()
    await note(store, 'dos')
    await sync.sync()
    expect(sync.getStatus().error?.code).toBe('carpeta')
    expect(remote.dirs.get('cambios')!.size).toBe(0)
    expect(await notes(store)).toEqual(['dos', 'uno'])

    await sync.recreateFolder()
    await vi.waitFor(() => expect(sync.getStatus().lastAt).not.toBeNull(), { timeout: 10_000 })
    expect(sync.getStatus().error).toBeNull()
    // En la carpeta nueva está todo: otro móvil que entre la recibe entera.
    const other = await memoryStore('otro')
    const { syncOnce } = await import('./engine')
    await syncOnce({ store: other, files: memoryFileStore(), remote, passphrase: PASS, keepOriginal: false })
    expect(await notes(other)).toEqual(['dos', 'uno'])
  })

  it('la carpeta creada de nuevo desde el otro móvil: este vuelve a subir lo suyo y nadie pierde nada', async () => {
    const remote = memoryRemote()
    const a = await phone(() => remote)
    await a.sync.init()
    await note(a.store, 'de A')
    await a.sync.sync()
    const bStore = await memoryStore('movilb')
    await bStore.create({ type: 'child', date: '2026-07-01', data: { name: 'Prueba', birthDate: '2026-07-01' } as never })
    await bStore.setMeta(META_PASSPHRASE, PASS)
    await bStore.setMeta(META_SYNC_BACKEND, 'dev')
    let b = new SyncService(bStore, memoryFileStore(), false, () => remote)
    await b.init()
    await b.sync()
    // B apunta y lo sube; A no llega a bajarlo antes de que la carpeta desaparezca.
    await note(bStore, 'de B, sin bajar en A')
    await b.sync()
    for (const d of remote.dirs.values()) d.clear()
    await a.sync.sync()
    expect(a.sync.getStatus().error?.code).toBe('carpeta')
    await a.sync.recreateFolder()
    await vi.waitFor(() => expect(a.sync.getStatus().lastAt).not.toBeNull(), { timeout: 10_000 })

    // B se abre otra vez: ve una carpeta distinta y vuelve a subir todo lo suyo.
    b = new SyncService(bStore, memoryFileStore(), false, () => remote)
    await b.init()
    await b.sync()
    await vi.waitFor(async () => {
      if (b.getStatus().unsent && !b.getStatus().running) await b.sync()
      expect(b.getStatus().unsent).toBe(false)
    }, { timeout: 10_000 })
    expect(b.getStatus().error).toBeNull()
    await a.sync.sync()
    expect(await notes(a.store)).toEqual(['de A', 'de B, sin bajar en A'])
    expect(await notes(bStore)).toEqual(['de A', 'de B, sin bajar en A'])
  })

  it('un móvil que ya sincronizaba y vuelve a conectar con la cuenta equivocada no empieza otra carpeta', async () => {
    const { store, sync } = await synced()
    await sync.disconnect()
    // «Conectar con otra cuenta», y eligen una cuenta sin la carpeta.
    const other = memoryRemote()
    await store.setMeta(META_SYNC_BACKEND, 'dev')
    const again = new SyncService(store, memoryFileStore(), false, () => other)
    await again.init()
    await again.sync()
    expect(again.getStatus().error?.code).toBe('carpeta')
    expect([...other.dirs.values()].every((d) => d.size === 0)).toBe(true)
    expect(await notes(store)).toEqual(['uno'])
  })

  it('un móvil nuevo que viene a traer el cuaderno con otra cuenta: «carpeta», sin crear nada en ese Drive', async () => {
    const remote = memoryRemote()
    const store = await memoryStore('nuevo')
    await store.setMeta(META_PASSPHRASE, PASS)
    await store.setMeta(META_SYNC_BACKEND, 'dev')
    const sync = new SyncService(store, memoryFileStore(), false, () => remote)
    await sync.init()
    await sync.sync()
    expect(sync.getStatus().error?.code).toBe('carpeta')
    expect(remote.calls.filter((c) => c.startsWith('put') || c.startsWith('stream'))).toEqual([])
    expect([...remote.dirs.values()].every((d) => d.size === 0)).toBe(true)
  })

  it('Drive lleno y sin conexión: su código, lo local intacto; sin conexión no se recuerda como fallo', async () => {
    const { remote, store, sync } = await synced()
    const put = remote.put
    remote.put = async () => {
      throw new RemoteError('lleno', 'Drive está lleno')
    }
    await note(store, 'dos')
    await sync.sync()
    expect(sync.getStatus().error?.code).toBe('lleno')
    expect(JSON.parse((await store.getMeta(META_SYNC_ERROR))!).code).toBe('lleno')

    remote.put = async () => {
      throw new RemoteError('red', 'Sin conexión con Google Drive')
    }
    await store.setMeta(META_SYNC_ERROR, null)
    await sync.sync()
    expect(sync.getStatus().error?.code).toBe('red')
    expect(await store.getMeta(META_SYNC_ERROR)).toBeNull()
    expect(await notes(store)).toEqual(['dos', 'uno'])
    remote.put = put
  })
})

describe('salir a Google solo donde no se pierde nada (020)', () => {
  it('desde Hoy, Ajustes o una pantalla de consulta sí; desde un formulario o la cámara, no', () => {
    expect(canLeavePage('#/')).toBe(true)
    expect(canLeavePage('')).toBe(true)
    expect(canLeavePage('#/ajustes/sincronizar')).toBe(true)
    expect(canLeavePage('#/vacunas')).toBe(true)
    expect(canLeavePage('#/nuevo/note')).toBe(false)
    expect(canLeavePage('#/editar/abc')).toBe(false)
  })

  it('ni con algo abierto encima, la hoja de apuntar en la dirección o el cursor en un campo', () => {
    expect(pageIsQuiet('#/ajustes')).toBe(true)
    expect(pageIsQuiet('#/recuerdos/palabras?nueva=1')).toBe(false)
    const sheet = document.createElement('div')
    sheet.setAttribute('role', 'dialog')
    document.body.append(sheet)
    expect(pageIsQuiet('#/medicacion')).toBe(false)
    sheet.remove()
    const field = document.createElement('textarea')
    document.body.append(field)
    field.focus()
    expect(pageIsQuiet('#/')).toBe(false)
    field.remove()
    expect(pageIsQuiet('#/')).toBe(true)
  })
})

// ── 026: se recupera sola ──────────────────────────────────────────────────

/** Esperar con el reloj de verdad (el de los tests está parado): PBKDF2 y el almacén no van con el falso. */
const realTimeout = globalThis.setTimeout
async function until(ok: () => boolean | Promise<boolean>, ms = 4_000) {
  const end = performance.now() + ms
  while (!(await ok())) {
    if (performance.now() > end) throw new Error('No ha llegado a pasar')
    await new Promise((r) => realTimeout(r, 20))
  }
}

let visibility: DocumentVisibilityState = 'visible'
function setVisible(v: DocumentVisibilityState) {
  visibility = v
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('se recupera sola de un corte (026)', { timeout: 30_000 }, () => {
  const started: SyncService[] = []
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date('2026-12-11T10:00:00Z'))
    visibility = 'visible'
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
  })
  afterEach(() => {
    for (const s of started.splice(0)) s.stop()
  })

  /** Un móvil conectado con la sincronización en marcha y una nube que se puede cortar. */
  async function running() {
    const remote = memoryRemote()
    const cut = { code: null as null | 'red' | 'lleno', hits: 0 }
    const put = remote.put.bind(remote)
    remote.put = async (dir, name, bytes) => {
      if (cut.code) {
        cut.hits++
        throw new RemoteError(cut.code, 'Corte')
      }
      return put(dir, name, bytes)
    }
    // Con permiso de Google para rato: aquí no se va a renovar.
    localStorage.setItem(WEB_TOKEN_KEY, JSON.stringify({ accessToken: 'vale', expiresAt: Date.now() + 24 * 3600_000 }))
    const { store, sync } = await phone(() => remote)
    await sync.init()
    sync.start()
    started.push(sync)
    const puts = () => remote.calls.filter((c) => c.startsWith('put')).length
    return { remote, cut, store, sync, puts }
  }

  it('tras un fallo de red, lo vuelve a intentar sola unos segundos después', async () => {
    const { remote, cut, store, sync } = await running()
    cut.code = 'red'
    await note(store, 'uno')
    await vi.advanceTimersByTimeAsync(3_000)
    await until(() => sync.getStatus().error?.code === 'red')
    cut.code = null
    await vi.advanceTimersByTimeAsync(6_000)
    await until(() => remote.dirs.get('cambios')!.size === 1 && !sync.getStatus().unsent, 2_000)
    expect(sync.getStatus().error).toBeNull()
  })

  it('los reintentos se espacian: 5 s, 15 s, 1 min y después cada 5 min, nunca seguidos', async () => {
    const { cut, store, sync } = await running()
    cut.code = 'red'
    await note(store, 'uno')
    await vi.advanceTimersByTimeAsync(3_000)
    await until(() => sync.getStatus().error?.code === 'red' && cut.hits === 1)
    const after = async (ms: number, hits: number) => {
      await vi.advanceTimersByTimeAsync(ms - 100)
      await new Promise((r) => realTimeout(r, 50))
      expect(cut.hits).toBe(hits - 1)
      await vi.advanceTimersByTimeAsync(100)
      await until(() => cut.hits === hits && !sync.getStatus().running)
    }
    await after(5_000, 2)
    await after(15_000, 3)
    await after(60_000, 4)
    await after(300_000, 5)
    await after(300_000, 6)
  })

  it('un original que falla siempre se reintenta unas pocas veces, no cada 5 min para siempre', async () => {
    const { remote, store, sync } = await running()
    let tries = 0
    const put = remote.put.bind(remote)
    remote.put = async (dir, name, bytes) => {
      if (name.endsWith('.jpg')) {
        tries++
        throw new RemoteError('otro', 'No lo quiere')
      }
      return put(dir, name, bytes)
    }
    const id = crypto.randomUUID()
    await sync.files.write(mediaPath(id, 'jpg'), new Uint8Array([1, 2, 3]))
    await sync.files.write(thumbPath(id), new Uint8Array([9]))
    await store.addFile({ id, mime: 'image/jpeg', name: 'x.jpg', ext: 'jpg', size: 3, width: 10, height: 10, hasThumb: true, takenAt: null })
    await store.create({ type: 'note', date: '2026-11-30', data: { text: 'Con foto', files: [id] } })
    await vi.advanceTimersByTimeAsync(3_000)
    await until(() => tries === 1 && !sync.getStatus().running)
    // Lo apuntado ha llegado; el original, pendiente y sin aviso.
    expect(remote.dirs.get('cambios')!.size).toBe(1)
    expect(sync.getStatus().error).toBeNull()
    for (const ms of [5_000, 15_000, 60_000, 300_000, 300_000, 300_000]) {
      const before = tries
      await vi.advanceTimersByTimeAsync(ms)
      await until(() => tries === before + 1 && !sync.getStatus().running)
    }
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    await new Promise((r) => realTimeout(r, 200))
    expect(tries).toBe(7)
    // Al salir de la app tampoco se vuelve a subir: solo faltan archivos, lo apuntado ya está.
    visibility = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    await new Promise((r) => realTimeout(r, 200))
    expect(tries).toBe(7)
  })

  it('al volver la conexión, envía enseguida', async () => {
    const { remote, cut, store, sync } = await running()
    cut.code = 'red'
    await note(store, 'uno')
    await vi.advanceTimersByTimeAsync(3_000)
    await until(() => sync.getStatus().error?.code === 'red')
    cut.code = null
    window.dispatchEvent(new Event('online'))
    await until(() => remote.dirs.get('cambios')!.size === 1, 2_000)
  })

  it('al volver a la app tras un fallo, una vuelta aunque la anterior sea de hace un momento', async () => {
    const { remote, cut, store, sync } = await running()
    cut.code = 'red'
    await note(store, 'uno')
    await vi.advanceTimersByTimeAsync(3_000)
    await until(() => sync.getStatus().error?.code === 'red')
    // Al salir se intenta subir lo pendiente (D65), y tampoco hay red.
    const hits = cut.hits
    setVisible('hidden')
    await until(() => cut.hits > hits && !sync.getStatus().running)
    cut.code = null
    setVisible('visible')
    await vi.advanceTimersByTimeAsync(1_000)
    await until(() => remote.dirs.get('cambios')!.size === 1, 2_000)
  })

  it('con la app oculta no reintenta, y con un fallo que necesita a la familia, tampoco', async () => {
    const { cut, store, sync, puts } = await running()
    cut.code = 'red'
    await note(store, 'uno')
    await vi.advanceTimersByTimeAsync(3_000)
    await until(() => sync.getStatus().error?.code === 'red')
    // Al salir de la app se intenta subir lo pendiente una vez (D65); después, nada hasta volver.
    const hits = cut.hits
    setVisible('hidden')
    await until(() => cut.hits > hits && !sync.getStatus().running)
    const hidden = puts()
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    expect(puts()).toBe(hidden)

    setVisible('visible')
    cut.code = 'lleno'
    await vi.advanceTimersByTimeAsync(1_000)
    await until(() => sync.getStatus().error?.code === 'lleno')
    const full = puts()
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    expect(puts()).toBe(full)
  })
})

describe('el permiso de la web se renueva sin avisar (026)', { timeout: 30_000 }, () => {
  const started: SyncService[] = []
  let go: ReturnType<typeof vi.fn>
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date('2026-12-11T10:00:00Z'))
    visibility = 'visible'
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
    go = vi.fn()
    webNav.go = go as unknown as (url: string) => void
  })
  afterEach(() => {
    for (const s of started.splice(0)) s.stop()
    document.body.replaceChildren()
  })

  const silentCalls = () => go.mock.calls.filter(([url]) => new URL(String(url), 'https://x.test').searchParams.get('prompt') === 'none').length

  /** Un móvil conectado con un permiso que dura `minutes` más. */
  async function connected(minutes: number) {
    const remote = memoryRemote()
    const token = { good: 'uno' as string | null }
    localStorage.setItem(WEB_TOKEN_KEY, JSON.stringify({ accessToken: 'uno', expiresAt: Date.now() + minutes * 60_000 }))
    const { store, sync } = await phone(guarded(remote, () => token.good))
    await sync.init()
    started.push(sync)
    return { remote, token, store, sync }
  }

  it('caduca con una hoja abierta: sin aviso mientras espera, y se renueva en cuanto la página queda tranquila', async () => {
    const { remote, token, store, sync } = await connected(60)
    await note(store, 'antes')
    await sync.sync()
    sync.start()
    vi.setSystemTime(new Date('2026-12-11T11:01:00Z'))
    token.good = null
    const sheet = document.createElement('div')
    sheet.setAttribute('role', 'dialog')
    document.body.append(sheet)
    await note(store, 'durante')
    await sync.sync()
    expect(sync.getStatus().error).toBeNull()
    expect(sync.getStatus().unsent).toBe(true)
    expect(silentCalls()).toBe(0)

    sheet.remove()
    await vi.advanceTimersByTimeAsync(10_000)
    await until(() => silentCalls() === 1, 2_000)

    // Google vuelve con otro permiso: lo apuntado sube sin tocar nada.
    sync.stop()
    token.good = 'dos'
    backFromGoogle({ access_token: 'dos', expires_in: '3600', scope: DRIVE, state: 'r1' }, { state: 'r1', silent: true })
    const again = new SyncService(store, memoryFileStore(), false, guarded(remote, () => token.good))
    await again.init()
    await again.sync()
    expect(again.getStatus()).toMatchObject({ error: null, unsent: false })
  })

  it('solo pide volver a conectar cuando Google dice que no, y lo vuelve a intentar pasado un rato, nunca seguido', async () => {
    const { remote, token, store } = await connected(60)
    vi.setSystemTime(new Date('2026-12-11T11:01:00Z'))
    token.good = null
    startWebLogin({ silent: true })
    backFromGoogle({ error: 'interaction_required', state: 'r2' }, { state: 'r2', silent: true })
    const again = new SyncService(store, memoryFileStore(), false, guarded(remote, () => token.good))
    await again.init()
    started.push(again)
    expect(again.getStatus().error?.code).toBe('caducado')
    again.start()
    setVisible('hidden')
    setVisible('visible')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(silentCalls()).toBe(1)

    vi.setSystemTime(new Date('2026-12-11T11:12:00Z'))
    setVisible('hidden')
    setVisible('visible')
    await until(() => silentCalls() === 2, 2_000)
  })

  it('al volver a la app con poco margen, se renueva antes de que caduque', async () => {
    const { sync } = await connected(30)
    sync.start()
    setVisible('hidden')
    setVisible('visible')
    await vi.advanceTimersByTimeAsync(1_000)
    expect(silentCalls()).toBe(0)

    vi.setSystemTime(new Date('2026-12-11T10:25:00Z'))
    setVisible('hidden')
    setVisible('visible')
    await until(() => silentCalls() === 1, 2_000)
  })

  it('un intento silencioso cada 10 min como mucho', () => {
    startWebLogin({ silent: true })
    expect(silentTried()).toBe(true)
    vi.setSystemTime(new Date('2026-12-11T10:09:00Z'))
    expect(silentTried()).toBe(true)
    vi.setSystemTime(new Date('2026-12-11T10:11:00Z'))
    expect(silentTried()).toBe(false)
  })
})

describe('mientras el original no ha llegado (026)', { timeout: 30_000 }, () => {
  it('una foto se ve con su miniatura (sin quedarse con ella), un vídeo no da error y, al llegar, el original', async () => {
    const remote = memoryRemote()
    const a = await phone(() => remote)
    await a.sync.init()
    const add = async (ext: string, mime: string) => {
      const id = crypto.randomUUID()
      await a.sync.files.write(mediaPath(id, ext), new Uint8Array([1, 2, 3]))
      await a.sync.files.write(thumbPath(id), new Uint8Array([9]))
      return a.store.addFile({ id, mime, name: `x.${ext}`, ext, size: 3, width: 10, height: 10, hasThumb: true, takenAt: null })
    }
    const photo = await add('jpg', 'image/jpeg')
    const video = await add('mp4', 'video/mp4')
    await a.store.create({ type: 'note', date: '2026-12-11', data: { text: 'Con foto y vídeo', files: [photo.id, video.id] } })
    const put = remote.put.bind(remote)
    remote.put = async (dir, name, bytes) => {
      if (name === `${photo.id}.jpg` || name === `${video.id}.mp4`) throw new RemoteError('red', 'Se ha cortado')
      return put(dir, name, bytes)
    }
    await a.sync.sync()
    expect(a.sync.getStatus().error).toBeNull()

    const bStore = await memoryStore('movilb')
    await bStore.setMeta(META_PASSPHRASE, PASS)
    await bStore.setMeta(META_SYNC_BACKEND, 'dev')
    const b = new SyncService(bStore, memoryFileStore(), false, () => remote)
    await b.init()
    await b.sync()
    expect(await notes(bStore)).toEqual(['Con foto y vídeo'])
    const files = withRemoteFiles(b.files, () => b)
    const standIn = await files.url(mediaPath(photo.id, 'jpg'), 'image/jpeg')
    expect(standIn).toBe(`mem://${thumbPath(photo.id)}${THUMB_STANDIN}`)
    await expect(files.url(mediaPath(video.id, 'mp4'), 'video/mp4')).rejects.toBeInstanceOf(NotHereYet)

    remote.put = put
    await a.sync.sync()
    expect(await files.url(mediaPath(photo.id, 'jpg'), 'image/jpeg')).toBe(`mem://${mediaPath(photo.id, 'jpg')}`)
    expect(await files.url(mediaPath(video.id, 'mp4'), 'video/mp4')).toBe(`mem://${mediaPath(video.id, 'mp4')}`)
  })
})
