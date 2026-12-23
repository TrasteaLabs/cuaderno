/**
 * `window.__demo` (encargo 001, P2; plan «Herramientas de prueba»): pintar cualquier estado en «Cuaderno dev» con
 * datos inventados, sin esperar a datos reales. Solo existe en desarrollo y en la compilación `perf`
 * (`VITE_DEV_TOOLS=1`), nunca en la de la familia. Lo que escribe (vaciar, dormir) solo lo hace en el cuaderno de
 * prueba: el real es sagrado.
 *
 *   __demo.theme('dark'); __demo.state('cargando'); await __demo.open('15'); __demo.screens()
 *   await __demo.proposal('avisos')   // la tarjeta de apuntar (006 P3) en cada caso de la maqueta
 *   await __demo.dictation('escuchando')   // el dictado (006 P5) con el reconocedor de mentira
 *   await __demo.newborn(); await __demo.sleep('olvidada'); __demo.toast()   // el sueño y los avisos (013)
 *   await __demo.sleepProfile('dos-meses')   // dos semanas de sueño de un niño tipo, hasta ahora (025, D111)
 *   await __demo.region('galicia')   // el calendario de vacunas, las ayudas y los trámites de otra comunidad (018, 019)
 *   __demo.update('hay-nueva')   // Ajustes › Actualizaciones en cada estado (021), también en la web
 */
import { forceState, forceSync, type ForcedSync, type Services } from '../app/services'
import type { DemoStage } from '../app/notebook'
import type { useNav } from '../app/router'
import { applyTheme, setTheme, type ThemePref } from '../ui/theme'
import { classifySleep, runningSleep, sleepPlacement } from '../domain/sleep'
import { CATALOG, customFoods } from '../domain/food'
import { buildProposal, type SpokenItem } from '../domain/spoken'
import { to, type Path } from '../domain/paths'
import { addDays, today } from '../domain/dates'
import type { Entry } from '../domain/types'
import { readActiveChild } from '../domain/children'
import { sleepProfile, sleepsAsOf, type SleepProfileName } from './sleepProfiles'
import { activate, setEnabled } from '../assistant/settings'
import { forceBubble, forceTurtle, notifyAssistantChanged, type ForcedTurtle } from '../app/assistant/AssistantContext'
import { BUBBLE_IDS } from '../app/assistant/bubbleRules'
import { setDemoAsk, setDevFakeProvider } from '../app/assistant/useConversation'
import { PROPOSING_STATUS } from '../app/assistant/Answer'
import { matchAlarm } from '../assistant/alarms'
import type { AskEvent, Card, Origin } from '../assistant/ask'
import { guideOrigin } from '../assistant/origin'
import { ProviderError, type ChatMessage, type Provider, type ProviderErrorKind, type StreamEvent } from '../assistant/provider'
import { articleById } from '../content/guides'
import { normalizeText } from '../store/text'
import { fakeRecognizer, overrideRecognizer, type FakeDictation } from '../native/voice'
import { setDraftProvider } from '../app/pediatrician/DraftBlock'
import type { FakeScript } from '../assistant/providers/fake'
import { demoToast } from '../ui/feedback'
import { saveHome, TERRITORIES, type Territory } from '../domain/region'
import { VACCINE_PLANS, type PlanId } from '../content/vaccines'
import { seedName } from './seed'
import { forceUpdateView } from '../update/useUpdate'
import { demoUpdateView, type DemoUpdate } from '../update/demoUpdate'

type Nav = ReturnType<typeof useNav>

export interface DemoDeps {
  services(): Services | null
  resetDemo(stage: DemoStage): Promise<void>
  nav(): Nav | null
}

/** Las escenas de la maqueta de la variante B (l. 637–643): tres colores, de arriba abajo. Las pinta la escena de P3. */
const DEMO_SCENES = {
  foto: ['#ee9f8a', '#b9d3bf', '#e9d3a6'],
  atardecer: ['#f2a36f', '#f5c9a0', '#d6a9c4'],
  blanca: ['#fbfaf7', '#f0eee9', '#e8ebee'],
  negra: ['#3a2a1e', '#5a3f2b', '#1a1411'],
  ninguna: ['#a8c3ac', '#cfe0d2', '#e6efe7'],
} as const
export type DemoScene = keyof typeof DEMO_SCENES
/** El evento que avisa a la escena (P3) de que `__demo.scene` ha cambiado; `detail`, los tres colores. */
const DEMO_SCENE_EVENT = 'cuaderno:demo-scene'

type Opener = { tab: Nav['tab']; bubble?: string } | { path: Path | ((s: Services) => Promise<Path | null>) } | { capture: true }

