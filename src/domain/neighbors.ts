import type { AnyEntry, RecordType } from './types'
import { MEMORY_TYPES } from './memories'

/**
 * Con qué registros se pasa deslizando a los lados desde uno (SU-09): los de su misma clase, por fecha.
 * Los recuerdos van juntos (momentos, hitos, fotos del mes y entrevistas); visitas, sueños, alimentos y
 * fotos del día, cada uno con los suyos. Lo que cuelga de otro (medidas, vacunas) y las cartas, no.
 */
export function swipeTypes(e: AnyEntry): RecordType[] | null {
  if (e.parentId || !e.date) return null
  if (e.type === 'note' && e.data.letter) return null
  if (MEMORY_TYPES.includes(e.type)) return MEMORY_TYPES
  if (e.type === 'health' || e.type === 'sleep' || e.type === 'food_try' || e.type === 'daily') return [e.type]
  return null
}

const key = (e: AnyEntry) => `${e.date} ${e.time ?? ''} ${e.createdAt} ${e.id}`

/** El anterior (más antiguo) y el siguiente (más reciente) de `e` entre `list`. */
export function entryNeighbors(e: AnyEntry, list: AnyEntry[]): { prev: string | null; next: string | null } {
  const types = swipeTypes(e)
  if (!types) return { prev: null, next: null }
  const same = list.filter((o) => o.id === e.id || (types.includes(o.type) && !o.deletedAt && swipeTypes(o) && o.childId === e.childId))
  if (!same.some((o) => o.id === e.id)) same.push(e)
  same.sort((a, b) => key(a).localeCompare(key(b)))
  const i = same.findIndex((o) => o.id === e.id)
  return { prev: same[i - 1]?.id ?? null, next: same[i + 1]?.id ?? null }
}
