import { ALL_SPECS, specOf, withFallback } from './types/registry'
import type { AnyEntry, RecordType } from './types'
import type { Category } from './labels'

export { CATEGORY_LABEL, firstLine, formatMeasure, HEALTH_KIND_LABEL, measurementSummary, REACTION_LABEL, visitKindLabel, visitKindNote, type Category } from './labels'

/**
 * Lo que la app sabe de cada tipo de registro, sacado de su descripción (`types/registry.ts`). Para un tipo
 * que este móvil no conoce, las tablas dan «Registro» en Otros, nunca `undefined`.
 */

export const TYPE_CATEGORY: Record<RecordType, Category> = withFallback(Object.fromEntries(ALL_SPECS.map((s) => [s.type, s.category])) as Record<RecordType, Category>, specOf('').category)

export const TYPE_LABEL: Record<RecordType, string> = withFallback(Object.fromEntries(ALL_SPECS.map((s) => [s.type, s.label])) as Record<RecordType, string>, specOf('').label)

/** El aviso al eliminar uno: «Vacuna eliminada», «Hito eliminado». */
export const removedMessage = (type: RecordType) => `${TYPE_LABEL[type]} ${specOf(type).feminine ? 'eliminada' : 'eliminado'}`

/** Tipos que aparecen en el Diario. */
export const TIMELINE_TYPES: RecordType[] = ALL_SPECS.filter((s) => s.inTimeline).map((s) => s.type)

/** Título y subtítulo de un registro para listas y el Diario. */
export function summarize(e: AnyEntry): { title: string; subtitle?: string } {
  return specOf(e.type).summarize(e)
}

/** Archivos de un registro (si los tiene). */
export function filesOf(e: AnyEntry): string[] {
  const d = e.data as { files?: string[]; answers?: { audioFileId?: string | null }[] }
  const files = Array.isArray(d.files) ? d.files : []
  // Las respuestas grabadas de una entrevista también son archivos suyos (copias, archivo).
  const audio = Array.isArray(d.answers) ? d.answers.map((a) => a.audioFileId).filter((x): x is string => !!x) : []
  return audio.length ? [...files, ...audio] : files
}