/** Las de `docs/pantallas.md` (id = su número). Sin `open`, se abre a mano (hojas dentro de otras pantallas y lo de fuera de la app). */
const SCREENS: { id: string; name: string; open?: Opener }[] = [
  { id: '1', name: 'Hoy', open: { tab: 'hoy' } },
  { id: '2', name: 'Diario', open: { tab: 'diario' } },
  { id: '3', name: 'Recuerdos', open: { tab: 'recuerdos' } },
  { id: '4', name: 'Su pestaña (el bebé)', open: { tab: 'ella' } },
  { id: '5', name: 'Barra de pestañas y «+»', open: { tab: 'hoy' } },
  { id: '7', name: 'Avisos con «Deshacer»' },
  { id: '8', name: 'Diálogo de confirmar' },
  { id: '9', name: 'Traer su cuaderno' },
  { id: '10', name: 'Empecemos su cuaderno' },
  { id: '11', name: 'Bloque del sueño (en Hoy)', open: { tab: 'hoy' } },
  { id: '12', name: 'Hoja del sueño' },
  { id: '13', name: 'Sueño', open: { path: to.sleep() } },
  { id: '14', name: 'Sueño › Semana', open: { path: to.sleep({ vista: 'semana' }) } },
  { id: '15', name: 'Apuntar', open: { capture: true } },
  { id: '16', name: 'Nuevo y Editar (el formulario)', open: { path: to.create('note') } },
  { id: '17', name: 'Registro', open: { path: async (s) => ((await first(s, 'milestone')) ? to.entry((await first(s, 'milestone'))!.id) : null) } },
  { id: '18', name: 'Buscar', open: { path: '/buscar' as Path } },
  { id: '19', name: 'Calendario', open: { path: to.calendar() } },
  { id: '20', name: 'Vacunas', open: { path: '/vacunas' as Path } },
  { id: '21', name: 'Ficha', open: { path: '/ficha' as Path } },
  { id: '22', name: 'Consultas', open: { path: '/consultas' as Path } },
  { id: '23', name: 'Medicación', open: { path: '/medicacion' as Path } },
  { id: '24', name: 'Médicos y centros', open: { path: '/contactos' as Path } },
  { id: '25', name: 'Crecimiento', open: { path: '/crecimiento' as Path } },
  { id: '26', name: 'Dosis de vacuna' },
  { id: '27', name: 'Alimentación', open: { path: '/alimentacion' as Path } },
  { id: '28', name: 'Su guía', open: { path: '/alimentacion/guia' as Path } },
  { id: '29', name: 'Cada alimento', open: { path: async (s) => ((await first(s, 'food_try')) ? to.food((await first(s, 'food_try'))!.data.foodId) : null) } },
  { id: '30', name: 'Buscar alimento' },
  { id: '31', name: 'Reacción a un alimento' },
  { id: '32', name: 'Papeles', open: { path: '/papeles' as Path } },
  { id: '33', name: 'Ayudas', open: { path: '/ayudas' as Path } },
  { id: '34', name: 'Cada ayuda', open: { path: to.aid('cheque-bebe-cordoba') } },
  { id: '35', name: 'Elegir contacto' },
  { id: '36', name: 'Documentos enlazados' },
  { id: '37', name: 'Cada guía (artículo)', open: { path: to.guide('comer-0-6') } },
  { id: '38', name: 'Fuentes de una guía' },
  { id: '39', name: 'Su perfil', open: { path: '/perfil' as Path } },
  { id: '40', name: 'Mes a mes', open: { path: '/recuerdos/meses' as Path } },
  { id: '41', name: 'Cada mes', open: { path: to.month(3) } },
  { id: '42', name: 'Su primer mes', open: { path: '/recuerdos/primer-mes' as Path } },
  { id: '43', name: 'Momentos', open: { path: '/recuerdos/momentos' as Path } },
  { id: '44', name: 'Hitos', open: { path: '/recuerdos/hitos' as Path } },
  { id: '45', name: 'Cartas', open: { path: '/recuerdos/cartas' as Path } },
  { id: '46', name: 'Su voz', open: { path: '/recuerdos/voz' as Path } },
  { id: '47', name: 'Palabras', open: { path: to.words() } },
  { id: '48', name: 'Entrevistas', open: { path: '/recuerdos/entrevistas' as Path } },
  { id: '49', name: 'Elegir foto', open: { path: to.photoChoice() } },
  { id: '50', name: 'Cámara', open: { path: to.camera() } },
  { id: '51', name: 'Mirar juntas', open: { path: '/recuerdos/juntas' as Path } },
  { id: '52', name: 'Álbumes', open: { path: '/recuerdos/albumes' as Path } },
  { id: '53', name: 'El álbum', open: { path: async (s) => ((await first(s, 'album')) ? to.album((await first(s, 'album'))!.id) : null) } },
  { id: '54', name: 'Foto, Texto y Ajustes del álbum' },
  { id: '55', name: 'Elegir fotos del álbum' },
  { id: '56', name: 'Elegir día, mes o idea' },
  { id: '57', name: 'Visor de fotos' },
  { id: '58', name: 'Recortar foto' },
  { id: '59', name: 'Recortar vídeo' },
  { id: '60', name: 'Saltar a un día o un mes' },
  { id: '61', name: 'Elegir de una lista' },
  { id: '62', name: 'Nacimiento' },
  { id: '63', name: 'Ajustes', open: { path: '/ajustes' as Path } },
  { id: '64', name: 'Avisos', open: { path: '/avisos' as Path } },
  { id: '65', name: 'Archivo', open: { path: '/ajustes/archivo' as Path } },
  { id: '66', name: 'Copia de seguridad', open: { path: '/ajustes/copia' as Path } },
  { id: '67', name: 'Sincronizar', open: { path: '/ajustes/sincronizar' as Path } },
  { id: '68', name: 'Este móvil', open: { path: '/ajustes/movil' as Path } },
  { id: '69', name: 'Cuaderno de prueba', open: { path: '/ajustes/prueba' as Path } },
  { id: '70', name: 'Almacenamiento', open: { path: '/ajustes/almacenamiento' as Path } },
  { id: '71', name: 'Widget del sueño (`widget_sleep`, `_mini`, `_strip`, `_wide`)' },
  { id: '72', name: 'Notificaciones (avisos y sueño)' },
  { id: '73', name: 'Icono de app (APK y web)' },
  // Encargo 005: la tortuga apoyada en Hoy, con su burbuja (P5b; la frase de «Lo próximo», aunque ya haya salido hoy).
  { id: '74', name: 'Tortuga', open: { tab: 'hoy', bubble: 'hoy-proximo' } },
  { id: '75', name: 'Preguntar', open: { path: to.assistant() } },
  // P7: sus ajustes, el aviso previo (con Claude) y las dudas guardadas.
  { id: '76', name: 'Ajustes › Asistente', open: { path: to.assistantSettings() } },
  { id: '77', name: 'Antes de activarlo', open: { path: to.assistantNotice('anthropic') } },
  { id: '78', name: 'Dudas', open: { path: to.doubts() } },
  // Encargo 006 P3: la conversación con la tarjeta de apuntar (sus estados, con `__demo.proposal`).
  { id: '79', name: 'Apuntar', open: { path: to.assistant() } },
  // Encargo 006 P6: el resumen para el pediatra (sus estados, con `__demo.pediatrician`).
  { id: '80', name: 'Para el pediatra', open: { path: to.pediatrician() } },
  { id: '81', name: 'Actualizaciones (solo Android)', open: { path: to.updates } },
  // Del encargo 029.
  { id: '82', name: 'Sueño › Evolución', open: { path: to.sleep({ vista: 'evolucion' }) } },
  { id: '83', name: 'Guía de sueño', open: { path: to.sleepGuide } },
  // Del encargo 017.
  { id: '84', name: 'Añadir otro hijo', open: { path: to.addChild } },
]

async function first<K extends 'milestone' | 'food_try' | 'album'>(s: Services, type: K): Promise<Entry<K> | undefined> {
  const list = (await s.store.list<K>({ types: [type] })) as Entry<K>[]
  return list[0]
}

const tick = () => new Promise((r) => setTimeout(r, 50))

