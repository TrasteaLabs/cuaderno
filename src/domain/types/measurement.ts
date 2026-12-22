import { ageAt } from '../age'
import { parseDecimal } from '../decimal'
import { measurementSummary } from '../labels'
import type { MeasurementData } from '../types'
import type { TypeSpec } from './registry'

/** Peso: si se escribe en gramos (3250) se pasa a kg. */
export function parseWeight(s: string): number | null {
  const n = parseDecimal(s)
  if (n == null) return null
  return n > 100 ? n / 1000 : n
}

export function measurementFromStrings(m: { weight: string; length: string; head: string }): Pick<MeasurementData, 'weightKg' | 'lengthCm' | 'headCm'> {
  return { weightKg: parseWeight(m.weight), lengthCm: parseDecimal(m.length), headCm: parseDecimal(m.head) }
}

export const hasMeasure = (m: Pick<MeasurementData, 'weightKg' | 'lengthCm' | 'headCm'>) => m.weightKg != null || m.lengthCm != null || m.headCm != null

/** Detecta errores de tecleo evidentes (no valora la salud: solo rangos imposibles). */
export function sanityMeasurement(m: Pick<MeasurementData, 'weightKg' | 'lengthCm' | 'headCm'>): string | null {
  if (m.weightKg != null && (m.weightKg < 0.3 || m.weightKg > 40)) return 'El peso no parece correcto (en kg, p. ej. 5,2)'
  if (m.lengthCm != null && (m.lengthCm < 25 || m.lengthCm > 130)) return 'La longitud no parece correcta (en cm)'
  if (m.headCm != null && (m.headCm < 20 || m.headCm > 60)) return 'El perímetro craneal no parece correcto (en cm)'
  return null
}

export const measurementSpec: TypeSpec<'measurement'> = {
  type: 'measurement',
  label: 'Medida',
  feminine: true,
  category: 'growth',
  summarize: (e) => ({ title: measurementSummary(e.data) || 'Medida', subtitle: e.data.note }),
  inTimeline: true,
  capture: [{ kind: 'measurement', group: 'salud' }],
  validate(d) {
    const m = measurementFromStrings(d.measurement!)
    if (!hasMeasure(m)) return 'Apuntad al menos una medida'
    return sanityMeasurement(m)
  },
  prepare(d, { child }) {
    const age = ageAt(child.data.birthDate, d.date)
    return { date: d.date, time: d.time || null, data: { ...d.data, ...measurementFromStrings(d.measurement!), position: d.data.position ?? (age.months < 24 ? 'lying' : 'standing') } }
  },
}
