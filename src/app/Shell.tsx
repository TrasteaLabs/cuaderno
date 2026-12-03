import { Icon } from '../ui/icons/Icon'
import { Activity, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useChild } from './child'
import { ScreenContext, TABS, useNav, useNavState, matchPath, type NavChange, type ScreenSwipe, type StackEntry, type Tab } from './router'
import { useFiles, useFileUrl } from '../ui/photos'
import { CaptureSheet } from './capture/CaptureSheet'
import { HoyScreen } from './hoy/HoyScreen'
import { DiarioScreen } from './screens/DiarioScreen'
import { RecuerdosScreen } from './screens/RecuerdosScreen'
import { ExpedienteScreen } from './expediente/ExpedienteScreen'
import { ROUTES, surfaceOf } from './routes'
import { coverIndex } from './stackCover'
import { NotFound } from './screens/NotFound'
import { CaptureContext } from './capture/context'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { useSleepShortcut } from './sleep/useSleepShortcut'
import { useSleepWidget } from './sleep/useSleepWidget'
import { SleepSheetProvider } from './sleep/SleepSheet'
import { syncSleepReminders } from './sleep/reminders'
import { useServices } from './services'
import { useReminders } from './reminders/useReminders'
import { handleBack } from '../ui/back'
import { useLayer } from '../ui/layers'
import { stackMotion, underneath, useStackGestures } from '../ui/stackGestures'
import { screenMotion } from '../ui/motion/screenMotion'
import { onExitEnd } from '../ui/presence'
import { fadeThrough } from '../ui/motion'
import { Scene } from '../ui/scene/Scene'
import { useSceneColors } from './scene/useSceneColors'
import '../ui/glass.css'
import '../ui/state-layer.css'
import { flightMotion, hasFlight, TurtleFlyer } from './assistant/TurtleFlyer'
import { to } from '../domain/paths'

const TAB_ROOTS: Record<Tab, () => ReactNode> = {
  hoy: () => <HoyScreen />,
  diario: () => <DiarioScreen />,
  recuerdos: () => <RecuerdosScreen />,
  ella: () => <ExpedienteScreen />,
}

function renderPath(path: string): { node: ReactNode; params: Record<string, string>; sheet: boolean } {
  for (const r of ROUTES) {
    const params = matchPath(r.path, path)
    if (params) return { node: r.render(), params, sheet: !!r.sheet }
  }
  return { node: <NotFound />, params: {}, sheet: false }
}

const isSheet = (path: string) => renderPath(path).sheet

/**
 * La escena de cada pantalla (encargo 001, H5): la luz de su foto en Hoy, el Diario, Recuerdos, su ficha y su perfil; la de
 * trabajo en el resto. Cada pantalla la lleva en `data-scene`, que pone su cristal (tokens.css).
 */
type SceneKind = 'photo' | 'work'
// El Diario, también con la luz de su foto (09/11/2026, tras la entrega del 002; antes era de trabajo).
const PHOTO_TABS: readonly Tab[] = ['hoy', 'diario', 'recuerdos', 'ella']
const tabScene = (tab: Tab): SceneKind => (PHOTO_TABS.includes(tab) ? 'photo' : 'work')
const pathScene = (path: string): SceneKind => (path === '/perfil' || path.startsWith('/perfil?') ? 'photo' : 'work')

/**
 * Cómo sale una pantalla que deja la pila (D61): `pop` al volver (la hoja baja, la pantalla se va a la
 * derecha); `next`/`prev` al pasar a la siguiente o la anterior deslizando (se va por el otro lado);
 * `fade` si la sustituye otra sin más.
 */
type Exit = 'pop' | 'next' | 'prev' | 'fade'
interface Leaving {
  entry: StackEntry
  index: number
  below: StackEntry | null
  exit: Exit
}