export function createDemo(deps: DemoDeps) {
  const html = () => document.documentElement
  const demoOnly = () => {
    const s = deps.services()
    if (!s || s.notebook !== 'prueba') throw new Error('__demo solo escribe en el cuaderno de prueba')
    return s
  }
  /** El enrutador; tras un `empty` o un cambio de cuaderno tarda un momento en volver. */
  const navOrThrow = async () => {
    for (let i = 0; i < 40; i++) {
      const nav = deps.nav()
      if (nav) return nav
      await tick()
    }
    throw new Error('__demo: la app aún no tiene enrutador (¿está abierta la bienvenida?)')
  }
  /** Cierra lo apilado y las hojas abiertas, y deja la pestaña. */
  async function toTab(nav: Nav, tab: Nav['tab']) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    for (let i = 0; i < 10 && nav.stack.length > 0; i++) {
      nav.back()
      await tick()
    }
    nav.setTab(tab)
    await tick()
  }

  /** «Redactar el mes» (007 P2) en su estado: el formulario de una foto del mes nueva, sin guardar nada. */
  async function monthDraftDemo(state: MemoryDraftCase) {
    // Se abre en el mes 3 y, para `nada`, se pasa de mes hasta uno sin nada apuntado.
    const nav = await navOrThrow()
    await toTab(nav, 'hoy')
    nav.push(to.create('monthly', { month: '3' }))
    const screen = '.screen:not(.is-leaving):not([inert])'
    const askBtn = async () => await waitFor(() => [...document.querySelectorAll<HTMLButtonElement>(`${screen} .mem-draft__ask`)].find((b) => b.textContent === 'Redactar el mes') ?? null)
    const press = async (name: string) => (await waitFor(() => [...document.querySelectorAll<HTMLButtonElement>(`${screen} button`)].find((b) => b.textContent === name) ?? null)).click()
    await askBtn()
    if (state === 'nada') {
      const next = () => [...document.querySelectorAll<HTMLButtonElement>(`${screen} button`)].find((x) => x.getAttribute('aria-label') === 'Mes siguiente')
      for (let i = 0; i < 80 && (await askBtn()).getAttribute('aria-disabled') !== 'true'; i++) {
        next()?.click()
        await tick()
      }
    }
    // Con un texto ya escrito, «Usar» pide sustituir; para `usado` el campo va vacío.
    if (state === 'sustituir') {
      const area = await waitFor(() => [...document.querySelectorAll<HTMLTextAreaElement>(`${screen} textarea`)].find((i) => i.labels?.[0]?.textContent?.includes('Cómo está este mes')) ?? null)
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, 'Un texto que ya habíamos escrito')
      area.dispatchEvent(new Event('input', { bubbles: true }))
      await tick()
    }
    if (state === 'boton' || state === 'nada') return
    // Si la pantalla aún se está colocando, React puede cortar la petición recién hecha: se vuelve a tocar hasta que el bloque salga.
    for (let i = 0; i < 6; i++) {
      ;(await askBtn()).click()
      for (let j = 0; j < 10 && !document.querySelector(`${screen} .mem-draft__block`); j++) await tick()
      if (document.querySelector(`${screen} .mem-draft__block`)) break
    }
    if (state === 'usado' || state === 'sustituir') await press('Usar')
  }

  return {
    scene(p: DemoScene) {
      window.dispatchEvent(new CustomEvent(DEMO_SCENE_EVENT, { detail: { scene: p, colors: DEMO_SCENES[p] } }))
      html().dataset.demoScene = p
    },
    theme(t: ThemePref) {
      setTheme(t)
      applyTheme(t)
    },
    transparency(on: boolean) {
      // «Reducir transparencia»: on = la transparencia normal; off = todo opaco.
      if (on) delete html().dataset.transparency
      else html().dataset.transparency = 'reduced'
    },
    motion(reduced: boolean) {
      if (reduced) html().dataset.motion = 'reduced'
      else delete html().dataset.motion
    },
    text(scale: 1 | 2) {
      html().style.fontSize = scale === 2 ? '200%' : ''
    },
    state(s: 'cargando' | 'error' | 'sin-conexion' | null) {
      forceState(s)
    },
    /** Pinta la sincronización en un estado (026): `al-dia`, `poniendose`, `enviando`, `sin-conexion`, `reconectar`, `revisar`; null, la de verdad. */
    sync(s: ForcedSync | null) {
      forceSync(s)
    },
    async empty(on: boolean) {
      demoOnly()
      await deps.resetDemo(on ? 'vacia' : 'nacida')
    },
    /**
     * Una recién nacida con una semana de sueño apuntada (013, `newbornWeek.ts`): noches en trozos, una noche con tres
     * tomas como despertares, un sueño apuntado dos veces y una siesta de 9 h. Vacía antes el cuaderno de prueba.
     */
    async newborn() {
      demoOnly()
      await deps.resetDemo('recien-nacida')
    },
    /**
     * Varios hijos (017): `hermanos`, el bebé de prueba y un hermano del otro sexo diez meses menor; `gemelos`, los dos
     * del mismo día; `uno`, como siempre. Vacía antes el cuaderno de prueba. Se cambia de uno a otro tocando su foto.
     */
    async family(kind: 'uno' | 'hermanos' | 'gemelos') {
      demoOnly()
      await deps.resetDemo(kind === 'uno' ? 'nacida' : kind)
    },
    /** El aviso de abajo a demanda (013), con «Deshacer» salvo `undo: false`; no apunta ni deshace nada. */
    toast(text = 'Apuntado: pañal mojado', undo = true) {
      demoToast(text, undo ? { label: 'Deshacer', run: () => undefined } : undefined)
    },
    /**
     * `dormida` y `despierta`, el cronómetro de verdad; `olvidada` (013), una siesta en marcha desde hace 5 h (el aviso
     * de cronómetro olvidado de Hoy): quita del cuaderno de prueba lo apuntado en esas 5 h para que no se pise.
     */
    async sleep(s: 'dormida' | 'despierta' | 'olvidada') {
      const { store } = demoOnly()
      // El abierto en este móvil (017), no el primero.
      const child = (await readActiveChild(store)) ?? undefined
      if (!child) throw new Error('__demo.sleep: el cuaderno de prueba no tiene bebé')
      const all = (await store.list<'sleep'>({ types: ['sleep'], childId: child.id })) as Entry<'sleep'>[]
      if (s === 'olvidada') {
        const t = new Date(Date.now() - 5 * 3600_000)
        for (const e of all) if (!e.data.end || new Date(e.data.end).getTime() > t.getTime()) await store.remove(e.id)
        await store.create({ type: 'sleep', childId: child.id, ...sleepPlacement(t), data: { start: t.toISOString(), end: null, kind: 'siesta', wakes: [] } })
        return
      }
      const running = all.find((e) => !e.data.end)
      if (s === 'dormida' && !running) {
        const t = new Date(Date.now() - 40 * 60_000)
        await store.create({ type: 'sleep', childId: child.id, ...sleepPlacement(t), data: { start: t.toISOString(), end: null, kind: classifySleep(t), wakes: [] } })
      }
      if (s === 'despierta' && running) {
        const t = new Date()
        await store.update<'sleep'>(running.id, { data: { ...running.data, end: t.toISOString(), kind: classifySleep(new Date(running.data.start), t) } })
      }
    },
    /**
     * Dos semanas de sueño de un niño tipo, hasta ahora (025, D111; `sleepProfiles.ts`): `dos-meses`, `cinco-meses`,
     * `diez-meses` o `ano-y-medio`. Quita el sueño apuntado del bebé abierto en el cuaderno de prueba, le pone la edad del
     * perfil y apunta lo inventado como lo apuntaría la familia (noche o siesta por la hora, D20). `days`, cuántos días
     * (para ver «Evolución»: `sleepProfile('dos-meses', 60)`).
     */
    async sleepProfile(name: SleepProfileName, days?: number) {
      const { store } = demoOnly()
      const child = (await readActiveChild(store)) ?? undefined
      if (!child) throw new Error('__demo.sleepProfile: el cuaderno de prueba no tiene bebé (await __seed())')
      const p = sleepProfile(name, { today: today(), days })
      for (const e of await store.list<'sleep'>({ types: ['sleep'], childId: child.id })) await store.remove(e.id)
      await store.update<'child'>(child.id, { data: { ...child.data, born: true, birthDate: addDays(p.today, -p.ageDays) } })
      for (const e of sleepsAsOf(p, new Date(), child.id)) await store.create({ type: 'sleep', childId: child.id, date: e.date, time: e.time, data: e.data })
    },
    /**
     * El bebé del cuaderno de prueba como niña (`'f'`), niño (`'m'`) o sin decirlo (`null`, 016): cambia su sexo y,
     * si `rename` no es `false`, su nombre (Lucía, Hugo o Alex). Lo demás del cuaderno se queda igual.
     */
    async sex(sex: 'f' | 'm' | null, rename = true) {
      const { store } = demoOnly()
      // El abierto en este móvil (017), no el primero.
      const child = (await readActiveChild(store)) ?? undefined
      if (!child) throw new Error('__demo.sex: el cuaderno de prueba no tiene bebé (await __seed())')
      await store.update<'child'>(child.id, { data: { ...child.data, sex, ...(rename ? { name: seedName(sex) } : {}) } })
    },
    /**
     * Dónde vive la familia del cuaderno de prueba (018, D104): escribe ese territorio en todos los hijos, y con él su
     * calendario de vacunas, y también las ayudas y los trámites de ese territorio en Papeles (019). Vale cualquier
     * clave de `VACCINE_PLANS` (`'galicia'`, `'cataluna'`, `'ceuta'`, `'comun'`…); en el País Vasco, además, su
     * territorio histórico: `region('pais-vasco', 'bizkaia')`.
     */
    async region(id: string, territory?: string) {
      const { store } = demoOnly()
      if (!Object.prototype.hasOwnProperty.call(VACCINE_PLANS, id)) throw new Error(`__demo.region: no hay calendario «${id}» (${Object.keys(VACCINE_PLANS).join(', ')})`)
      if (territory && !(TERRITORIES as readonly string[]).includes(territory)) throw new Error(`__demo.region: no hay territorio «${territory}» (${TERRITORIES.join(', ')})`)
      await saveHome(store, id as PlanId, (territory as Territory | undefined) ?? null)
    },
    /**
     * Ajustes › Actualizaciones (021) en un estado, con una versión de mentira (`demoUpdate.ts`); también enseña su
     * fila en Ajustes en la web. `null`, lo de verdad.
     */
    update(state: DemoUpdate | null) {
      forceUpdateView(state ? demoUpdateView(state) : null)
    },
    /**
     * La tortuga apoyada (005): fuerza su estado en todas las pantallas (los seis de `TurtleState`), aunque el
     * asistente esté apagado; `hidden` y `off` la quitan; `null`, lo de verdad. `opts.bubble` (P5b) enseña en su
     * pestaña la burbuja con el `id` de una frase de `bubbleRules.ts` (`BUBBLE_IDS`), aunque ya haya salido hoy.
     */
    turtle(state: ForcedTurtle, opts: { bubble?: string } = {}) {
      if (opts.bubble && !BUBBLE_IDS.includes(opts.bubble as (typeof BUBBLE_IDS)[number])) throw new Error(`__demo.turtle: no hay frase «${opts.bubble}» (${BUBBLE_IDS.join(', ')})`)
      forceTurtle(state)
      forceBubble(opts.bubble ?? null)
    },
    /**
     * Enciende el asistente con el proveedor de mentira (o lo apaga), en el cuaderno de prueba: mientras no hay
     * Ajustes › Asistente (P7), es la forma de verlo con sus ajustes de verdad.
     */
    async assistant(on: boolean) {
      const { store } = demoOnly()
      if (on) await activate(store, 'fake')
      else await setEnabled(store, false)
      notifyAssistantChanged()
    },
    /**
     * La conversación (005 P6) en cada caso de la maqueta (`CHAT_CASES`), con datos del cuaderno de prueba y sin
     * proveedor: abre «Preguntar» y envía la pregunta del caso, que responde un guion. `null` vuelve a lo de verdad.
     */
    async chat(caso: ChatCase | null) {
      if (caso === null) return setDemoAsk(null)
      if (!CHAT_CASES.includes(caso)) throw new Error(`__demo.chat: no hay caso «${caso}» (${CHAT_CASES.join(', ')})`)
      const s = demoOnly()
      const nav = await navOrThrow()
      const script = await chatScript(caso, s)
      setDemoAsk(script.run)
      await toTab(nav, 'hoy')
      nav.push(to.assistant())
      await tick()
      await tick()
      if (script.question) typeQuestion(script.question)
    },
    /**
     * La tarjeta de apuntar (006 P3) en cada caso de la maqueta (`PROPOSAL_CASES`), en el cuaderno de prueba: abre
     * «Preguntar» y envía la frase del caso, que responde un guion con la propuesta que hace la app de verdad
     * (`buildProposal` sobre lo apuntado). `apuntado` además toca «Apuntar» (escribe en el cuaderno de prueba, con su
     * «Deshacer»); `corregido` (P4) toca «Corregir» en la medida y guarda en su formulario (escribe en el cuaderno de
     * prueba con el guardado de siempre), así que la fila queda «Guardado desde su formulario». `null` vuelve a lo de verdad.
     */
    async proposal(caso: ProposalCase | null) {
      if (caso === null) return setDemoAsk(null)
      if (!PROPOSAL_CASES.includes(caso)) throw new Error(`__demo.proposal: no hay caso «${caso}» (${PROPOSAL_CASES.join(', ')})`)
      const s = demoOnly()
      const nav = await navOrThrow()
      const script = await proposalScript(caso, s)
      setDemoAsk(script.run)
      await toTab(nav, 'hoy')
      nav.push(to.assistant())
      await tick()
      await tick()
      typeQuestion(script.question)
      if (caso === 'corregido') {
        const fix = await waitFor(() => document.querySelector<HTMLButtonElement>('.chat-prow[data-key^="measurement"] .chat-prow__edit'))
        fix.click()
        const save = await waitFor(() => document.querySelector<HTMLButtonElement>('.screen:not(.is-leaving):not([inert]) .editor__submit:not(:disabled)'))
        save.click()
        await tick()
      }
      if (caso === 'apuntado') {
        for (let i = 0; i < 60; i++) {
          await tick()
          const commit = document.querySelector<HTMLButtonElement>('.chat-entries__commit:not(:disabled)')
          if (commit) {
            commit.click()
            break
          }
        }
        await tick()
      }
    },
    /**
     * «Para el pediatra» (006 P6) en cada estado de la maqueta: `datos` (lo de verdad), `cargando`, `error` y
     * `sin-conexion` (con `state`), y `vacio` (el cuaderno de prueba vacío). Con `cita`, abierto desde la primera visita
     * futura del cuaderno, si la hay. Con `draft` (P7), «Redactar con la tortuga» en ese estado (`DRAFT_CASES`): enciende el
     * asistente con el proveedor de mentira, pone su guion y toca «Redactar»; `sin-conexion` sin `draft` es el de sin
     * conexión. Sin `draft`, el bloque vuelve al proveedor de los ajustes.
     */
    async pediatrician(opts: { state: PediatricianState; cita?: boolean; draft?: DraftCase }) {
      if (!PEDIATRICIAN_STATES.includes(opts.state)) throw new Error(`__demo.pediatrician: no hay estado «${opts.state}» (${PEDIATRICIAN_STATES.join(', ')})`)
      const draft = opts.draft ?? (opts.state === 'sin-conexion' ? 'sin-conexion' : undefined)
      if (draft !== undefined && !DRAFT_CASES.includes(draft)) throw new Error(`__demo.pediatrician: no hay borrador «${draft}» (${DRAFT_CASES.join(', ')})`)
      setDraftProvider(null)
      if (draft) {
        const { store } = demoOnly()
        await activate(store, 'fake')
        notifyAssistantChanged()
        const { fakeProvider, DRAFT_SCRIPTS } = await import('../assistant/providers/fake')
        const script = { redactando: DRAFT_SCRIPTS.lento, redactado: DRAFT_SCRIPTS.sinCifras, cifra: DRAFT_SCRIPTS.cifra, 'sin-conexion': [[{ error: 'offline' as const }]], error: [[{ error: 'unavailable' as const }]] }[draft]
        setDraftProvider(() => fakeProvider(script))
      }
      if (opts.state === 'vacio') {
        demoOnly()
        await deps.resetDemo('vacia')
      }
      forceState(opts.state === 'cargando' || opts.state === 'error' || opts.state === 'sin-conexion' ? opts.state : null)
      let visitId: string | undefined
      if (opts.cita) {
        const s = deps.services()
        const day = today()
        const visits = s ? ((await s.store.list<'health'>({ types: ['health'], order: 'asc' })) as Entry<'health'>[]) : []
        visitId = visits.find((v) => v.date && v.date > day)?.id
      }
      const nav = await navOrThrow()
      await toTab(nav, 'hoy')
      nav.push(to.pediatrician(visitId))
      await tick()
      if (draft) (await waitFor(() => document.querySelector<HTMLButtonElement>('.screen:not(.is-leaving):not([inert]) .ped-draft .btn--secondary'))).click()
    },
    /**
     * «Proponer un pie» (007 P1, `where: 'pie'`) y «Redactar el mes» (007 P2, `where: 'mes'`) en cada estado de la maqueta
     * (`MEMORY_DRAFT_CASES`): con el asistente encendido y el proveedor de mentira guionizado. El pie abre en el cuaderno de
     * prueba el formulario de un momento con fotos, abre «Pie de cada foto» y toca lo que haga falta: `nada` vacía título y
     * texto de un momento sin «con quién» ni lugar (sin guardar); `usado` vacía el primer pie y `sustituir` escribe uno propio.
     * El mes abre el formulario de una foto del mes nueva del mes 3 (`nada` pasa de mes hasta uno sin nada apuntado); `sustituir` escribe un
     * texto propio y `usado` lo deja vacío. No guarda nada: sale del formulario con atrás.
     */
    async memoryDraft(opts: { where: 'pie' | 'mes'; state: MemoryDraftCase }) {
      if (opts.where !== 'pie' && opts.where !== 'mes') throw new Error(`__demo.memoryDraft: no hay «${String(opts.where)}» (pie, mes)`)
      if (!MEMORY_DRAFT_CASES.includes(opts.state)) throw new Error(`__demo.memoryDraft: no hay estado «${opts.state}» (${MEMORY_DRAFT_CASES.join(', ')})`)
      const s = demoOnly()
      await activate(s.store, 'fake')
      notifyAssistantChanged()
      const { fakeProvider, CAPTION_SCRIPTS, MONTH_SCRIPTS } = await import('../assistant/providers/fake')
      const S = opts.where === 'mes' ? { ok: MONTH_SCRIPTS.lleno, ...MONTH_SCRIPTS } : { ok: CAPTION_SCRIPTS.conTexto, ...CAPTION_SCRIPTS }
      const scripts: Record<MemoryDraftCase, FakeScript> = {
        boton: S.ok,
        nada: S.ok,
        pensando: S.lento,
        propuesta: S.ok,
        usado: S.ok,
        sustituir: S.ok,
        cifra: S.cifra,
        'sin-conexion': S.sinConexion,
        clave: S.claveMala,
        cortado: S.cortado,
      }
      setDraftProvider(() => fakeProvider(scripts[opts.state]))
      if (opts.where === 'mes') return monthDraftDemo(opts.state)
      const notes = ((await s.store.list<'note'>({ types: ['note'] })) as Entry<'note'>[]).filter((n) => !n.data.letter && !n.data.private && n.data.files.length > 0 && !!(n.data.title || n.data.text))
      // `nada` necesita un momento sin «con quién» ni lugar, para que vaciar título y texto lo deje sin nada que contar.
      const note = (opts.state === 'nada' ? notes.find((n) => !n.data.people?.length && !n.data.place) : notes.find((n) => n.data.files.length > 1)) ?? notes[0]
      if (!note) throw new Error('__demo.memoryDraft: el cuaderno de prueba no tiene un momento con fotos')
      const nav = await navOrThrow()
      await toTab(nav, 'hoy')
      nav.push(to.edit(note.id))
      const screen = '.screen:not(.is-leaving):not([inert])'
      const fold = await waitFor(() => [...document.querySelectorAll<HTMLElement>(`${screen} .fold__head, ${screen} button`)].find((b) => b.textContent?.includes('Pie de cada foto')) ?? null)
      fold.click()
      await tick()
      const type = (label: string, value: string) => {
        const input = [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(`${screen} input, ${screen} textarea`)].find((i) => i.labels?.[0]?.textContent?.includes(label))
        if (!input) return
        const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
        Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
      if (opts.state === 'nada') {
        type('Título', '')
        type('¿Qué ha pasado?', '')
        type('Cómo fue', '')
      }
      // Con un pie ya escrito, «Usar» pide sustituir; para `usado` el campo va vacío.
      if (opts.state === 'sustituir') type('Pie de la foto 1', 'Un pie que ya habíamos escrito')
      if (opts.state === 'usado') type('Pie de la foto 1', '')
      await tick()
      const ask = async () => (await waitFor(() => [...document.querySelectorAll<HTMLButtonElement>(`${screen} .mem-draft__ask`)].find((b) => b.textContent === 'Proponer un pie') ?? null)).click()
      const press = async (name: string) => (await waitFor(() => [...document.querySelectorAll<HTMLButtonElement>(`${screen} button`)].find((b) => b.textContent === name) ?? null)).click()
      if (opts.state === 'boton' || opts.state === 'nada') return
      await ask()
      if (opts.state === 'usado' || opts.state === 'sustituir') await press('Usar')
    },
    /**
     * El dictado (006 P5) con el reconocedor de mentira, en los estados de la maqueta: `escuchando` (abre «Preguntar»
     * y empieza a dictar la frase del objetivo, palabra a palabra, hasta tocar «Parar el dictado»), `sinpermiso` (el
     * permiso negado: `mic_off` y la nota) y `sinidioma` (sin botón; abre Ajustes › Asistente con su explicación). Con
     * el asistente activado (`__demo.assistant(true)`). `null` vuelve al reconocedor de verdad. No escribe nada.
     */
    async dictation(caso: DictationCase | null) {
      if (caso === null) return overrideRecognizer(null)
      if (!DICTATION_CASES.includes(caso)) throw new Error(`__demo.dictation: no hay caso «${caso}» (${DICTATION_CASES.join(', ')})`)
      overrideRecognizer(fakeRecognizer(DICTATION_SCRIPTS[caso]))
      const nav = await navOrThrow()
      await toTab(nav, 'hoy')
      if (caso === 'sinidioma') {
        nav.push(to.assistantSettings())
        await tick()
        return
      }
      nav.push(to.assistant())
      // El de la pantalla viva, no el de una que sale.
      await tick()
      const mic = await waitFor(() => document.querySelector<HTMLButtonElement>('.screen:not(.is-leaving):not([inert]) .chat-mic'))
      mic.click()
      await tick()
    },
    screens(): { id: string; name: string }[] {
      return SCREENS.map(({ id, name }) => ({ id, name }))
    },
    async open(id: string) {
      const screen = SCREENS.find((s) => s.id === String(id))
      if (!screen) throw new Error(`__demo.open: no hay pantalla ${id} en pantallas.md`)
      if (!screen.open) throw new Error(`__demo.open: «${screen.name}» se abre a mano`)
      const nav = await navOrThrow()
      const o = screen.open
      if ('tab' in o) {
        if (o.bubble) {
          forceTurtle('idle')
          forceBubble(o.bubble)
        }
        return toTab(nav, o.tab)
      }
      await toTab(nav, 'hoy')
      if ('capture' in o) {
        const plus = document.querySelector<HTMLButtonElement>('.nav__capture')
        if (!plus) throw new Error('__demo.open: no encuentro el «+»')
        plus.click()
        await tick()
        return
      }
      const s = deps.services()
      const path = typeof o.path === 'function' ? (s ? await o.path(s) : null) : o.path
      if (!path) throw new Error(`__demo.open: «${screen.name}» necesita datos de ejemplo (await __seed())`)
      nav.push(path)
      await tick()
    },
  }
}

