import { createDb } from '../store/db/createDb'
import { headlessDriver, type HeadlessNative } from '../store/db/headlessDriver'
import { SCHEMA_VERSION } from '../store/migrate'
import { Store } from '../store/records'
import { META_PASSPHRASE } from '../store/backup/backup'
import { applyAllWidgetTaps, currentWidgetSnapshot } from '../app/sleep/widgetTaps'
import { readActiveChild } from '../domain/children'
import { pushInBackground } from '../sync/engine'
import { googleDriveRemote } from '../sync/googleDrive'
import { devRemote, RemoteError } from '../sync/remote'
import type { Backend } from '../sync/auth'
import { META_SYNC_BACKEND } from '../sync/service'
import type { WidgetTap } from '../domain/sleepWidget'

/**
 * Con la app cerrada (D67): Android abre esta página en un WebView sin pantalla tras tocar el widget o
 * la notificación del sueño. Pasa los toques al cuaderno, como la app al abrirse, y sube lo nuevo a la
 * carpeta de Drive para que llegue al otro móvil. Nada más: ni baja, ni toca fotos, ni avisos.
 */

/** Lo que se apunta en el registro de Android y decide si se reintenta. */
export interface HeadlessResult {
  applied: number
  skipped: number
  sent: number
  /** `retry`: sin conexión o Google no respondió; Android lo vuelve a intentar más tarde. */
  state: 'ok' | 'sin-cuaderno' | 'sin-sincronizar' | 'archivos' | 'retry' | 'error'
  error?: string
}

const native = (window as unknown as { CuadernoNative?: HeadlessNative }).CuadernoNative

/** Lo hecho hasta ahora: si la subida falla, lo pasado al cuaderno también cuenta (la app lo vuelve a leer). */
const done = { applied: 0, skipped: 0 }

async function run(n: HeadlessNative): Promise<HeadlessResult> {
  const db = createDb(headlessDriver(n))
  // Las migraciones las hace siempre la app: si se ha actualizado y aún no se ha abierto, se espera a ella.
  const schema = await db.query<{ version: number }>('SELECT version FROM schema_version').catch(() => [])
  if (schema[0]?.version !== SCHEMA_VERSION) return { applied: 0, skipped: 0, sent: 0, state: 'sin-cuaderno' }
  const device = await new Store(db, 'pending').getMeta('device_id')
  if (!device) return { applied: 0, skipped: 0, sent: 0, state: 'sin-cuaderno' }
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
  if (!backend || !passphrase) return { ...done, sent: 0, state: 'sin-sincronizar' }
  const token = async (force = false) => {
    const out = JSON.parse(n.token(force)) as { token?: string; error?: string; code?: string }
    if (out.token) return out.token
    throw new RemoteError(out.code === 'red' ? 'red' : 'auth', out.error ?? 'Sin permiso de Google')
  }
  // En desarrollo, la nube falsa de `npm run dev` (la página se sirve desde Vite).
  // Sin pantalla nunca se empieza una carpeta: si no está, se espera a la app, que lo dice (020).
  const remote = backend === 'dev' ? devRemote() : googleDriveRemote(token, 'Google Drive', () => false)
  const author = (await store.getMeta('author')) ?? undefined
  const pushed = await pushInBackground({ store, remote, passphrase, app: __APP_VERSION__, author })
  return { ...done, sent: pushed.sent, state: pushed.waiting ? 'archivos' : 'ok' }
}

if (native) {
  run(native).then(
    (r) => native.finish(JSON.stringify(r)),
    (e: unknown) => {
      const retry = e instanceof RemoteError && (e.code === 'red' || e.code === 'otro')
      native.finish(JSON.stringify({ ...done, sent: 0, state: retry ? 'retry' : 'error', error: String((e as Error)?.message ?? e) } satisfies HeadlessResult))
    },
  )
}
