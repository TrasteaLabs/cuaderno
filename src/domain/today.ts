import { addDays, diffDays } from './dates'
import type { IsoDate } from './types'

/**
 * Hoy por etapas (01 §4, D68): Hoy es una lista de bloques, cada uno con su razón para estar. El
 * sueño deja de ser el destacado tras diez días sin apuntarse y queda una fila; «Esta semana», con
 * sus fotos, ocupa su sitio. Nada de esto pide apuntar: si no se apunta sueño, no se insiste.
 */
export type TodayBlock =
  | 'expecting' // aún no ha nacido: la tarjeta con la fecha prevista y «Ha nacido»
  | 'medication' // pautas activas, antes que nada
  | 'sleep' // el bloque del sueño con el arco, destacado
  | 'sleep-row' // una fila discreta «Apuntar el sueño», cuando el sueño ya no es el destacado
  | 'pending'
  | 'upcoming'
  | 'week' // «Esta semana»: sus fotos de los últimos 7 días
  | 'past' // «Tal día como hoy»
  | 'development' // una idea de los CDC de su edad sin apuntar
  | 'ideas' // ideas para su etapa (medir, alimento…)
  | 'first-steps' // el cuaderno casi vacío: «Apuntar lo primero»

export interface TodayFacts {
  born: boolean
  ageDays: number
  day: IsoDate
  /** La fecha del último registro de sueño. */
  lastSleepDate: IsoDate | null
  /** Hay un sueño sin `end`. */
  sleepRunning: boolean
  activeMeds: number
  pending: number
  upcoming: number
  /** Recuerdos con foto o vídeo fechados en [day-6, day]. */
  weekPhotos: number
  hasPast: boolean
  developmentIdea: boolean
  ideas: number
  /** Registros del cuaderno. */
  total: number
}

export const SLEEP_FEATURED_DAYS = 10
export const SLEEP_ROW_MAX_AGE_DAYS = 3 * 365

/** El sueño sigue siendo el destacado mientras se apunte (o el cronómetro corra), y los primeros diez días de vida. */
export function sleepFeatured(f: Pick<TodayFacts, 'ageDays' | 'day' | 'lastSleepDate' | 'sleepRunning'>): boolean {
  return f.sleepRunning || f.ageDays < SLEEP_FEATURED_DAYS || (f.lastSleepDate != null && diffDays(f.lastSleepDate, f.day) <= SLEEP_FEATURED_DAYS)
}

/** Qué bloques tiene Hoy y en qué orden. Cada uno con su razón para estar (01 §4). */
export function todayBlocks(f: TodayFacts): TodayBlock[] {
  const blocks: TodayBlock[] = []
  if (!f.born) {
    blocks.push('expecting')
    if (f.pending > 0) blocks.push('pending')
    if (f.upcoming > 0) blocks.push('upcoming')
    if (f.ideas > 0) blocks.push('ideas')
    if (f.total <= 1) blocks.push('first-steps')
    return blocks
  }
  const sleep = sleepFeatured(f)
  // Con el cuaderno casi vacío, solo el primer paso (y el sueño, si toca: los diez primeros días o el cronómetro):
  // sin tres «aún no…» delante de «Apuntar lo primero». Antes de nacer, sí: los trámites y lo próximo ya sirven.
  if (f.total <= 1) return sleep ? ['sleep', 'first-steps'] : ['first-steps']
  if (f.activeMeds > 0) blocks.push('medication')
  // Un solo destacado: el sueño o, cuando el sueño se va, la semana.
  if (sleep) blocks.push('sleep')
  else if (f.weekPhotos > 0) blocks.push('week')
  if (f.pending > 0) blocks.push('pending')
  if (f.upcoming > 0) blocks.push('upcoming')
  if (sleep && f.weekPhotos > 0) blocks.push('week')
  if (!sleep && f.ageDays < SLEEP_ROW_MAX_AGE_DAYS) blocks.push('sleep-row')
  if (f.hasPast) blocks.push('past')
  if (f.developmentIdea) blocks.push('development')
  if (f.ideas > 0) blocks.push('ideas')
  return blocks
}

/** Ventana de «Esta semana»: los 7 días que acaban hoy. */
export function weekWindow(day: IsoDate): { from: IsoDate; to: IsoDate } {
  return { from: addDays(day, -6), to: day }
}