/** Los estados de «Para el pediatra» (006 P6), los de la maqueta. */
const PEDIATRICIAN_STATES = ['datos', 'cargando', 'vacio', 'error', 'sin-conexion'] as const
export type PediatricianState = (typeof PEDIATRICIAN_STATES)[number]
/** «Redactar con la tortuga» (006 P7) en los estados de la maqueta. */
export const DRAFT_CASES = ['redactando', 'redactado', 'cifra', 'sin-conexion', 'error'] as const
export type DraftCase = (typeof DRAFT_CASES)[number]

/** «Proponer un pie» (007 P1) en los estados de la maqueta. */
export const MEMORY_DRAFT_CASES = ['boton', 'nada', 'pensando', 'propuesta', 'usado', 'sustituir', 'cifra', 'sin-conexion', 'clave', 'cortado'] as const
export type MemoryDraftCase = (typeof MEMORY_DRAFT_CASES)[number]

/** Los estados del dictado de la maqueta (006 P5) y su reconocedor de mentira. */
export const DICTATION_CASES = ['escuchando', 'sinpermiso', 'sinidioma'] as const
export type DictationCase = (typeof DICTATION_CASES)[number]
const DICTATION_SCRIPTS: Record<DictationCase, FakeDictation> = {
  escuchando: { availability: { state: 'ready' }, words: 'Ha dormido de tres a cinco y ha probado el plátano por primera vez'.split(' '), stepMs: 250 },
  sinpermiso: { availability: { state: 'ready' }, permission: 'denied' },
  sinidioma: { availability: { state: 'no_language', canDownload: true } },
}