export function Shell() {
  const nav = useNavState()
  useSleepShortcut()
  useSleepWidget()
  useReminders()
  const child = useChild()
  const { store } = useServices()
  // Al abrir la app, los avisos del sueño se ponen al día (antes lo hacía el modo noche, D52).
  useEffect(() => {
    if (child.data.born !== false) void syncSleepReminders(store, child)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por niña al abrir la app
  }, [child.id])
  const [captureOpen, setCaptureOpen] = useState(false)
  const [openCapture] = useState(() => () => setCaptureOpen(true))
  // El mismo valor siempre: si cambiara en cada pintado, cambiar de pestaña repintaría todo lo que abre «+».
  const [capture] = useState(() => ({ open: () => openCapture() }))
  // Las pestañas se montan la primera vez que se visitan y ya no se desmontan. Lo visitado se deriva al
  // pintar, no en un efecto: así la pestaña nueva entra en el mismo pintado que oculta la de antes (D63).
  const [visited, setVisited] = useState<Set<Tab>>(() => new Set([nav.tab]))
  if (!visited.has(nav.tab)) setVisited(new Set(visited).add(nav.tab))
  // Dónde se quedó cada pestaña al ocultarse (ver TabRoot).
  const [scroll] = useState(() => new Map<Tab, number>())
  const hasStack = nav.stack.length > 0
  // Lo que sale de la pila se sigue pintando mientras se va. Se calcula al pintar (no en un efecto)
  // para que sea el mismo elemento y siga desde donde lo dejó el dedo.
  const [tracked, setTracked] = useState<{ stack: StackEntry[]; leaving: Leaving[] }>({ stack: nav.stack, leaving: [] })
  if (tracked.stack !== nav.stack) {
    const keys = new Set(nav.stack.map((e) => e.key))
    const out = tracked.stack
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => !keys.has(entry.key))
      .map(({ entry, index }): Leaving => ({ entry, index, below: index > 0 ? tracked.stack[index - 1] : null, exit: nav.stack[index] ? (nav.stack[index].enter ?? 'fade') : 'pop' }))
    // Con «menos animaciones» también salen, con un fundido corto (encargo 001).
    setTracked({ stack: nav.stack, leaving: [...tracked.leaving, ...out] })
  }
  const leaving = tracked.leaving
  // Debajo de una cubierta, la anterior se queda quieta bajo un velo. Debajo de una pantalla no hace falta: con el eje X
  // se apaga (D84); debajo de una hoja, la hoja lleva su velo.
  const coveredBy = (i: number) => i < nav.stack.length && surfaceOf(nav.stack[i].path) === 'cover'
  // Cada una se quita cuando termina de verdad su salida (no a un tiempo fijo, que la cortaba a medias).
  const [onExited] = useState(() => (key: StackEntry['key']) => setTracked((x) => ({ ...x, leaving: x.leaving.filter((l) => l.entry.key !== key) })))
  // La pantalla que queda debajo de las hojas de arriba se sigue viendo; de las hojas, solo la última
  // (ver → editar la sustituye en el sitio).
  let base = nav.stack.length - 1
  while (base >= 0 && isSheet(nav.stack[base].path)) base--
  // La escena es la de lo que se ve debajo de las hojas.
  const sceneColors = useSceneColors()
  const sceneKind = base >= 0 ? pathScene(nav.stack[base].path) : tabScene(nav.tab)
  // Lo que tapa una pantalla entera quieta no se pinta (014, D101): así no asoma en el hueco del eje X (Ajustes ›
  // Notificaciones dejaba ver Hoy a mitad de la entrada). Lo que sale de la pila cuenta mientras sale.
  const cover = coverIndex([
    ...nav.stack.map((e, i) => ({ index: i, opaque: surfaceOf(e.path) !== 'sheet', leaving: false })),
    ...leaving.map((l) => ({ index: l.index, opaque: surfaceOf(l.entry.path) !== 'sheet', leaving: true })),
  ])

  // Los avisos inferiores se apoyan sobre la barra de navegación solo cuando se ve.
  useEffect(() => {
    document.documentElement.style.setProperty('--snack-offset', hasStack ? '0px' : 'calc(var(--nav-h) + var(--s-2))')
  }, [hasStack])

  return (
    <CaptureContext.Provider value={capture}>
      <SleepSheetProvider>
      <div className="app">
        <Scene kind={sceneKind} colors={sceneColors} />
        {/* Las ocultas quedan en pausa (<Activity>): sin efectos ni suscripciones, con su DOM y su estado. */}
        {TABS.filter((t) => visited.has(t)).map((t) => (
          <Activity key={t} mode={t === nav.tab ? 'visible' : 'hidden'}>
            <TabRoot tab={t} active={t === nav.tab && !hasStack} covered={t === nav.tab && coveredBy(0)} buried={cover >= 0} inert={hasStack} scroll={scroll} change={nav.change} />
          </Activity>
        ))}
        {/* En una sola lista, para que lo que sale siga siendo el mismo elemento (y no se cree de nuevo). */}
        {[
          ...nav.stack.map((entry, i) => (
            <StackLayer key={entry.key} entry={entry} index={i} count={nav.stack.length} hidden={(i > base && i < nav.stack.length - 1) || i < cover} below={i > 0 ? nav.stack[i - 1] : null} covered={coveredBy(i + 1)} />
          )),
          ...leaving.map((l) => <StackLayer key={l.entry.key} entry={l.entry} index={l.index} count={-1} hidden={false} below={l.below} exit={l.exit} onExited={onExited} />),
        ]}
        {/* Siempre pintadas, debajo de lo que se abre encima: así no desaparecen de golpe, la pantalla nueva las cubre al entrar (D63). */}
        <div className="shell-bars" inert={hasStack} aria-hidden={hasStack || undefined} data-covered={coveredBy(0) || undefined} data-buried={cover >= 0 || undefined}>
          <BottomNav onCapture={openCapture} />
        </div>
        {/* La capa del viaje de la tortuga (005 P6): encima de las pantallas, vacía salvo mientras viaja. */}
        <TurtleFlyer />
      </div>
      <CaptureSheet open={captureOpen} onClose={() => setCaptureOpen(false)} />
      </SleepSheetProvider>
    </CaptureContext.Provider>
  )
}

