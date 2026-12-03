import { toIsoTime, today } from './dates'
import type { DataByType, Entry, MedicationData, RecordType } from './types'

/** Una medicina en un formulario: la pauta y la primera toma (fecha y hora del registro). */
export interface MedLine {
  id?: string
  date: string
  time: string
  data: MedicationData
}

/** Estado editable de un formulario. */
export interface Draft<K extends RecordType = RecordType> {
  type: K
  date: string
  time: string
  /** La hora la puso la app (la actual), no el usuario. */
  autoTime?: boolean
  data: DataByType[K]
  /** Revisión/consulta: medidas tomadas y vacunas puestas en la misma visita. */
  measurement?: { id?: string; weight: string; length: string; head: string }
  vaccines?: { id?: string; name: string; doseIds: string[]; lot: string }[]
  /** Visita: las medicinas que mandaron (D45). */
  medications?: MedLine[]
}

/** Lo común de un borrador nuevo: el día pedido (sin hora) o ahora, con la hora puesta por la app. */
export function draftBase<K extends RecordType>(type: K, params: Record<string, string>, now: Date) {
  const date = params.date ?? today(now)
  const time = params.date ? '' : toIsoTime(now)
  return { type, date, time, autoTime: !!time }
}

/** El borrador de un registro tal como está: su fecha y hora y una copia de sus datos. */
export function entryDraft<K extends RecordType>(e: Entry<K>): Draft<K> {
  return { type: e.type, date: e.date ?? today(), time: e.time ?? '', data: structuredClone(e.data) }
}

/** Una cifra guardada como se escribe en el campo: 5.25 → «5,25»; sin cifra, vacío. */
export const decimalText = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

/** Quita textos vacíos y espacios sobrantes (datos más limpios y búsquedas mejores). */
export function clean(value: unknown): unknown {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) return value.map(clean)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      const c = clean(v)
      if (c === '' || c === undefined) continue
      out[k] = c
    }
    return out
  }
  return value
}
