import { isAppointment } from './calendar'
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
export function visitKindLabel(v: { date: string | null; time: string | null; data: { kind: HealthKind } }): string {
  return v.date && isAppointment(v.date, v.time) ? 'Cita' : HEALTH_KIND_LABEL[v.data.kind]
}

export const PROCEDURE_STATUS_LABEL: Record<ProcedureStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  hecho: 'Hecho',
  no_aplica: 'No aplica',
}

export const REACTION_LABEL: Record<Reaction, string> = {
  ninguna: 'Sin reacción',
  algo: 'Notamos algo',
  diagnosticada: 'Alergia o intolerancia diagnosticada',
  leve: 'Reacción leve',
  moderada: 'Reacción moderada',
  grave: 'Reacción grave',
}

const num = (n: number | null | undefined, d: number) => (n == null ? null : n.toLocaleString('es-ES', { maximumFractionDigits: d }))

export function measurementSummary(d: { weightKg?: number | null; lengthCm?: number | null; headCm?: number | null }): string {
  const parts: string[] = []
  if (d.weightKg != null) parts.push(`${num(d.weightKg, 3)} kg`)
  if (d.lengthCm != null) parts.push(`${num(d.lengthCm, 1)} cm`)
  if (d.headCm != null) parts.push(`PC ${num(d.headCm, 1)} cm`)
  return parts.join(' · ')
}

export function firstLine(text: string | undefined, max = 90): string {
  const line = (text ?? '').split('\n').find((l) => l.trim()) ?? ''
  return line.length > max ? line.slice(0, max - 1).trimEnd() + '…' : line
}