/**
 * Una pestaña raíz. Oculta, <Activity> le pone `display: none` y el navegador olvida su scroll: se guarda
 * al ocultarse y se repone al volver, porque React limpia los efectos de layout antes de ocultarla y los
 * vuelve a montar después de enseñarla.
 */
function TabRoot({ tab, active, covered, buried, inert, scroll, change }: { tab: Tab; active: boolean; covered: boolean; buried: boolean; inert: boolean; scroll: Map<Tab, number>; change: NavChange }) {
  const ref = useRef<HTMLElement>(null)
  // Al enseñarla por un cambio de pestaña, el *fade through* de M3 (encargo 002, M4): ni se desliza ni sube.
  const changeRef = useRef(change)
  useLayoutEffect(() => {
    changeRef.current = change
  })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.scrollTop = scroll.get(tab) ?? 0
    if (changeRef.current?.kind === 'tab') fadeThrough(el)
    return () => void scroll.set(tab, el.scrollTop)
  }, [tab, scroll])
  // La pantalla es la misma de una vez a otra: al cambiar de pestaña no se vuelve a pintar entera (el
  // Diario bajado son miles de nodos); solo quien lee el contexto se entera de si está activa.
  const content = useMemo(() => TAB_ROOTS[tab](), [tab])
  return (
    <section ref={ref} className="screen" data-root="true" data-tab={tab} data-scene={tabScene(tab)} data-covered={covered || undefined} data-buried={buried || undefined} aria-hidden={inert} inert={inert}>
      <ScreenContext.Provider value={{ params: {}, active }}>
        <ErrorBoundary>{content}</ErrorBoundary>
      </ScreenContext.Provider>
    </section>
  )
}

/** A quién devuelve el foco cada pantalla en hoja al cerrarse (la que la sustituye en el sitio lo hereda). */
const sheetOpeners = new WeakMap<HTMLElement, HTMLElement | null>()

