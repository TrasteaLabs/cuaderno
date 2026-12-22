import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { isKnownPath, matchPath, type Path } from '../domain/paths'
import type { Store } from '../store/records'
import type { Notebook } from './services'

/**
 * Volver donde se estaba (N4): al abrir la app antes de 2 horas desde que se dejó, la pestaña y la última
 * pantalla apilada. Se guarda en este móvil (`localStorage`, una clave por cuaderno); no viaja al otro.
 */

// Las pestañas, repetidas aquí para no importar el enrutador (que importa esto a través de App.tsx).
type Tab = 'hoy' | 'diario' | 'recuerdos' | 'ella'
export const TAB_NAMES: string[] = ['hoy', 'diario', 'recuerdos', 'ella']

export const RESUME_MAX_MS = 2 * 60 * 60 * 1000

export interface SavedPlace {
  tab: Tab
  path: Path | null
  /** Cuándo se dejó la app (o se navegó por última vez). */
  at: number
}

/**
 * Las pantallas que se restauran: las de consulta y un registro. Nunca un formulario (`/nuevo`, `/editar`),
 * la cámara, la foto del día, el cuaderno de prueba, la copia ni la sincronización: lo que se hacía a medias
 * o lo que tiene efectos no se reabre solo. Una pantalla nueva no se restaura hasta que se añade aquí.
 */
export const RESUMABLE: string[] = [
  '/registro/:id',
  '/buscar',
  '/calendario',
  '/vacunas',
  '/perfil',
  '/papeles',
  '/ayudas',
  '/ayudas/:id',
  '/ficha',
  '/consultas',
  '/medicacion',
  '/contactos',
  '/crecimiento',
  '/sueno',
  '/sueno/guia',
  '/ajustes',
  '/avisos',
  '/alimentacion',
  '/alimentacion/guia',
  '/guia/:id',
  '/alimento/:id',
  '/recuerdos/meses',
  '/recuerdos/primer-mes',
  '/recuerdos/mes/:n',
  '/recuerdos/momentos',
  '/recuerdos/hitos',
  '/recuerdos/cartas',
  '/recuerdos/voz',
  '/recuerdos/palabras',
  '/recuerdos/entrevistas',
  '/recuerdos/albumes',
  '/recuerdos/album',
  '/recuerdos/juntas',
  '/ajustes/archivo',
  '/ajustes/movil',
  '/ajustes/actualizaciones',
  '/ajustes/almacenamiento',
]

const key = (notebook: Notebook) => `cuaderno.location.${notebook}`

/** Los parámetros que abren una hoja de apuntar encima de la pantalla (`to.words({ nueva })`): al volver, sin ella. */
const SHEET_PARAMS = ['nueva']

function withoutSheet(path: string): Path {
  const [base, q] = path.split('?')
  if (!q) return path as Path
  const params = new URLSearchParams(q)
  for (const p of SHEET_PARAMS) params.delete(p)
  const rest = params.toString()
  return (rest ? `${base}?${rest}` : base) as Path
}

/**
 * Con hermanos (017), lo guardado lleva de qué niño es (`child`): al abrir con otro (cambiado en este móvil), no se
 * vuelve a una pantalla del anterior. Lo guardado antes, sin niño, es del primero.
 */
export interface PlaceChild {
  id: string
  first: boolean
}

export function savePlace(notebook: Notebook, p: Omit<SavedPlace, 'at'>, now = Date.now(), child?: PlaceChild): void {
  try {
    localStorage.setItem(key(notebook), JSON.stringify({ tab: p.tab, path: p.path, at: now, child: child?.id }))
  } catch {
    // Sin almacenamiento (modo privado, lleno): no se recuerda, sin más.
  }
}

/** Lo guardado si tiene menos de 2 horas; `path` solo si es de RESUMABLE y tiene pantalla; si no, `null` o la pestaña sola. */
export function readPlace(notebook: Notebook, routes: { path: string }[], now = Date.now(), child?: PlaceChild, also?: string | null): SavedPlace | null {
  let raw: unknown
  try {
    raw = JSON.parse(localStorage.getItem(key(notebook)) ?? 'null')
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const { tab, path, at, child: of } = raw as Record<string, unknown>
  if (child && (typeof of === 'string' ? of !== child.id : !child.first)) return null
  if (typeof tab !== 'string' || !TAB_NAMES.includes(tab) || typeof at !== 'number') return null
  if (now - at >= RESUME_MAX_MS || at > now) return null
  const resumable = typeof path === 'string' && isKnownPath(routes, path) && (path === also || RESUMABLE.some((p) => matchPath(p, path) !== null))
  return { tab: tab as Tab, path: resumable ? withoutSheet(path) : null, at }
}

/** Se restaura una vez por arranque de la app: cambiar de cuaderno o rehacer el de prueba empieza en Hoy. */
let launchTaken = false

/** Para los tests: cada uno es un arranque. */
export function resetLaunchPlace() {
  launchTaken = false
}

/**
 * Dónde abrir la app al arrancar, o `null` para empezar como siempre. Lo que llega de fuera gana: en la APK,
 * una URL de arranque (el widget, la notificación del sueño); en la web, una pestaña escrita en el hash. Un
 * registro solo si sigue vivo (borrado en el otro móvil, la pestaña sola).
 */
export async function launchPlace(notebook: Notebook, routes: { path: string }[], store: Pick<Store, 'get'>, hash = window.location.hash, child?: PlaceChild, fromGoogle?: string | null): Promise<SavedPlace | null> {
  if (launchTaken) return null
  launchTaken = true
  if (Capacitor.isNativePlatform()) {
    const launch = await CapApp.getLaunchUrl().catch(() => undefined)
    if (launch?.url) return null
  }
  // Al volver de Google (web, 020), también la pantalla desde la que se fue, aunque no se reabra sola (Sincronización).
  const place = readPlace(notebook, routes, Date.now(), child, fromGoogle)
  if (!place) return null
  const hashTab = hash.replace(/^#\//, '')
  if (TAB_NAMES.includes(hashTab) && hashTab !== place.tab) return { tab: hashTab as Tab, path: null, at: place.at }
  const entry = place.path ? matchPath('/registro/:id', place.path) : null
  if (entry) {
    const e = await store.get(entry.id).catch(() => null)
    if (!e || e.deletedAt) return { ...place, path: null }
  }
  return place
}
