import development from '../content/development.json'
import type { ChildData, Entry } from './types'
import { gendered } from './gender'

/**
 * Su desarrollo (D56): los hitos son solo del desarrollo. Las ideas salen de los indicadores de los
 * CDC (lo que hace la mayoría, el 75 %, al llegar a cada edad; verificados) y de las sugerencias de la
 * investigación (primeros pasos, primer diente…). La app no valora: enseña la referencia con su
 * fuente y la fecha en que ella lo hizo, sin contar lo que «falta».
 */

export type Area = 'social' | 'lenguaje' | 'cognitivo' | 'movimiento'
export const AREAS: Area[] = ['social', 'lenguaje', 'cognitivo', 'movimiento']
/** Los nombres de las áreas, cortos para la pantalla (los largos están en el contenido). */
export const AREA_LABEL: Record<Area, string> = { social: 'Social y emocional', lenguaje: 'Habla y comunicación', cognitivo: 'Aprendizaje', movimiento: 'Movimiento' }

export interface CheckpointItem {
  id: string
  area: Area
  text: string
}

export interface Checkpoint {
  months: number
  label: string
  sources: string[]
  items: CheckpointItem[]
}

export interface Suggestion {
  id: string
  title: string
  months: number | null
  range: [number, number] | null
  basis: string
  sources: string[]
  checkpointIds: string[]
  motorIds: string[]
}

export interface MotorWindow {
  id: string
  name: string
  p1: number
  median: number
  p99: number
  sources: string[]
}

export const CHECKPOINTS = development.checkpoints as Checkpoint[]
export const SUGGESTIONS = development.suggestions as Suggestion[]
export const MOTOR = development.motor as MotorWindow[]
export const DEVELOPMENT_REVIEWED_AT = development.reviewedAt
export const DEVELOPMENT_SOURCES = development.sources
export const DEVELOPMENT_MEANING = development.meaning
export const DEVELOPMENT_DISCLAIMER = development.disclaimer
export const WHEN_TO_CONSULT = development.whenToConsult

/** Ideas de antes de D56 que son del desarrollo, con su nombre de ahora (los hitos guardados no cambian). */
const LEGACY: Record<string, string> = {
  'primera-carcajada': 'primera-risa',
  'se-sienta': 'sentarse-sola',
  gatea: 'gatear',
  'dice-mama-papa': 'primera-palabra',
  'come-sola': 'come-cuchara',
}
const current = (id: string) => LEGACY[id] ?? id

const ITEMS = new Map(CHECKPOINTS.flatMap((c) => c.items.map((i) => [i.id, { ...i, months: c.months }] as const)))
const SUGG = new Map(SUGGESTIONS.map((s) => [s.id, s]))

/** Las listas dicen «contento/a»: lo resuelve la ayuda de género de toda la app (016). */
export { gendered }

/** Edad de la lista que toca mirar: la siguiente que va a cumplir (con 4 meses y 28 días, la de 6). */
export function nextCheckpoint(ageMonths: number): Checkpoint {
  return CHECKPOINTS.find((c) => c.months > ageMonths) ?? CHECKPOINTS[CHECKPOINTS.length - 1]
}

export function checkpointLabel(months: number): string {
  if (months >= 24 && months % 12 === 0) return `${months / 12} años`
  return `${months} meses`
}

/** El título con que se apunta una idea (una sugerencia o un indicador). */
export function ideaTitle(id: string, sex: ChildData['sex']): string | null {
  const s = SUGG.get(current(id))
  if (s) return gendered(s.title, sex)
  const i = ITEMS.get(id)
  return i ? gendered(i.text, sex) : null
}

/** Si una idea es del desarrollo (de las listas o de las sugerencias de la investigación). */
export const isDevelopmentIdea = (id: string | null | undefined) => !!id && (SUGG.has(current(id)) || ITEMS.has(id))

/**
 * Qué ideas cubre un hito ya apuntado: la suya y, si es una sugerencia, los indicadores que le
 * corresponden (la primera sonrisa es «Sonríe cuando le hablas» de los 2 meses), y al revés.
 */
export function coveredIds(suggestionId: string | null | undefined): string[] {
  if (!suggestionId) return []
  const s = SUGG.get(current(suggestionId))
  if (s) return [s.id, ...s.checkpointIds]
  const bySugg = SUGGESTIONS.filter((x) => x.checkpointIds.includes(suggestionId)).map((x) => x.id)
  return [suggestionId, ...bySugg]
}