/** Una pantalla de la pila: a pantalla completa o en hoja, con sus gestos para volver. */
function StackLayer({ entry, index, count, hidden, below, exit, covered = false, onExited }: { entry: StackEntry; index: number; count: number; hidden: boolean; below: StackEntry | null; exit?: Exit; covered?: boolean; onExited?: (key: StackEntry['key']) => void }) {
  const nav = useNav()
  const ref = useRef<HTMLElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const top = index === count - 1
  const { node, params, sheet } = renderPath(entry.path)
  const swap = sheet && !!below && isSheet(below.path)
  const presentation = sheet ? (swap ? 'swap' : 'base') : undefined
  const back = useRef(() => handleBack() || nav.back())
  back.current = () => handleBack() || nav.back()
  const [onBack] = useState(() => () => back.current())
  const swipe = useRef<ScreenSwipe | null>(null)
  useStackGestures(ref, { enabled: top, sheet, onBack, scrim, swipe })
  // Las pantallas que se abren como hoja (registro, nuevo, editar) son una capa más (012; `layers.ts`): Esc hace lo
  // mismo que atrás (si hay cambios, pregunta), el foco entra en ella y al cerrarla vuelve a lo que la abrió. Lo que
  // la abrió se apunta al pintarla, antes de que un campo con `autoFocus` se lleve el foco; si ya lo tiene uno de
  // dentro, se queda ahí.
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null))
  // Si la abrió una hoja que se está yendo (se pasó al registro de al lado), hereda a quién devolvía el foco aquella. Se
  // mira al activarse la capa, con el DOM ya pintado: la de antes ya lleva `is-leaving`.
  const returnTo = () => {
    const host = opener?.closest<HTMLElement>('section.screen--sheet')
    if (host && host !== ref.current && host.classList.contains('is-leaving') && sheetOpeners.has(host)) return sheetOpeners.get(host) ?? undefined
    return opener ?? undefined
  }
  useLayoutEffect(() => {
    if (sheet && ref.current) sheetOpeners.set(ref.current, returnTo() ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se apunta al aparecer
  }, [])
  useLayer(
    sheet && top && !exit,
    [ref, scrim],
    onBack,
    () => (ref.current?.contains(document.activeElement) ? (document.activeElement as HTMLElement) : ref.current),
    returnTo,
  )
  // Cada clase entra a su manera (D84): la pantalla, de lado con el eje X de M3; la hoja y la cubierta suben desde abajo
  // con muelle (D83). No entra la que llegó deslizando de lado, la que sustituyó a otra en el sitio ni la que restauró
  // «volver donde se estaba».
  const surface = surfaceOf(entry.path)
  const [rises] = useState(() => !swap && !entry.enter && !entry.restored && !entry.inPlace)
  // La conversación abierta desde la tortuga a la vista entra con su viaje, no de lado (005 P6, diseno.md).
  const [flies] = useState(() => rises && entry.path === to.assistant() && hasFlight())
  const motion = (el: HTMLElement) => (flies ? flightMotion(el) : surface === 'screen' ? screenMotion(el, () => underneath(el)) : stackMotion(el, sheet, scrim.current, surface === 'cover'))
  useLayoutEffect(() => {
    if (rises && ref.current) motion(ref.current).open()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al aparecer
  }, [])
  // Volver es el camino de ida al revés, con el muelle rápido; si ya la bajaba el dedo (una hoja), sigue con lo suyo. Las
  // demás salidas (de lado, fundido, una hoja sustituida en el sitio) van por CSS. Avisa cuando se ha ido de verdad.
  const drops = exit === 'pop' && !swap
  useLayoutEffect(() => {
    const el = ref.current
    if (!drops || !el) return
    const m = motion(el)
    let live = true
    void (m.closing ? m.whenClosed() : m.close()).then((gone) => {
      if (gone && live) onExited?.(entry.key)
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al empezar a salir; entry y onExited no cambian mientras sale
  }, [drops])
  useEffect(() => {
    if (!exit || drops) return
    return onExitEnd([ref.current, scrim.current], () => onExited?.(entry.key))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al empezar a salir; entry y onExited no cambian mientras sale
  }, [exit])
  // Llegó deslizando a los lados: entra por ese lado, sin volver a subir ni oscurecer de nuevo. Si sustituyó
  // a otra en el sitio (un capítulo, pasar a Momento), aparece ahí mismo: la anterior se desvanece encima.
  // La que restauró «volver donde se estaba» ya estaba ahí al abrir: ni sube ni oscurece el fondo. La que sube lo
  // hace por JS (`stackMotion`).
  const enter = entry.enter ? `screen--from-${entry.enter}` : entry.restored ? 'is-restored' : ''
  // Al pasar a la siguiente, la nueva ya trae su fondo: el de la que sale no se aclara.
  const scrimShown = presentation === 'base' && (!exit || exit === 'pop')
  return (
    <>
      {scrimShown && <div className={`stack-scrim ${entry.enter || entry.restored ? 'is-still' : ''} ${exit ? 'is-leaving' : ''}`} ref={scrim} style={{ zIndex: 10 + index }} onClick={top ? onBack : undefined} aria-hidden />}
      <section
        ref={ref}
        className={`screen ${sheet ? `screen--sheet ${swap ? 'screen--swap' : ''}` : ''} ${enter} ${exit ? `is-leaving exit-${exit}` : ''}`}
        data-root="false"
        data-scene={sheet ? undefined : pathScene(entry.path)}
        data-hidden={hidden || undefined}
        aria-hidden={!top}
        inert={!top}
        tabIndex={sheet ? -1 : undefined}
        data-covered={covered || undefined}
        style={{ zIndex: 10 + index, ...(entry.enterFrom != null ? ({ '--enter-from': `${entry.enterFrom}px` } as CSSProperties) : null) }}
      >
        <ScreenContext.Provider value={{ params, active: top, sheet: presentation, swipe }}>
          <ErrorBoundary onBack={() => nav.back()}>{node}</ErrorBoundary>
        </ScreenContext.Provider>
      </section>
    </>
  )
}

function ChildAvatar({ active }: { active: boolean }) {
  const child = useChild()
  const { data } = useFiles(child.data.photoFileId ? [child.data.photoFileId] : [])
  const url = useFileUrl(data?.[0])
  return (
    <span className={`nav__avatar ${active ? 'is-active' : ''}`} aria-hidden>
      {url ? <img src={url} alt="" /> : <span>{child.data.name.slice(0, 1).toUpperCase()}</span>}
    </span>
  )
}

/**
 * La barra de pestañas (D82, encargo 002): la barra de navegación de Material 3 sobre la píldora de cristal flotante,
 * con desenfoque porque el contenido pasa por detrás. La pestaña elegida lleva su píldora detrás del icono, que crece a
 * lo ancho con muelle (C1; fuera el indicador líquido de iOS 26, que se deslizaba de una a otra).
 */
function BottomNav({ onCapture }: { onCapture: () => void }) {
  const nav = useNav()
  const { tab: current } = useNavState()
  const child = useChild()
  const item = (tab: Tab, label: string, icon: (active: boolean) => ReactNode) => {
    const active = current === tab
    return (
      <button className="nav__item" data-light="off" aria-current={active ? 'page' : undefined} aria-label={label} onClick={() => nav.setTab(tab)}>
        <span className="nav__pill" aria-hidden>
          {icon(active)}
        </span>
        <span className="nav__label">{label}</span>
      </button>
    )
  }
  return (
    <nav className="nav glass glass--blur" aria-label="Navegación principal">
      {item('hoy', 'Hoy', (a) => <Icon name="home" size="lg" filled={a} />)}
      {item('diario', 'Diario', (a) => <Icon name="menu_book" size="lg" filled={a} />)}
      <button className="nav__capture" onClick={onCapture} aria-label="Apuntar algo">
        <Icon name="add" size="lg" />
      </button>
      {item('recuerdos', 'Recuerdos', (a) => <Icon name="auto_awesome" size="lg" filled={a} />)}
      {item('ella', child.data.name.split(' ')[0], (a) => <ChildAvatar active={a} />)}
    </nav>
  )
}
