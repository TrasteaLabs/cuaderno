import { firstLine } from '../labels'
import type { TypeSpec } from './registry'

/** Hasta qué mes hay foto del mes (la de los 3 años es la última). */
export const MONTHLY_UNTIL_MONTHS = 36

export const monthlySpec: TypeSpec<'monthly'> = {
  type: 'monthly',
  label: 'Mes a mes',
  category: 'memory',
  summarize: (e) => ({ title: e.data.month === 0 ? 'Primeros días' : e.data.month === 1 ? '1 mes' : `${e.data.month} meses`, subtitle: firstLine(e.data.text) }),
  inTimeline: true,
  capture: [{ kind: 'monthly', group: 'recuerdos', untilMonths: MONTHLY_UNTIL_MONTHS }],
  validate: (d) => (d.data.files.length ? null : 'Añade la foto del mes'),
}
