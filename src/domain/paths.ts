import type { RecordType } from './types'
import type { ProviderId } from '../assistant/provider'

/** Una ruta de la app. Solo la fabrica `to`: así `tsc` señala cada cadena escrita a mano. */
export type Path = string & { readonly __path: unique symbol }

type Query = Record<string, string | number | boolean | undefined>

function path(p: string): Path {
  return p as Path
}

/** `{ letter: true, month: 3 }` → `?letter=1&month=3`; lo `undefined` o `false` no sale. Codifica con `URLSearchParams` (un `#` o un `&` en un título no rompen el hash). */
function query(params?: Query): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v === undefined || v === false) continue
    q.set(k, v === true ? '1' : String(v))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

/** Todas las rutas de la app (las pantallas están en `src/app/routes.tsx`). */
export const to = {
  entry: (id: string) => path(`/registro/${id}`),
  edit: (id: string) => path(`/editar/${id}`),
  create: (type: RecordType, params?: Query) => path(`/nuevo/${type}${query(params)}`),
  search: path('/buscar'),
  calendar: (params?: { dia?: string }) => path(`/calendario${query(params)}`),
  vaccines: path('/vacunas'),
  profile: path('/perfil'),
  /** Añadir otro hijo al cuaderno (017). */
  addChild: path('/hijo-nuevo'),
  papers: path('/papeles'),
  aid: (id: string) => path(`/ayudas/${id}`),
  ficha: path('/ficha'),
  consultations: path('/consultas'),
  medications: path('/medicacion'),
  contacts: path('/contactos'),
  growth: path('/crecimiento'),
  /** El sueño (D115): hoy, o ese `dia` (desde el Diario), o en la semana. */
  sleep: (params?: { dia?: string; vista?: 'semana' | 'evolucion' }) => path(`/sueno${query(params)}`),
  sleepGuide: path('/sueno/guia'),
  settings: path('/ajustes'),
  notifications: path('/avisos'),
  feeding: path('/alimentacion'),
  feedingGuide: path('/alimentacion/guia'),
  guide: (id: string) => path(`/guia/${id}`),
  food: (id: string) => path(`/alimento/${encodeURIComponent(id)}`),
  months: path('/recuerdos/meses'),
  /** Los meses abiertos por un capítulo (`-1`: el embarazo). */
  chapter: (cap: number) => path(`/recuerdos/meses${query({ cap })}`),
  firstMonth: path('/recuerdos/primer-mes'),
  month: (n: number) => path(`/recuerdos/mes/${n}`),
  moments: path('/recuerdos/momentos'),
  milestones: path('/recuerdos/hitos'),
  letters: path('/recuerdos/cartas'),
  voice: path('/recuerdos/voz'),
  /** Con `nueva`, con la hoja de una palabra nueva abierta (desde «+»); con `dia`, en el mes de ese día (desde el Diario). */
  words: (params?: { nueva?: boolean; dia?: string }) => path(`/recuerdos/palabras${query(params)}`),
  interviews: path('/recuerdos/entrevistas'),
  albums: path('/recuerdos/albumes'),
  album: (id: string) => path(`/recuerdos/album${query({ id })}`),
  /** Un álbum sugerido que aún no se ha guardado. */
  albumIdea: (rec: string) => path(`/recuerdos/album${query({ rec })}`),
  together: path('/recuerdos/juntas'),
  /** Con `formulario`, la foto vuelve al formulario que la abrió (`cameraReturn.ts`). */
  camera: (params?: { mes?: number; dia?: number; formulario?: boolean }) => path(`/recuerdos/camara${query(params)}`),
  photoChoice: (params?: { dia?: number; mes?: number }) => path(`/recuerdos/foto${query(params)}`),
  archive: path('/ajustes/archivo'),
  backup: path('/ajustes/copia'),
  sync: path('/ajustes/sincronizar'),
  device: path('/ajustes/movil'),
  /** Solo en Android (021): la versión instalada y las nuevas de GitHub. */
  updates: path('/ajustes/actualizaciones'),
  demo: path('/ajustes/prueba'),
  storage: path('/ajustes/almacenamiento'),
  // El asistente (005): la conversación, que abre la tortuga.
  assistant: () => path('/asistente'),
  assistantSettings: () => path('/ajustes/asistente'),
  /** El aviso previo de un proveedor (H2): qué sale de este móvil y a quién; su botón es la aceptación. */
  assistantNotice: (provider: ProviderId) => path(`/ajustes/asistente/aviso/${provider}`),
  doubts: () => path('/dudas'),
  /** «Para el pediatra» (006 P6); con `visitId`, desde la hoja de esa visita futura (`?cita=`). */
  pediatrician: (visitId?: string) => path(`/pediatra${query({ cita: visitId })}`),
} as const

/** Encaja una ruta con un patrón tipo `/registro/:id`. */
export function matchPath(pattern: string, candidate: string): Record<string, string> | null {
  const [cleanPath, q] = candidate.split('?')
  const p = pattern.split('/').filter(Boolean)
  const a = cleanPath.split('/').filter(Boolean)
  if (p.length !== a.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i])
    else if (p[i] !== a[i]) return null
  }
  if (q) for (const [k, v] of new URLSearchParams(q)) params[k] = v
  return params
}

/** Si una ruta guardada (un aviso programado por una versión anterior) sigue teniendo pantalla. */
export function isKnownPath(routes: { path: string }[], candidate: string): candidate is Path {
  return routes.some((r) => matchPath(r.path, candidate) !== null)
}