/** La pone `App.tsx` al abrir un cuaderno, si están las herramientas. */
export function installDemo(deps: DemoDeps) {
  Object.assign(window, { __demo: createDemo(deps) })
  // En desarrollo, el proveedor de mentira responde según la pregunta con las herramientas de verdad (005 P6).
  setDevFakeProvider(devFakeProvider)
}

/* ---------- La tarjeta de apuntar (006 P3) ---------- */

/** Los casos de la maqueta de la tarjeta (diseno.md del 006, «Estados»), con `corregido` de P4. */
export const PROPOSAL_CASES = ['propuesta', 'avisos', 'vacia', 'nolo', 'cargando', 'error', 'sin-conexion', 'apuntado', 'corregido'] as const

/** Espera (hasta unos 3 s) a que aparezca lo que busca en la pantalla. */
async function waitFor<T>(find: () => T | null): Promise<T> {
  for (let i = 0; i < 60; i++) {
    const found = find()
    if (found) return found
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error('__demo.proposal: no ha aparecido en la pantalla')
}
export type ProposalCase = (typeof PROPOSAL_CASES)[number]

/** Lo dicho en cada caso: la frase y lo que el modelo pasaría a `propose_entries`. */
const PROPOSAL_SAID: Record<'propuesta' | 'avisos' | 'nolo', { question: string; items: SpokenItem[] }> = {
  propuesta: {
    question: 'Ayer por la tarde durmió de tres a cinco, ha probado el plátano, pesa ocho kilos trescientos y ha dicho «aba», que es agua',
    items: [
      { kind: 'sleep', start: { day: 'yesterday', time: '3:00', part: 'afternoon' }, end: { day: 'yesterday', time: '5:00', part: 'afternoon' } },
      { kind: 'food', name: 'plátano' },
      { kind: 'measurement', weight: { value: 8.3, unit: 'kg' } },
      { kind: 'word', word: 'aba', means: 'agua' },
    ],
  },
  avisos: {
    question: 'Ha probado la pitaya, pesa ochenta y tres y ha dicho «agua»',
    items: [
      { kind: 'food', name: 'pitaya' },
      { kind: 'measurement', weight: { value: 83 } },
      { kind: 'word', word: 'agua' },
    ],
  },
  // Una de cada destino del bloque (P4): Vacunas, la visita, Medicinas, la Ficha, Papeles y Hoy.
  nolo: {
    question: 'Le han puesto la vacuna de los 9 meses, tiene cita el martes, le he dado el apiretal, es alérgica al huevo, ha llegado la carta del cheque bebé y se ha dormido ahora mismo',
    items: [
      { kind: 'other', what: 'vaccine', said: 'la vacuna de los 9 meses' },
      { kind: 'other', what: 'appointment', said: 'tiene cita el martes' },
      { kind: 'other', what: 'dose', said: 'le he dado el apiretal' },
      { kind: 'other', what: 'allergy', said: 'es alérgica al huevo' },
      { kind: 'other', what: 'paper', said: 'la carta del cheque bebé' },
      { kind: 'other', what: 'sleep_start', said: 'se ha dormido ahora mismo' },
    ],
  },
}

export async function proposalScript(caso: ProposalCase, s: Services): Promise<{ question: string; run: Script['run'] }> {
  const { store } = s
  const said = PROPOSAL_SAID[caso === 'avisos' || caso === 'nolo' ? caso : 'propuesta']
  const child = (await readActiveChild(store)) as Entry<'child'>
  if (!child) throw new Error('__demo.proposal: el cuaderno de prueba no tiene bebé (await __seed())')
  const [foods, sleeps, words, running] = await Promise.all([
    store.list<'food'>({ types: ['food'] }),
    store.list<'sleep'>({ types: ['sleep'], childId: child.id }),
    store.list<'word'>({ types: ['word'], childId: child.id }),
    runningSleep(store, child.id),
  ])
  const proposal = buildProposal(said.items, { now: new Date(), child, foods: [...CATALOG, ...customFoods(foods as Entry<'food'>[])], sleeps: sleeps as Entry<'sleep'>[], words: words as Entry<'word'>[], runningSleep: !!running })
  if (caso === 'vacia') proposal.rows = proposal.rows.map((r) => ({ ...r, checked: false }))
  const text = caso === 'nolo' ? 'Eso no se apunta hablando: os digo dónde va.' : 'Os lo dejo preparado para apuntar. Revisadlo antes:'
  return {
    question: said.question,
    async *run(_q, _tier, signal) {
      yield { type: 'status', label: PROPOSING_STATUS }
      if (caso === 'cargando') return void (await wait(24 * 3600_000, signal))
      await wait(500, signal)
      if (caso === 'error' || caso === 'sin-conexion') {
        yield { type: 'error', error: new ProviderError(caso === 'error' ? 'unavailable' : 'offline'), partial: '' }
        return
      }
      yield { type: 'proposal', proposal }
      for (const w of text.split(/(?<= )/)) {
        await wait(45, signal)
        yield { type: 'text', delta: w }
      }
      yield { type: 'done', answer: { text, cards: [], origin: [], toolsUsed: ['propose_entries'], history: [], saveAsQuestion: false, proposals: [proposal] } }
    },
  }
}

/* ---------- La conversación de prueba (005 P6) ---------- */

const CHAT_CASES = ['vacia', 'pensando', 'respuesta', 'foto', 'guia', 'ia', 'alarma', 'ficha', 'cortada', 'sin-conexion', 'sin-clave', 'clave-rechazada', 'sin-saldo', 'caido', 'ya-no-existe'] as const
export type ChatCase = (typeof CHAT_CASES)[number]

const abortError = () => new DOMException('Parada', 'AbortError')
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError())
    const t = setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(t)
        reject(abortError())
      },
      { once: true },
    )
  })
}

