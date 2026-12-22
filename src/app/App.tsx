import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { appUpdater } from '../update/useUpdate'
import { updaterAvailable } from '../native/updater'
import { keepWidgetCaughtUp, sleepWidgetAvailable } from '../native/sleepWidget'
import { FeedbackProvider, useFeedback } from '../ui/feedback'
import { ChildProvider, META_ACTIVE_CHILD, useChildrenLive } from './child'
import { Onboarding } from './screens/Onboarding'
import { RouterProvider, useNav, type Place } from './router'
import { ROUTES } from './routes'
import { launchPlace, savePlace } from './resume'
import { useChildSlot } from './childStorage'
import { bootstrap, lastNotebook, LiveForcing, rememberNotebook, ServicesProvider, useLive, useServices, type Notebook, type Services } from './services'
import { Shell } from './Shell'
import { AssistantProvider } from './assistant/AssistantContext'
import { applyNativeChrome } from '../native/chrome'
import { DEMO, DEMO_DATA_VERSION, META_DEMO_DATA, NotebookContext, type DemoStage, type NotebookControl } from './notebook'
import { seedDemo } from './demo/demoData'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import type { SeedOptions } from '../dev/seed'
import { googleReturnPath } from '../sync/auth'
import { NotebookOpenError, notebookFree } from '../store/db/notebookLock'

/**
 * Vacía el cuaderno de prueba (D13): registros y archivos, de verdad. Es el único borrado físico de la app
 * (`.claude/rules/datos-sagrados.md`); lo usan «rehacer» en Ajustes y `__seed(días, { reset: true })` en
 * desarrollo. Con el cuaderno real se niega.
 */
export async function emptyNotebook(services: Services) {
  if (services.notebook !== 'prueba') throw new Error('Solo se vacía el cuaderno de prueba')
  // Cada orden en su línea: en Android, de varias en la misma solo se hace la primera.
  await services.store.db.exec('DELETE FROM records;\nDELETE FROM files;')
  await services.files.clearAll()
}

