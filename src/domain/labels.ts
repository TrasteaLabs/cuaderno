import { isComing } from './calendar'
import type { HealthKind, ProcedureStatus, Reaction } from './types'

/**
 * Los nombres y resúmenes que comparten los tipos. Aparte de `kinds.ts` porque `kinds.ts` deriva de la
 * descripción de cada tipo (`types/<tipo>.ts`) y esas descripciones los usan: así no hay ciclo.
 */

/** Familias visuales y de filtro. */
export type Category = 'memory' | 'health' | 'growth' | 'food' | 'sleep' | 'papers' | 'other'

export const CATEGORY_LABEL: Record<Category, string> = {
  memory: 'Recuerdos',
  health: 'Salud',
  growth: 'Crecimiento',
  food: 'Alimentación',
  sleep: 'Sueño',
  papers: 'Papeles',
  other: 'Otros',
}

export const HEALTH_KIND_LABEL: Record<HealthKind, string> = {
  revision: 'Revisión',
  consulta: 'Consulta',
  urgencias: 'Urgencias',
  enfermedad: 'Enfermedad',
  prueba: 'Prueba',
  medicacion: 'Medicación',
  ingreso: 'Ingreso',
  otro: 'Otro',
}

/** Qué es una visita en una palabra: «Cita» si aún no ha llegado (no tiene tipo, D49); si no, su tipo. */
export function visitKindLabel(v: { date: string | null; time: string | null; createdAt?: string; data: { kind: HealthKind } }): string {
  return isComing(v) ? 'Cita' : HEALTH_KIND_LABEL[v.data.kind]
}

/** Lo mismo para la segunda línea de una fila: `null` si su título ya lo dice («Revisión de los 2 meses») o no tiene. */
export function visitKindNote(v: { date: string | null; time: string | null; createdAt?: string; data: { kind: HealthKind; title?: string } }): string | null {
  const label = visitKindLabel(v)
  return !v.data.title || v.data.title.toLowerCase().startsWith(label.toLowerCase()) ? null : label
}

export const PROCEDURE_STATUS_LABEL: Record<ProcedureStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  hecho: 'Hecho',
  no_aplica: 'No aplica',
}

/** El mismo estado cuando el trámite sigue una ayuda (028): con estas palabras en Papeles, en su ficha y en el Diario. */
export const AID_STATUS_LABEL: Record<ProcedureStatus, string> = {
  pendiente: 'Por pedir',
  en_curso: 'Pedida',
  hecho: 'Concedida',
  no_aplica: 'No nos corresponde',
}

export const REACTION_LABEL: Record<Reaction, string> = {
  ninguna: 'Sin reacción',
  algo: 'Notamos algo',
  diagnosticada: 'Alergia o intolerancia diagnosticada',
  leve: 'Reacción leve',
  moderada: 'Reacción moderada',
  grave: 'Reacción grave',
}

/**
 * Una medida con sus decimales, siempre los mismos, para que las de una lista se comparen de un vistazo (028): el peso con
 * dos («6,40»), o tres si se apuntó en gramos («3,125»); los centímetros y el IMC, con uno («62,0»).
 */
export function formatMeasure(kind: 'weight' | 'length' | 'head' | 'bmi', n: number): string {
  const [min, max] = kind === 'weight' ? [2, 3] : [1, 1]
  return n.toLocaleString('es-ES', { minimumFractionDigits: min, maximumFractionDigits: max })
}

export function measurementSummary(d: { weightKg?: number | null; lengthCm?: number | null; headCm?: number | null }): string {
  const parts: string[] = []
  if (d.weightKg != null) parts.push(`${formatMeasure('weight', d.weightKg)} kg`)
  if (d.lengthCm != null) parts.push(`${formatMeasure('length', d.lengthCm)} cm`)
  if (d.headCm != null) parts.push(`PC ${formatMeasure('head', d.headCm)} cm`)
  return parts.join(' · ')
}

export function firstLine(text: string | undefined, max = 90): string {
  const line = (text ?? '').split('\n').find((l) => l.trim()) ?? ''
  return line.length > max ? line.slice(0, max - 1).trimEnd() + '…' : line
}