/** Escribe la pregunta en el campo y la envía, como quien la teclea (el campo es de React: se cambia su valor nativo). */
function typeQuestion(q: string) {
  const field = document.querySelector<HTMLTextAreaElement>('.chat-composer textarea')
  if (!field) throw new Error('__demo.chat: no encuentro el campo de la conversación')
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, q)
  field.dispatchEvent(new Event('input', { bubbles: true }))
  document.querySelector<HTMLButtonElement>('.chat-send')?.click()
}

type Script = { question: string | null; run: (q: string, tier: unknown, signal: AbortSignal) => AsyncIterable<AskEvent> }
type AnswerOpts = { cards?: Card[]; origin?: Origin[]; fact?: string; alarm?: boolean; ficha?: boolean; status?: string; end?: ProviderErrorKind; cut?: number }

/** Las frases de la maqueta (variante-a.html, «La conversación»), con los registros del cuaderno de prueba. */
async function chatScript(caso: ChatCase, s: Services): Promise<Script> {
  const { store } = s
  const child = (await readActiveChild(store)) as Entry<'child'>
  // La segunda medida con peso (la primera suele ser la del nacimiento): la del «al mes» de la maqueta.
  const weights = ((await store.list<'measurement'>({ types: ['measurement'], childId: child?.id, order: 'asc' })) as Entry<'measurement'>[]).filter((m) => m.data.weightKg != null)
  const measurement = weights[1] ?? weights[0]
  const daily = ((await store.list<'daily'>({ types: ['daily'], childId: child?.id, order: 'asc' })) as Entry<'daily'>[]).find((d) => d.data.files?.length)
  const book: Origin = { kind: 'notebook' }
  const article = articleById('comer-0-6')
  const guide = article ? guideOrigin(article) : book
  const words = (text: string) => text.split(/(?<= )/)
  const answer = (question: string, text: string, opts: AnswerOpts = {}): Script => ({
    question,
    async *run(_q, _tier, signal) {
      if (opts.alarm) {
        const alarm = matchAlarm(question, 30)
        if (alarm) yield { type: 'alarm', alarm }
      }
      if (opts.ficha) yield { type: 'ficha', card: { label: 'NUHSA', value: child?.data.ids?.[0]?.value || 'AN 0123 456 789', field: 'ids' } }
      yield { type: 'status', label: opts.status ?? 'Mirando el cuaderno' }
      await wait(600, signal)
      if (opts.end && !opts.cut) {
        yield { type: 'error', error: new ProviderError(opts.end), partial: '' }
        return
      }
      const ws = words(text).slice(0, opts.cut ?? Infinity)
      for (const w of ws) {
        await wait(45, signal)
        yield { type: 'text', delta: w }
      }
      if (opts.end) {
        yield { type: 'error', error: new ProviderError(opts.end), partial: ws.join('') }
        return
      }
      for (const card of opts.cards ?? []) yield { type: 'card', card }
      if (opts.fact) yield { type: 'fact', text: opts.fact }
      const origin = opts.origin ?? [book]
      yield { type: 'done', answer: { text: ws.join(''), cards: opts.cards ?? [], origin, toolsUsed: [], history: [], saveAsQuestion: origin.some((o) => o.kind !== 'notebook'), proposals: [] } }
    },
  })
  const weight = '¿Cuánto pesaba al mes?'
  const weightText = 'Al mes pesaba 4,18 kg, en el percentil 45. Eran 890 g más que al nacer (3,29 kg).'
  const records = (id?: string): Card[] => (id ? [{ kind: 'record', id }] : [])
  switch (caso) {
    case 'vacia':
      return { question: null, run: async function* () {} }
    case 'pensando':
      return {
        question: weight,
        async *run(_q, _t, signal) {
          yield { type: 'status', label: 'Mirando sus medidas' }
          await wait(24 * 3600_000, signal)
        },
      }
    case 'respuesta':
      return answer(weight, weightText, { cards: records(measurement?.id), status: 'Mirando sus medidas' })
    case 'foto':
      return answer('Enséñame la foto de cuando tenía 4 días', 'Con 4 días guardasteis este recuerdo.', {
        cards: daily?.date ? [{ kind: 'photo', recordId: daily.id, fileId: daily.data.files![0], day: daily.date, exact: true }] : [],
        status: 'Buscando sus fotos',
      })
    case 'guia':
      return answer('¿Qué alimento le puedo dar hoy?', 'Con lo que ya ha probado, hoy podéis ofrecerle calabacín o pera, que aún no tiene apuntados. No os propongo plátano: apuntasteis que le sentó regular.', { origin: [book, guide], status: 'Buscando una idea de alimento' })
    case 'ia':
      return answer('¿Es normal que se despierte tanto por la noche?', 'Los despertares de noche son frecuentes a esta edad y suelen ir a rachas. Si van con fiebre, llanto que no se calma o deja de comer, consultad con su pediatra.', { origin: [{ kind: 'ai' }], fact: 'Se despierta varias veces por la noche desde noviembre.' })
    case 'alarma':
      return answer('Tiene 38,2 de fiebre y está muy dormida', 'Mientras vais, podéis apuntar la temperatura y la hora para contárselo a quien la vea.', { alarm: true, origin: [{ kind: 'ai' }] })
    case 'ficha':
      return answer('¿Cuál es su número de la tarjeta sanitaria?', 'Os lo enseño desde el móvil: no lo envío al asistente.', { ficha: true, status: 'Abriendo la Ficha' })
    case 'cortada':
      return answer('¿Qué alimento le puedo dar hoy?', 'Con lo que ya ha probado, hoy podéis ofrecerle calabacín o pera, que aún no tiene apuntados.', { end: 'cut', cut: 8 })
    case 'sin-conexion':
      return answer(weight, '', { end: 'offline' })
    case 'sin-clave':
      return answer(weight, '', { end: 'no_key' })
    case 'clave-rechazada':
      return answer(weight, '', { end: 'auth' })
    case 'sin-saldo':
      return answer(weight, '', { end: 'quota' })
    case 'caido':
      return answer(weight, '', { end: 'unavailable' })
    case 'ya-no-existe':
      return answer(weight, weightText, { cards: records('demo-registro-que-ya-no-existe') })
  }
}