export function App() {
  const [notebook, setNotebook] = useState<Notebook>(lastNotebook)
  const [services, setServices] = useState<Services | null>(null)
  const [error, setError] = useState<unknown>(null)
  // Sube con «Volver a probar».
  const [attempt, setAttempt] = useState(0)
  // Cambia al vaciar el cuaderno de prueba para volver a montar todo desde cero.
  const [generation, setGeneration] = useState(0)
  // Lo que `__demo` necesita en cada momento (los servicios abiertos y cómo rehacer el cuaderno de prueba).
  const currentServices = useRef<Services | null>(null)
  const resetRef = useRef<(stage: DemoStage) => Promise<void>>(async () => undefined)

  useEffect(() => {
    let cancelled = false
    let stopCatchUp: (() => void) | undefined
    let tidying: ReturnType<typeof setTimeout> | undefined
    setServices(null)
    const opening = bootstrap(notebook)
    opening.then((sv) => {
      if (cancelled) return
      setServices(sv)
      sv.sync?.start()
      // Con la sincronización conectada, el widget se pone al día con la app cerrada (D110). Solo el cuaderno real.
      if (sv.sync && sleepWidgetAvailable()) stopCatchUp = keepWidgetCaughtUp(sv.sync)
      // ¿Hay una versión nueva en GitHub? Solo en Android, como mucho una vez al día y si no lo han apagado (021, D107).
      if (updaterAvailable()) void appUpdater().checkIfDue()
      // Orden de archivos (D36), sin hacer esperar al arranque.
      tidying = setTimeout(() => void import('./storage/storage').then((m) => m.tidyFiles(sv.store, sv.files)).catch((e) => console.error(e)), 4000)
      // Solo en desarrollo: datos de ejemplo desde la consola (await __seed(), __seed(730, { reset: true, noSleep: true })).
      // Pruebas de la versión web con Google real (VITE_DEBUG_SERVICES en .env.web.local, nunca al publicar).
      if (import.meta.env.VITE_DEBUG_SERVICES === '1') Object.assign(window, { __services: sv })
      // Las herramientas de prueba (window.__demo, encargo 001): en desarrollo y en la compilación `perf`.
      if (import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === '1')
        void import('../dev/demo').then((m) =>
          m.installDemo({ services: () => currentServices.current, resetDemo: (stage) => resetRef.current(stage), nav: () => demoNav }),
        )
      if (import.meta.env.DEV)
        void import('../dev/seed').then((m) =>
          Object.assign(window, {
            __seed: async (days?: number, opts?: SeedOptions) => {
              const id = await m.seed(sv, () => emptyNotebook(sv), days, opts)
              // Vaciado y vuelto a llenar: se monta todo de nuevo desde Hoy, como al rehacerlo en Ajustes.
              if (opts?.reset) {
                history.replaceState(null, '', '#/')
                setGeneration((g) => g + 1)
              }
              return id
            },
            __services: sv,
          }),
        )
    }, (e) => {
      console.error(e)
      if (!cancelled) setError(e)
    })
    return () => {
      cancelled = true
      stopCatchUp?.()
      clearTimeout(tidying)
      void opening.then((sv) => sv.sync?.stop(), () => undefined)
    }
  }, [notebook, attempt])

  useEffect(() => {
    void applyNativeChrome()
  }, [])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-demo', notebook === 'prueba')
  }, [notebook])

  const switchTo = useCallback((n: Notebook) => {
    rememberNotebook(n)
    // Al cambiar de cuaderno se empieza siempre desde Hoy.
    history.replaceState(null, '', '#/')
    setError(null)
    setNotebook(n)
  }, [])

  const resetDemo = useCallback(async (stage: DemoStage = 'nacida') => {
    if (notebook !== 'prueba' || !services) return
    await emptyNotebook(services)
    seeding.delete(services.store)
    nextStage = stage
    history.replaceState(null, '', '#/')
    setGeneration((g) => g + 1)
  }, [notebook, services])
  useEffect(() => {
    currentServices.current = services
    resetRef.current = resetDemo
  }, [services, resetDemo])

  // Abierto en otra pestaña: en cuanto lo suelte y esta se esté viendo, se abre solo. Si no llega a avisar, queda el botón.
  useEffect(() => {
    if (!(error instanceof NotebookOpenError)) return
    const wait = new AbortController()
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setError(null)
      setAttempt((n) => n + 1)
    }
    notebookFree(error.notebook, wait.signal).then(
      () => {
        if (wait.signal.aborted) return
        document.addEventListener('visibilitychange', onVisible, { signal: wait.signal })
        onVisible()
      },
      (e: unknown) => {
        if (!wait.signal.aborted) console.error(e)
      },
    )
    return () => wait.abort()
  }, [error])

  if (error) {
    const elsewhere = error instanceof NotebookOpenError
    const retry = () => {
      setError(null)
      setAttempt((n) => n + 1)
    }
    return (
      <div className="center-fill">
        <div>
          {elsewhere ? (
            <>
              <p className="empty__title">Abierto en otra pestaña</p>
              <button className="btn btn--primary" onClick={retry}>
                Volver a probar
              </button>
            </>
          ) : (
            <>
              <p className="empty__title">No se ha podido abrir el cuaderno</p>
              <p className="muted">Vuestros datos no se han tocado. Cerrad la app y volved a abrirla.</p>
              <p className="faint">Detalle: {String((error as Error)?.message ?? error)}</p>
            </>
          )}
          {notebook === 'prueba' && (
            <button className={elsewhere ? 'btn btn--ghost' : 'btn btn--primary'} onClick={() => switchTo('real')}>
              Volver al cuaderno real
            </button>
          )}
        </div>
      </div>
    )
  }
  if (!services || services.notebook !== notebook) return <div className="center-fill" aria-busy="true" />

  const control: NotebookControl = { notebook, switchTo, resetDemo }
  return (
    <NotebookContext.Provider value={control}>
      <ServicesProvider value={services}>
        <FeedbackProvider>
          {notebook === 'prueba' && <DemoBanner key={generation} onExit={() => switchTo('real')} onRefresh={() => resetDemo('nacida')} />}
          <ErrorBoundary>
            <Root key={`${notebook}-${generation}`} />
          </ErrorBoundary>
        </FeedbackProvider>
      </ServicesProvider>
    </NotebookContext.Provider>
  )
}

