import { createContext, startTransition, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { handleBack, hasBackHandlers } from '../ui/back'
import type { Path } from '../domain/paths'

export { matchPath } from '../domain/paths'

/**
 * Navegación propia, pensada para móvil:
 * - 4 pestañas raíz que se mantienen montadas (conservan su scroll y estado; las ocultas, en pausa con <Activity>);
 * - pantallas apiladas encima, que también se mantienen debajo al abrir otra;
 * - botón atrás de Android: cierra hojas → vuelve en la pila → vuelve a Hoy → minimiza.
 * Usa el hash (#/ruta) y el historial del navegador para que el «atrás» funcione igual en web.
 */

export type Tab = 'hoy' | 'diario' | 'recuerdos' | 'ella'
export const TABS: Tab[] = ['hoy', 'diario', 'recuerdos', 'ella']

export interface StackEntry {
  key: number
  path: string
  /** Llegó deslizando a los lados desde la anterior (`next`) o la siguiente (`prev`): entra por ese lado. */
  enter?: SwipeDir
  /** Desde dónde entra (px), pegada a la que sale, si llegó deslizando (D63). */
  enterFrom?: number
  /** Sustituyó a la de antes en el sitio (`replace` sin dirección): aparece ahí, sin entrar por el lado (D63). */
  inPlace?: boolean
  /** La puso «volver donde se estaba» al abrir la app: ya estaba ahí, no sube (`resume.ts`). */
  restored?: boolean
}

/**
 * El último cambio de navegación, para animarlo: abrir sube desde abajo y volver la baja (D83, `sheetDrag.ts`);
 * cambiar de pestaña es un fundido.
 */
export type NavChange = { kind: 'push' } | { kind: 'back' } | { kind: 'tab' } | { kind: 'replace' } | null

/** El gesto deja aquí desde dónde debe entrar lo siguiente; `replace` lo recoge. */
let nextEnterFrom: number | undefined
export function setNextEnterFrom(px: number) {
  nextEnterFrom = px
}

export type SwipeDir = 'prev' | 'next'

interface Nav {
  /** La pestaña y la pila en este momento, para leerlas al tocar algo (no repintan: ver `useNavState`). */
  readonly tab: Tab
  readonly stack: StackEntry[]
  /** Abre una pantalla: sube desde abajo (D83). */
  push(path: Path): void
  replace(path: Path, enter?: SwipeDir): void
  back(): void
  setTab(tab: Tab): void
}

interface NavState {
  tab: Tab
  stack: StackEntry[]
  change: NavChange
}

const NavContext = createContext<Nav | null>(null)
const NavStateContext = createContext<NavState | null>(null)

/**
 * Para navegar. Es siempre el mismo objeto: cambiar de pestaña o abrir una pantalla no repinta lo que
 * navega (en el Diario bajado, miles de filas), ni lo que espera oculto bajo <Activity>.
 */
export function useNav(): Nav {
  const n = useContext(NavContext)
  if (!n) throw new Error('Fuera del enrutador')
  return n
}

/** La pestaña y la pila tal como se pintan, con un repintado en cada cambio: es para el armazón. */
export function useNavState(): NavState {
  const n = useContext(NavStateContext)
  if (!n) throw new Error('Fuera del enrutador')
  return n
}

let nextKey = 1

/**
 * Abre lo que llega de fuera (un aviso): si lo único abierto es lo que restauró «volver donde se estaba», lo
 * sustituye, para que un «atrás» lleve a la pestaña y no a una pantalla que la familia no abrió.
 */
export function openPathFromOutside(nav: Nav, path: Path) {
  if (nav.stack.length === 1 && nav.stack[0].restored) nav.replace(path)
  else nav.push(path)
}

function tabFromHash(): Tab {
  const h = window.location.hash.replace(/^#\//, '').split('/')[0]
  return (TABS as string[]).includes(h) ? (h as Tab) : 'hoy'
}

/** Dónde está la app: la pestaña y la pantalla de encima. */
export interface Place {
  tab: Tab
  path: Path | null
}

/**
 * `restore`: dónde abrir (la pestaña y, encima, una pantalla), si se vuelve donde se estaba. `onPlace`: se
 * llama al navegar y al dejar la app, para guardarlo.
 */
export function RouterProvider({ children, restore, onPlace }: { children: ReactNode; restore?: Place | null; onPlace?: (p: Place) => void }) {
  const [tab, setTabState] = useState<Tab>(() => restore?.tab ?? tabFromHash())
  // La restaurada está desde el primer pintado, en su sitio (`inPlace`, sin subir): la app «ya estaba ahí».
  const [stack, setStack] = useState<StackEntry[]>(() => (restore?.path ? [{ key: nextKey++, path: restore.path, inPlace: true, restored: true }] : []))
  // La pila tal como está escrita en el historial. Va por delante de lo pintado: `push` pinta en una
  // transición, y lo que llegue antes de que React confirme (otro toque, «atrás») ya la ve.
  const stackRef = useRef(stack)
  // La pestaña, al momento (la cambia `setTab`).
  const tabRef = useRef(tab)
  // El siguiente `popstate` lo ha pedido la app (la cruz, el gesto, el atrás de Android): ya se ha preguntado.
  const goingBack = useRef(false)
  const [change, setChange] = useState<NavChange>(null)

  // El historial del arranque se escribe una vez (en desarrollo, React monta los efectos dos veces).
  const booted = useRef(false)

  useEffect(() => {
    if (!booted.current) {
      booted.current = true
      // Al arrancar se descarta cualquier pila antigua: siempre se empieza en una pestaña…
      window.history.replaceState({ depth: 0 }, '', `#/${tabRef.current}`)
      // …y, si se vuelve donde se estaba, su pantalla va encima en el mismo paso: si fuera después (en un
      // efecto de un hijo), este `replaceState` la pisaría y un «atrás» cerraría dos pantallas.
      const restored = stackRef.current[0]
      if (restored) window.history.pushState({ depth: 1 }, '', `#${restored.path}`)
    }
    // El final de un gesto (o del botón atrás) se confirma ya, sin transición: la pantalla de debajo vuelve
    // a su sitio cuando se suelta el dedo.
    const onPop = (e: PopStateEvent) => {
      const depth = typeof e.state?.depth === 'number' ? e.state.depth : 0
      const asked = goingBack.current
      goingBack.current = false
      const { length } = stackRef.current
      // «Adelante» no abre nada: se vuelve a donde está la pila, o el siguiente volver se gastaría en el historial.
      if (depth > length) return window.history.go(length - depth)
      // El atrás del navegador, con algo abierto o a medio escribir: se deshace y lo atiende eso, como el de Android.
      if (depth < length && !asked && hasBackHandlers()) {
        for (let i = depth; i < length; i++) window.history.pushState({ depth: i + 1 }, '', `#${stackRef.current[i].path}`)
        handleBack()
        return
      }
      if (depth < length) {
        setChange({ kind: 'back' })
        stackRef.current = stackRef.current.slice(0, depth)
      }
      setStack((s) => (depth < s.length ? s.slice(0, depth) : s))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const push = useCallback((path: Path) => {
    // Un doble toque no abre dos veces la misma pantalla (hasta que React confirma, lo de debajo se puede tocar).
    if (stackRef.current.at(-1)?.path === path) return
    const entry: StackEntry = { key: nextKey++, path }
    stackRef.current = [...stackRef.current, entry]
    // El historial va fuera de la transición: queda escrito aunque la pintura se interrumpa.
    window.history.pushState({ depth: stackRef.current.length }, '', `#${path}`)
    // Pintar la pantalla nueva puede llevar un rato (un registro con sus fotos): en una transición, el toque
    // no se queda esperando.
    startTransition(() => {
      setStack((s) => [...s, entry])
      setChange({ kind: 'push' })
    })
  }, [])

  const replace = useCallback((path: Path, enter?: SwipeDir) => {
    const depth = stackRef.current.length
    if (depth === 0) return
    window.history.replaceState({ depth }, '', `#${path}`)
    const enterFrom = enter ? nextEnterFrom : undefined
    nextEnterFrom = undefined
    const entry: StackEntry = { key: nextKey++, path, enter, enterFrom, inPlace: !enter || undefined }
    stackRef.current = [...stackRef.current.slice(0, -1), entry]
    setStack((s) => [...s.slice(0, -1), entry])
    setChange({ kind: 'replace' })
  }, [])

  const back = useCallback(() => {
    if (stackRef.current.length === 0) return
    goingBack.current = true
    window.history.back()
  }, [])

  const setTab = useCallback((t: Tab) => {
    if (stackRef.current.length > 0) return
    window.history.replaceState({ depth: 0 }, '', `#/${t}`)
    tabRef.current = t
    setTabState(t)
    // Cambiar de pestaña es un fundido (encargo 001): ni se desliza ni nace.
    setChange({ kind: 'tab' })
  }, [])

  // Dónde está, para volver ahí (`resume.ts`): al navegar (los gestos y el botón atrás pasan por `onPop`) y
  // al dejar la app, que es desde cuando se cuentan las 2 horas.
  const place = useRef(onPlace)
  useLayoutEffect(() => {
    place.current = onPlace
  })
  const saves = !!onPlace
  useEffect(() => {
    place.current?.({ tab, path: (stack.at(-1)?.path as Path | undefined) ?? null })
  }, [tab, stack])
  useEffect(() => {
    if (!saves) return
    const leave = () => place.current?.({ tab: tabRef.current, path: (stackRef.current.at(-1)?.path as Path | undefined) ?? null })
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') leave()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', leave)
    const pause = Capacitor.isNativePlatform() ? CapApp.addListener('pause', leave) : null
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', leave)
      void pause?.then((s) => s.remove())
    }
  }, [saves])

  // Botón atrás de Android.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', () => {
      if (handleBack()) return
      if (stackRef.current.length > 0) back()
      else if (tabRef.current !== 'hoy') setTab('hoy')
      else void CapApp.minimizeApp()
    })
    return () => {
      void sub.then((s) => s.remove())
    }
  }, [setTab, back])

  const [nav] = useState<Nav>(() => ({
    get tab() {
      return tabRef.current
    },
    get stack() {
      return stackRef.current
    },
    push,
    replace,
    back,
    setTab,
  }))
  const state = useMemo<NavState>(() => ({ tab, stack, change }), [tab, stack, change])
  // Solo en desarrollo: navegar desde la consola o un script (`__nav.push` con una ruta, como `/vacunas`).
  if (import.meta.env.DEV) Object.assign(window, { __nav: nav })
  return (
    <NavContext.Provider value={nav}>
      <NavStateContext.Provider value={state}>{children}</NavStateContext.Provider>
    </NavContext.Provider>
  )
}

