import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { capacitorDriver } from '../store/db/capacitorDriver'
import { createDb } from '../store/db/createDb'
import type { Db } from '../store/db/types'
import { capacitorFileStore, type FileStore } from '../store/files'
import { migrate } from '../store/migrate'
import { Store } from '../store/records'
import type { RecordType } from '../domain/types'
import { SyncService, withRemoteFiles, type SyncStatus } from '../sync/service'
import { markDemoStore } from './reminders/childSlot'

/**
 * Qué cuaderno está abierto. `real` es el de la familia; `prueba` es un cuaderno aparte, con su
 * propia base de datos y carpeta de fotos, para probar la app sin tocar los datos reales (D13).
 */
export type Notebook = 'real' | 'prueba'

export interface Services {
  notebook: Notebook
  store: Store
  files: FileStore & { clearAll(): Promise<void> }
  /** Sincronización con la carpeta de Drive (D39). Solo en el cuaderno real. */
  sync: SyncService | null
}

const NOTEBOOK_KEY = 'cuaderno.notebook'

/** El cuaderno que estaba abierto la última vez (si no se sabe, siempre el real). */
export function lastNotebook(): Notebook {
  try {
    return localStorage.getItem(NOTEBOOK_KEY) === 'prueba' ? 'prueba' : 'real'
  } catch {
    return 'real'
  }
}

export function rememberNotebook(n: Notebook) {
  try {
    localStorage.setItem(NOTEBOOK_KEY, n)
  } catch {
    // Sin almacenamiento: la próxima vez se abrirá el real, que es lo seguro.
  }
}

const ServicesContext = createContext<Services | null>(null)

/** Las herramientas de prueba (`window.__demo`, encargo 001): en desarrollo y en la compilación `perf`, nunca en la de la familia. */
export const DEV_TOOLS = import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === '1'

/**
 * Un estado forzado con `__demo.state(…)`, para pintar cualquier pantalla cargando, con error o sin conexión sin
 * esperar a que pase. Solo con las herramientas: en la compilación de la familia `forceState` no hace nada.
 */
export type ForcedState = 'cargando' | 'error' | 'sin-conexion' | null
let forced: ForcedState = null
const forcedListeners = new Set<() => void>()
export function forceState(s: ForcedState) {
  if (!DEV_TOOLS || forced === s) return
  forced = s
  for (const l of forcedListeners) l()
}
const subscribeForced = (l: () => void) => {
  forcedListeners.add(l)
  return () => void forcedListeners.delete(l)
}
const useForced = () => useSyncExternalStore(subscribeForced, () => forced, () => null)
const ForcingContext = createContext(false)
/**
 * Dentro, `useLive` obedece a `__demo.state('cargando' | 'error')`; fuera, nunca. La app la pone alrededor de las
 * pantallas, no de la lectura de la niña: forzarla dejaría la app entera en blanco en vez de cada pantalla cargando.
 */
export function LiveForcing({ children }: { children: ReactNode }) {
  return <ForcingContext.Provider value={true}>{children}</ForcingContext.Provider>
}
const FORCED_ERROR = new Error('Error forzado con __demo.state')

/**
 * Un estado de la sincronización pintado con `__demo.sync(…)` (026, D112), para ver Hoy en cada uno sin esperar a que
 * pase. `sin-conexion` es también el de `__demo.state('sin-conexion')`.
 */
export type ForcedSync = 'al-dia' | 'poniendose' | 'enviando' | 'sin-conexion' | 'reconectar' | 'revisar'
let forcedSync: ForcedSync | null = null
export function forceSync(s: ForcedSync | null) {
  if (!DEV_TOOLS || forcedSync === s) return
  forcedSync = s
  for (const l of forcedListeners) l()
}
const useForcedSync = () => useSyncExternalStore(subscribeForced, () => forcedSync, () => null)

const FORCED_SYNC: Record<ForcedSync, Partial<SyncStatus>> = {
  'al-dia': {},
  poniendose: { running: true, checking: true },
  enviando: { unsent: true },
  'sin-conexion': { error: { code: 'red', message: 'Sin conexión' }, unsent: true },
  reconectar: { error: { code: 'caducado', message: 'Hay que volver a conectar con Google' }, unsent: true },
  revisar: { error: { code: 'lleno', message: 'Google Drive está lleno' }, unsent: true },
}