/**
 * El proveedor de mentira de desarrollo: responde según la pregunta, pidiendo las herramientas de verdad del
 * cuaderno (las medidas, las fotos, las vacunas, una idea de alimento) y redactando con lo que le devuelven. Cita el
 * registro por su id, como haría un modelo, para que la app ponga su tarjeta. Sin red ni clave.
 */
function devFakeProvider(): Provider {
  return {
    id: 'fake',
    async *stream(req): AsyncGenerator<StreamEvent> {
      const at = req.messages.map((m) => m.role).lastIndexOf('user')
      const q = normalizeText((req.messages[at] as Extract<ChatMessage, { role: 'user' }>).text)
      const result = req.messages.slice(at).find((m): m is Extract<ChatMessage, { role: 'tool' }> => m.role === 'tool')?.results[0]
      const say = async function* (text: string): AsyncGenerator<StreamEvent> {
        for (const w of text.split(/(?<= )/)) {
          await wait(60, req.signal)
          yield { type: 'text', delta: w }
        }
        yield { type: 'done', stop: 'end' }
      }
      await wait(700, req.signal)
      const month = /(\d+) mes/.exec(q)?.[1] ?? (/al mes/.test(q) ? '1' : null)
      const plan: [RegExp, string, unknown][] = [
        [/pes|medid|crec|talla/, 'growth', { indicator: 'weight', ...(month ? { ageMonths: Number(month) } : {}) }],
        [/foto|recuerdo/, 'photos', { ageDays: Number(/(\d+) dias/.exec(q)?.[1] ?? 4) }],
        [/vacun/, 'vaccines', {}],
        [/aliment|comer|comida/, 'suggest_food', {}],
      ]
      const hit = plan.find(([re]) => re.test(q))
      if (hit && !result && req.tools.length) {
        yield { type: 'tool_call', call: { id: `dev-${hit[1]}`, name: hit[1], args: hit[2] } }
        yield { type: 'done', stop: 'tool_use' }
        return
      }
      if (!result) return yield* say('Soy el asistente de prueba. Pregunto al cuaderno por el peso, las fotos, las vacunas o qué darle de comer.')
      let data: Record<string, unknown> = {}
      try {
        data = JSON.parse(result.content) as Record<string, unknown>
      } catch {
        // Un resultado que no es JSON: se responde sin datos.
      }
      if (data.empty || result.isError) return yield* say('No hay nada apuntado sobre eso en el cuaderno.')
      if (result.name === 'growth') {
        const m = (data.measurements as { id: string; age?: string; weight?: { value: string; percentileLabel?: string } }[] | undefined)?.find((x) => x.weight)
        if (!m?.weight) return yield* say('No hay pesos apuntados.')
        return yield* say(`Con ${m.age ?? 'esa edad'} pesaba ${m.weight.value}${m.weight.percentileLabel ? `, ${m.weight.percentileLabel}` : ''}. (${m.id})`)
      }
      if (result.name === 'photos') return yield* say('Este es el recuerdo de ese día.')
      if (result.name === 'vaccines') return yield* say('Os enseño sus vacunas tal como están apuntadas en el cuaderno.')
      return yield* say('Con lo que ya ha probado, esta es una idea para hoy.')
    },
  }
}
