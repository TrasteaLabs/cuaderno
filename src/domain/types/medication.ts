import { scheduleText } from '../medication'
import type { MedicationData } from '../types'
import type { TypeSpec } from './registry'

/** Una pauta con aviso necesita la hora de la primera toma; la fecha de fin, no antes del inicio. */
export function medicationError(m: MedicationData, date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Falta el día de la primera toma'
  if (m.everyHours && !time) return 'Falta la hora de la primera toma'
  if (m.endDate && m.endDate < date) return 'El último día es anterior a la primera toma'
  return null
}

export const medicationSpec: TypeSpec<'medication'> = {
  type: 'medication',
  label: 'Medicación',
  feminine: true,
  category: 'health',
  summarize: (e) => ({ title: e.data.name, subtitle: scheduleText(e) }),
  childTypes: ['dose'],
  inTimeline: true,
  capture: [{ kind: 'medication', group: 'salud' }],
  validate(d) {
    if (!String(d.data.name ?? '').trim()) return 'Falta el nombre de la medicina'
    return medicationError(d.data, d.date, d.time)
  },
  // «Si hace falta» no tiene hora de primera toma.
  prepare: (d) => ({ date: d.date, time: d.data.everyHours ? d.time || null : null, data: d.data }),
}