/** La sincronización tal como se ve en un estado forzado; sin red, lo de este móvil aún no ha salido y la última vuelta fue hace 2 horas. */
function forcedSyncService(real: SyncService | null, kind: ForcedSync): SyncService {
  const status: SyncStatus = {
    backend: 'google',
    account: null,
    running: false,
    progress: null,
    lastAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    error: null,
    last: null,
    unsent: false,
    checking: false,
    peers: {},
    ...FORCED_SYNC[kind],
  }
  return new Proxy((real ?? {}) as SyncService, {
    get(t, k) {
      if (k === 'getStatus') return () => status
      if (k === 'subscribe') return () => () => undefined
      const v: unknown = Reflect.get(t, k)
      return typeof v === 'function' ? v.bind(t) : (v ?? (() => undefined))
    },
  })
}

/** Cuántas veces ha cambiado cada tipo desde que se abrió el cuaderno; `'*'`, cualquier cambio. */
type Changes = Map<RecordType | 'file' | '*', number>
const ChangesContext = createContext<{ store: Store; changes: Changes } | null>(null)

export function ServicesProvider({ value, children }: { value: Services; children: ReactNode }) {
  // Una sola suscripción al almacén que cuenta los cambios por tipo, también los que llegan mientras una
  // pestaña está oculta bajo <Activity> (sus `useLive` no escuchan): al volver, cada una sabe si le toca.
  const f = useForced()
  const fs = useForcedSync()
  // Sin conexión forzada (__demo), o cualquier estado de la sincronización, la sincronización lo dice; el almacén es el mismo.
  const kind = fs ?? (f === 'sin-conexion' ? 'sin-conexion' : null)
  const shown = useMemo(() => (DEV_TOOLS && kind ? { ...value, sync: forcedSyncService(value.sync, kind) } : value), [value, kind])
  const [counter, setCounter] = useState(() => ({ store: value.store, changes: new Map() as Changes }))
  if (counter.store !== value.store) setCounter({ store: value.store, changes: new Map() })
  // De layout para que esté puesta antes de que lean los efectos pasivos de los hijos.
  useLayoutEffect(
    () =>
      counter.store.subscribe((changed) => {
        const { changes } = counter
        for (const t of changed) changes.set(t, (changes.get(t) ?? 0) + 1)
        changes.set('*', (changes.get('*') ?? 0) + 1)
      }),
    [counter],
  )
  return (
    <ServicesContext.Provider value={shown}>
      <ChangesContext.Provider value={counter}>{children}</ChangesContext.Provider>
    </ServicesContext.Provider>
  )
}

export function useServices(): Services {
  const s = useContext(ServicesContext)
  if (!s) throw new Error('Servicios no disponibles')
  return s
}

const randomDeviceId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 8)

const booting = new Map<Notebook, Promise<Services>>()
/** El último cuaderno pedido: solo se cierra el otro. */
let wanted: Notebook = 'real'

/** Arranque único por cuaderno (React en modo estricto monta los efectos dos veces en desarrollo). */
export function bootstrap(notebook: Notebook = 'real'): Promise<Services> {
  wanted = notebook
  void closeOther(notebook === 'real' ? 'prueba' : 'real')
  let p = booting.get(notebook)
  if (!p) {
    p = start(notebook).catch((e) => {
      booting.delete(notebook)
      throw e
    })
    booting.set(notebook, p)
  }
  return p
}

/** En la web, el cuaderno que se deja se guarda y se suelta, para poder abrirlo en otra pestaña. En Android no hace falta. */
async function closeOther(notebook: Notebook): Promise<void> {
  const opened = booting.get(notebook)
  const sv = await opened?.catch(() => undefined)
  if (!sv?.store.db.close) return
  await sv.sync?.settle()
  if (wanted === notebook || booting.get(notebook) !== opened) return
  booting.delete(notebook)
  await sv.store.db.close().catch((e: unknown) => {
    console.error(e)
    // No se ha podido guardar (sin espacio): sigue abierto aquí, con lo apuntado, para cuando se vuelva a él.
    if (!booting.has(notebook)) booting.set(notebook, opened!)
  })
}

async function start(notebook: Notebook): Promise<Services> {
  const db = createDb(await capacitorDriver(notebook === 'real' ? 'cuaderno' : 'cuaderno-prueba'))
  try {
    return await openServices(notebook, db)
  } catch (e) {
    await db.close?.().catch(() => undefined)
    throw e
  }
}