/** Franja del cuaderno de prueba. Si sus datos de ejemplo son de una versión anterior, ofrece los nuevos. */
function DemoBanner({ onExit, onRefresh }: { onExit: () => void; onRefresh: () => Promise<void> }) {
  const { confirm } = useFeedback()
  // Se vuelve a mirar cada vez que cambian sus datos (al regenerarlo, deja de ofrecerse).
  const { data: outdated } = useLive(async ({ store }) => Number((await store.getMeta(META_DEMO_DATA)) ?? 0) < DEMO_DATA_VERSION, [], ['child', 'file'])
  async function refresh() {
    const ok = await confirm({ title: '¿Poner los datos de ejemplo nuevos?', text: 'El cuaderno de prueba se vacía y se vuelve a llenar. El real no se toca.', confirm: 'Poner los nuevos' })
    if (ok) await onRefresh()
  }
  return (
    <div className="demo-banner">
      <span className="demo-banner__text" role="status">
        Cuaderno de prueba
      </span>
      {outdated && (
        <button className="demo-banner__exit" onClick={() => void refresh()}>
          Actualizar ejemplo
        </button>
      )}
      <button className="demo-banner__exit" onClick={onExit}>
        Volver al real
      </button>
    </div>
  )
}

function Root() {
  // Una sola lectura nueva del niño cuando acaba de sembrarse el cuaderno de prueba (encargo 009, P2): Hoy no
  // depende de que el aviso del almacén le llegue a `useChildrenLive`. Con la `key`, `RootBody` vuelve a leer.
  const [reads, setReads] = useState(0)
  const onSeeded = useCallback(() => setReads((r) => (r < 1 ? r + 1 : r)), [])
  return <RootBody key={reads} onSeeded={onSeeded} />
}

function RootBody({ onSeeded }: { onSeeded: () => void }) {
  const { notebook, store } = useServices()
  // Sube al cambiar de niño: la clave de `meta` no avisa al almacén, así que se vuelve a leer con ella.
  const [switches, setSwitches] = useState(0)
  const { data, loading, error } = useChildrenLive(switches)
  const children = data?.children
  const switchTo = useCallback(
    (id: string) => {
      void store.setMeta(META_ACTIVE_CHILD, id).then(
        () => {
          // Como al cambiar de cuaderno: se empieza desde Hoy. La `key` de abajo monta todo de nuevo con el otro niño,
          // sin pantallas, hojas ni cachés del anterior.
          history.replaceState(null, '', '#/')
          setSwitches((n) => n + 1)
        },
        (e: unknown) => console.error(e),
      )
    },
    [store],
  )
  const siblings = useMemo(() => ({ children: children ?? [], switchTo }), [children, switchTo])
  const child = data === undefined ? undefined : data.active
  if (loading && child === undefined) return <div className="center-fill" aria-busy="true" />
  // Si no se ha podido leer, nunca se ofrece empezar de cero: el cuaderno puede existir.
  if (child === undefined && error) return <ReadError />
  if (!child) return notebook === 'prueba' ? <DemoSeeder onSeeded={onSeeded} /> : <Onboarding />
  return (
    <ChildProvider key={child.id} child={child} siblings={siblings}>
      {/* El asistente (005): sus ajustes de este aparato, para la tortuga de cada pantalla. Solo lee `settings.ts`. */}
      <AssistantProvider>
        <ResumingRouter>
          <LiveForcing>
            <Shell />
          </LiveForcing>
          {(import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === '1') && <DemoNavBridge />}
        </ResumingRouter>
      </AssistantProvider>
    </ChildProvider>
  )
}

/** El enrutador, para `__demo.open` (solo con las herramientas de prueba). */
type Nav = ReturnType<typeof useNav>
let demoNav: Nav | null = null
function DemoNavBridge() {
  const nav = useNav()
  useEffect(() => {
    demoNav = nav
    return () => {
      if (demoNav === nav) demoNav = null
    }
  }, [nav])
  return null
}

/**
 * El enrutador de la app, que vuelve donde se estaba al abrirla antes de 2 horas y guarda dónde está
 * (`resume.ts`). Espera a saberlo (una lectura) para que la pantalla restaurada esté desde el primer pintado.
 */