/** El hito con que se apuntó cada idea (el primero, si hay dos). */
export function doneMap(milestones: Entry<'milestone'>[]): Map<string, Entry<'milestone'>> {
  const map = new Map<string, Entry<'milestone'>>()
  const sorted = [...milestones].sort((a, b) => ((a.date ?? '') < (b.date ?? '') ? -1 : 1))
  for (const m of sorted) for (const id of coveredIds(m.data.suggestionId)) if (!map.has(id)) map.set(id, m)
  return map
}

/** La ventana de la OMS de un hito motor, si la tiene («la mitad, hacia los 12 meses; entre 8,2 y 17,6»). */
export function motorWindowOf(suggestionId: string | null | undefined): MotorWindow | null {
  const id = suggestionId ? SUGG.get(current(suggestionId))?.motorIds[0] : undefined
  return id ? (MOTOR.find((w) => w.id === id) ?? null) : null
}

export interface IdeaGroup {
  label: string
  ideas: { id: string; title: string }[]
}

/**
 * Ideas para el formulario de un hito: primero, las sugerencias de la investigación hasta la edad de
 * la siguiente lista; después, los indicadores de esa lista y de la anterior, por áreas. Sin las ya
 * apuntadas (`done`).
 */
export function milestoneIdeas(ageMonths: number, sex: ChildData['sex'], done: Set<string>): IdeaGroup[] {
  const next = nextCheckpoint(ageMonths)
  const prev = [...CHECKPOINTS].reverse().find((c) => c.months < next.months)
  const sugg = SUGGESTIONS.filter((s) => (s.months ?? s.range?.[0] ?? 0) <= next.months && !done.has(s.id)).map((s) => ({ id: s.id, title: gendered(s.title, sex) }))
  const groups: IdeaGroup[] = sugg.length ? [{ label: 'Lo más apuntado', ideas: sugg }] : []
  for (const c of [prev, next].filter((c): c is Checkpoint => !!c)) {
    const ideas = c.items.filter((i) => !done.has(i.id)).map((i) => ({ id: i.id, title: gendered(i.text, sex) }))
    if (ideas.length) groups.push({ label: `Hacia los ${checkpointLabel(c.months)}`, ideas })
  }
  return groups
}

/** La edad de una sugerencia, para saber de qué tramo es: la suya o, si es una ventana, su final. */
const suggestionAge = (s: Suggestion) => s.months ?? s.range?.[1] ?? 0

/**
 * De dónde sale una idea, para decirlo junto a ella: la lista de los CDC de su tramo o, si es una sugerencia,
 * lo más apuntado en ese tramo (por la lista que lo cierra: «De pie con apoyo» es de 7,4 meses, del tramo de los 9).
 */
export function ideaSource(id: string): string | null {
  const item = ITEMS.get(id)
  if (item) return `De la lista de los ${checkpointLabel(item.months)} de los CDC`
  const s = SUGG.get(current(id))
  if (!s) return null
  const tramo = CHECKPOINTS.find((c) => c.months >= suggestionAge(s)) ?? CHECKPOINTS[CHECKPOINTS.length - 1]
  return `Lo más apuntado hacia los ${checkpointLabel(tramo.months)}`
}

/**
 * La idea de «Su desarrollo» en Hoy: el primer indicador sin apuntar de la lista de los CDC que viene
 * (`nextCheckpoint`) o, si no queda ninguno, una sugerencia de la investigación cuya edad esté entre la
 * lista anterior y la siguiente. Nunca una de más de un tramo atrás: a los 2 años no se propone «Primera
 * sonrisa» (`milestoneIdeas` sí la devolvería, porque lista todo lo no apuntado hasta la edad).
 */
export function developmentIdea(ageMonths: number, sex: ChildData['sex'], done: Set<string>): { id: string; title: string } | null {
  const next = nextCheckpoint(ageMonths)
  const item = next.items.find((i) => !done.has(i.id))
  if (item) return { id: item.id, title: gendered(item.text, sex) }
  const prev = [...CHECKPOINTS].reverse().find((c) => c.months < next.months)
  const sugg = SUGGESTIONS.find((s) => !done.has(s.id) && suggestionAge(s) > (prev?.months ?? -1) && suggestionAge(s) <= next.months)
  return sugg ? { id: sugg.id, title: gendered(sugg.title, sex) } : null
}