/**
 * Contexto de cada pantalla: sus parámetros y si es la visible. `sheet` dice si se presenta como hoja:
 * `base` sobre una pantalla, `swap` sobre otra hoja (la sustituye en el sitio, p. ej. ver → editar).
 */
interface ScreenCtx {
  params: Record<string, string>
  active: boolean
  sheet?: 'base' | 'swap'
  /** A dónde se pasa deslizando a los lados (lo declara la pantalla con `useScreenSwipe`). */
  swipe?: MutableRefObject<ScreenSwipe | null>
}

/** Lo anterior y lo siguiente de una pantalla: un registro, un mes… Sin uno de los dos, el gesto rebota. */
export interface ScreenSwipe {
  prev?: () => void
  next?: () => void
  /** Cambia algo dentro de la pantalla (una pestaña): la pantalla no se va, solo acompaña al dedo. */
  inPlace?: boolean
}

export const ScreenContext = createContext<ScreenCtx>({ params: {}, active: true })

export function useParams(): Record<string, string> {
  return useContext(ScreenContext).params
}

export function useScreenActive(): boolean {
  return useContext(ScreenContext).active
}

export function useScreenSheet(): 'base' | 'swap' | undefined {
  return useContext(ScreenContext).sheet
}

/** Deslizar a los lados en esta pantalla pasa a lo anterior o lo siguiente (SU-09). */
export function useScreenSwipe(swipe: ScreenSwipe | null) {
  const ref = useContext(ScreenContext).swipe
  useLayoutEffect(() => {
    if (!ref) return
    ref.current = swipe
    return () => {
      if (ref.current === swipe) ref.current = null
    }
  })
}