export function ResumingRouter({ children }: { children: ReactNode }) {
  const { notebook, store } = useServices()
  // De qué niño es el sitio guardado (017): la `key` de `ChildProvider` monta esto de nuevo al cambiar.
  const slot = useChildSlot()
  const [restore, setRestore] = useState<Place | null | undefined>(undefined)
  // Se pregunta una vez por montaje: `launchPlace` solo responde la primera vez en cada arranque, y en
  // desarrollo React monta los efectos dos veces (la segunda vería el arranque ya gastado).
  const asked = useRef(false)
  useEffect(() => {
    if (asked.current) return
    asked.current = true
    void launchPlace(notebook, ROUTES, store, window.location.hash, slot, googleReturnPath()).then(setRestore, (e) => {
      console.error(e)
      setRestore(null)
    })
  }, [notebook, store, slot])
  const [onPlace] = useState(() => (p: Place) => savePlace(notebook, p, Date.now(), slot))
  // Al irse este enrutador (otro niño, otro cuaderno), se va con él un «Ver» que aún siga a la vista.
  const { dropOpener } = useFeedback()
  useEffect(() => dropOpener, [dropOpener])
  if (restore === undefined) return <div className="center-fill" aria-busy="true" />
  return (
    <RouterProvider restore={restore} onPlace={onPlace}>
      {children}
    </RouterProvider>
  )
}

function ReadError() {
  return (
    <div className="center-fill">
      <div>
        <p className="empty__title">No se ha podido leer el cuaderno</p>
        <p className="muted">Vuestros datos no se han tocado.</p>
        <button className="btn btn--primary" onClick={() => location.reload()}>
          Reintentar
        </button>
      </div>
    </div>
  )
}

/** El cuaderno de prueba se llena solo la primera vez (y tras vaciarlo). */
const seeding = new WeakMap<object, Promise<unknown>>()
let nextStage: DemoStage = 'nacida'

function DemoSeeder({ onSeeded }: { onSeeded: () => void }) {
  const { store, files } = useServices()
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    // Una sola vez por almacén, aunque React monte el efecto dos veces.
    let p = seeding.get(store)
    if (!p) {
      p = seedDemo(store, { ...DEMO, stage: nextStage }, files)
      nextStage = 'nacida'
      seeding.set(store, p)
    }
    // Solo en desarrollo y en la compilación `perf`: cuánto tarda la siembra y a qué ritmo van los archivos (H17 de la
    // entrega del 009 mide en el móvil de pruebas si «Preparando…» es una siembra lenta o un aviso que no llega).
    const stop = import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === '1' ? logSeeding(store) : null
    let gone = false
    p.then(
      () => {
        stop?.(true)
        // Si Hoy ya está (el aviso llegó antes), no se vuelve a montar nada.
        if (!gone) onSeeded()
      },
      (e) => {
        stop?.(false)
        console.error(e)
        seeding.delete(store)
        setError(e)
      },
    )
    return () => {
      gone = true
      stop?.(null)
    }
  }, [store, files, onSeeded])
  return (
    <div className="center-fill" aria-busy={!error}>
      <p className="muted">{error ? 'No se han podido crear los datos de ejemplo.' : 'Preparando el cuaderno de prueba…'}</p>
    </div>
  )
}

/**
 * Registro en consola del progreso de la siembra (archivos escritos y milisegundos). Devuelve cómo cerrarlo.
 * `addFile` no avisa al almacén, así que se cuentan las filas de `files` cada 2 s, con una sola lectura a la vez:
 * si la base está ocupada con la transacción final, esa lectura espera detrás de ella (y `createDb` la cancela,
 * con un error en consola, pasados 20 s), pero no se acumulan más.
 */
function logSeeding(store: Services['store']) {
  const t0 = performance.now()
  let files = 0
  let closed = false
  console.debug('[siembra] empieza')
  let asking = false
  const timer = setInterval(() => {
    if (asking) return
    asking = true
    store.db.query<{ n: number }>('SELECT COUNT(*) AS n FROM files').then(
      (rows) => {
        asking = false
        const n = Number(rows[0]?.n ?? 0)
        if (closed || n === files) return
        files = n
        console.debug(`[siembra] ${n} archivos, ${Math.round(performance.now() - t0)} ms`)
      },
      () => {
        asking = false
      },
    )
  }, 2000)
  let told = false
  return (ok: boolean | null) => {
    closed = true
    clearInterval(timer)
    // El efecto se monta dos veces en desarrollo: solo cuenta el final de la que sigue viva.
    if (ok === null || told || files === 0) return
    told = true
    console.debug(`[siembra] ${ok ? 'acabada' : 'fallida'} en ${Math.round(performance.now() - t0)} ms (${files} archivos vistos)`)
  }
}