async function openServices(notebook: Notebook, db: Db): Promise<Services> {
  await migrate(db)
  const bare = new Store(db, 'pending')
  let device = await bare.getMeta('device_id')
  if (!device) {
    device = randomDeviceId()
    await bare.setMeta('device_id', device)
  }
  const store = new Store(db, device)
  await store.init()
  if (notebook === 'prueba') {
    markDemoStore(store)
    return { notebook, store, files: capacitorFileStore('prueba/'), sync: null }
  }
  const raw = capacitorFileStore('')
  const sync = new SyncService(store, raw)
  await sync.init()
  // Lo que no está en este móvil (en el iPhone, los originales) se trae de Drive al abrirlo.
  return { notebook, store, files: withRemoteFiles(raw, () => sync), sync }
}

/**
 * Ejecuta una consulta y la repite cuando cambian registros de los tipos indicados.
 * Mantiene el último resultado mientras recarga (sin parpadeos). En una pestaña oculta bajo <Activity> no
 * escucha nada; al volver a mostrarse, solo repite la consulta si alguno de sus tipos cambió mientras tanto.
 */
export function useLive<T>(
  fn: (s: Services) => Promise<T>,
  deps: unknown[],
  types: (RecordType | 'file')[] | 'all',
): { data: T | undefined; loading: boolean; error: unknown } {
  const services = useServices()
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: unknown }>({
    data: undefined,
    loading: true,
    error: null,
  })
  const [version, setVersion] = useState(0)
  const counter = useContext(ChangesContext)
  // Las dependencias del último montaje del efecto, y con cuáles y con qué cuenta de cambios de sus tipos
  // se hizo la última lectura que llegó.
  const mounted = useRef<unknown[] | null>(null)
  const f = useForced()
  const forcible = useContext(ForcingContext)
  const read = useRef<{ deps: unknown[]; seen: number[] } | null>(null)

  useEffect(() => {
    return services.store.subscribe((changed) => {
      if (types === 'all' || types.some((t) => changed.has(t))) setVersion((v) => v + 1)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la suscripción depende de qué tipos se miran, no de la lista nueva de cada render
  }, [services, types === 'all' ? 'all' : types.join(',')])

  useEffect(() => {
    const watched = types === 'all' ? (['*'] as const) : types
    const key = [services, version, watched.join(','), ...deps]
    const seen = watched.map((t) => (counter?.store === services.store ? counter.changes.get(t) ?? 0 : NaN))
    // Bajo <Activity>, al volver a mostrarse el efecto se monta otra vez con las mismas dependencias: si ya
    // se leyó con ellas y nada suyo ha cambiado desde entonces, lo que hay sigue valiendo. (Si las
    // dependencias cambiaron y volvieron, como al cerrar y abrir una hoja, se lee de nuevo.)
    const remount = sameDeps(mounted.current, key)
    mounted.current = key
    const last = read.current
    if (remount && last && sameDeps(last.deps, key) && last.seen.every((n, i) => n === seen[i])) return
    let cancelled = false
    setState((s) => ({ ...s, loading: true }))
    fn(services).then(
      (data) => {
        if (cancelled) return
        read.current = { deps: key, seen }
        setState({ data, loading: false, error: null })
      },
      (error) => {
        console.error(error)
        if (!cancelled) setState((s) => ({ ...s, loading: false, error }))
      },
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- las dependencias las da quien llama (deps), como en useMemo; fn es nueva en cada render
  }, [services, version, ...deps])

  if (DEV_TOOLS && forcible && f === 'cargando') return { data: undefined, loading: true, error: null }
  if (DEV_TOOLS && forcible && f === 'error') return { data: undefined, loading: false, error: FORCED_ERROR }
  return state
}

/**
 * Como `useLive`, pero si no se puede leer y no hay nada leído de antes, la pantalla lo dice (`ErrorBoundary`): vacía daría
 * por cierto que no hay nada apuntado (028).
 */
export function useLiveOrFail<T>(fn: (s: Services) => Promise<T>, deps: unknown[], types: (RecordType | 'file')[] | 'all') {
  const live = useLive(fn, deps, types)
  if (live.error && live.data === undefined) throw live.error
  return live
}

const sameDeps = (a: unknown[] | null, b: unknown[]) => !!a && a.length === b.length && a.every((d, i) => Object.is(d, b[i]))
