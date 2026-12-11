import { createDb } from '../store/db/createDb'
import { headlessDriver, type HeadlessNative } from '../store/db/headlessDriver'
import type { Db } from '../store/db/types'
import { SCHEMA_VERSION } from '../store/migrate'
import { Store } from '../store/records'
import { META_PASSPHRASE } from '../store/backup/backup'
import { applyAllWidgetTaps, currentWidgetSnapshot } from '../app/sleep/widgetTaps'
import { readActiveChild } from '../domain/children'
import { pullInBackground, pushInBackground, type BackgroundPull } from '../sync/engine'
import { googleDriveRemote } from '../sync/googleDrive'
import { devRemote, RemoteError, type Remote } from '../sync/remote'
import type { Backend } from '../sync/auth'
import { META_SYNC_BACKEND, META_SYNC_ERROR } from '../sync/service'
import type { WidgetTap } from '../domain/sleepWidget'

/**
 * Lo que hace la app sin pantalla (D67 y D110). Android abre `headless.html` en un WebView sin pantalla:
 *
 * - `toques`, tras tocar el widget o la notificación del sueño: pasa los toques al cuaderno, como la app al
 *   abrirse, y sube lo nuevo a la carpeta de Drive para que llegue al otro móvil.
 * - `al-dia`, cada 15 minutos con la sincronización conectada: además baja lo apuntado en el otro móvil
 *   (solo registros) y vuelve a pintar el widget.
 *
 * Nunca baja ni borra fotos, ni migra, ni crea la carpeta: eso es siempre de la app.
 */
export type HeadlessMode = 'toques' | 'al-dia'

/** Lo que se apunta en el registro de Android y decide si se reintenta. */
export interface HeadlessResult {
  applied: number
  skipped: number
  /** Registros que han llegado del otro móvil (`al-dia`). */
  received: number
  sent: number
  /**
   * `retry`: sin conexión o Google no respondió; Android lo vuelve a intentar más tarde. `espera-app`: hay algo
   * que tiene que ver la app antes (un aviso de la sincronización, otra carpeta, una versión más nueva).
   */
  state: 'ok' | 'sin-cuaderno' | 'sin-sincronizar' | 'espera-app' | 'archivos' | 'retry' | 'error'
  error?: string
}

/** Avisos de la sincronización que necesitan a la familia: hasta que la app los resuelva, no se baja nada. */
const NEEDS_APP = new Set(['auth', 'caducado', 'carpeta', 'papelera', 'clave', 'version', 'frase', 'sin-configurar'])

export interface HeadlessDeps {
  /** Solo en los tests: la base de datos y la nube, sin Android. */
  db?: Db
  remote?: (backend: Backend, token: (force?: boolean) => Promise<string>) => Remote
  app?: string
}

export async function runHeadless(n: HeadlessNative, mode: HeadlessMode, deps: HeadlessDeps = {}): Promise<HeadlessResult> {
  // Lo hecho hasta ahora: si algo falla después, lo pasado al cuaderno también cuenta (la app lo vuelve a leer).
  const done = { applied: 0, skipped: 0, received: 0, sent: 0 }
  try {
    // Primero la vuelta y después las cuentas: `run` las va rellenando.
    const out = await run(n, mode, deps, done)
    return { ...done, ...out }
  } catch (e) {
    const retry = e instanceof RemoteError && (e.code === 'red' || e.code === 'otro')
    return { ...done, state: retry ? 'retry' : 'error', error: String((e as Error)?.message ?? e) }
  }
}

async function run(n: HeadlessNative, mode: HeadlessMode, deps: HeadlessDeps, done: Omit<HeadlessResult, 'state'>): Promise<Pick<HeadlessResult, 'state' | 'error'>> {
  const db = deps.db ?? createDb(headlessDriver(n))
  // Las migraciones las hace siempre la app: si se ha actualizado y aún no se ha abierto, se espera a ella.
  const schema = await db.query<{ version: number }>('SELECT version FROM schema_version').catch(() => [])
  if (schema[0]?.version !== SCHEMA_VERSION) return { state: 'sin-cuaderno' }
  const device = await new Store(db, 'pending').getMeta('device_id')
  if (!device) return { state: 'sin-cuaderno' }
  const store = new Store(db, device)
  await store.init()

  // Cada toque, al niño de la foto que se veía al tocarlo (017); el widget sigue enseñando al abierto en este móvil.
  const child = await readActiveChild(store)
  if (child) {
    const r = await applyAllWidgetTaps(store, (JSON.parse(n.queue()) as { taps: WidgetTap[] }).taps)
    done.applied = r.applied.length
    done.skipped = r.skipped.length
    n.ack(JSON.stringify(r.handled.map((t) => t.id)), JSON.stringify(await currentWidgetSnapshot(store, child)))
  }

  const backend = (await store.getMeta(META_SYNC_BACKEND)) as Backend | null
  const passphrase = await store.getMeta(META_PASSPHRASE)
  if (!backend || !passphrase) return { state: 'sin-sincronizar' }
  const token = async (force = false) => {
    const out = JSON.parse(n.token(force)) as { token?: string; error?: string; code?: string }
    if (out.token) return out.token
    throw new RemoteError(out.code === 'red' ? 'red' : 'auth', out.error ?? 'Sin permiso de Google')
  }
  // En desarrollo, la nube falsa de `npm run dev` (la página se sirve desde Vite).
  // Sin pantalla nunca se empieza una carpeta: si no está, se espera a la app, que lo dice (020).
  const remote = deps.remote ? deps.remote(backend, token) : backend === 'dev' ? devRemote() : googleDriveRemote(token, 'Google Drive', () => false)
  const author = (await store.getMeta('author')) ?? undefined

  let pull: BackgroundPull | null = null
  if (mode === 'al-dia') {
    const warning = await lastSyncError(store)
    if (warning) return { state: 'espera-app', error: warning }
    // Si la familia abre la app a mitad, se le deja a ella: nunca dos escritores bajando a la vez.
    const appOpen = () => n.visible?.() ?? false
    pull = await pullInBackground({ store, remote, passphrase, shouldStop: appOpen })
    done.received = pull.received
    // Lo del otro móvil, ya en el widget (aunque luego falle la subida).
    if (pull.received && child) n.ack('[]', JSON.stringify(await currentWidgetSnapshot(store, child)))
    // Otra carpeta: ni se sube; la app tiene que verla antes.
    if (pull.waiting === 'carpeta') return { state: 'espera-app', error: 'La carpeta de Drive no es la de siempre' }
    if (pull.waiting === 'app' || appOpen()) return { state: 'espera-app', error: 'La app se ha abierto' }
  }

  const pushed = await pushInBackground({ store, remote, passphrase, app: deps.app ?? __APP_VERSION__, author, folder: pull?.folder })
  done.sent = pushed.sent
  if (pull?.error) throw pull.error
  if (pull?.waiting === 'version') return { state: 'espera-app', error: 'El otro móvil tiene una versión más nueva de la app' }
  if (pull?.waiting === 'foto') return { state: 'espera-app', error: 'Faltan paquetes que solo están en la foto del cuaderno (D113)' }
  return { state: pushed.waiting ? 'archivos' : 'ok' }
}

/** El aviso de la última vuelta de la app, si necesita a la familia (sin conexión no cuenta). */
async function lastSyncError(store: Store): Promise<string | null> {
  try {
    const e = JSON.parse((await store.getMeta(META_SYNC_ERROR)) ?? 'null') as { code?: string } | null
    return e?.code && NEEDS_APP.has(e.code) ? `Aviso de la sincronización: ${e.code}` : null
  } catch {
    return null
  }
}
