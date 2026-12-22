import { firstLine } from '../labels'
import type { TypeSpec } from './registry'

/** Hasta qué mes hay foto del mes (la de los 3 años es la última). */
const MONTHLY_UNTIL_MONTHS = 36

export const monthlySpec: TypeSpec<'monthly'> = {
  type: 'monthly',
  label: 'Foto del mes',
  feminine: true,
  category: 'memory',
  summarize: (e) => ({ title: e.data.month === 0 ? 'Primeros días' : e.data.month === 1 ? '1 mes' : `${e.data.month} meses`, subtitle: firstLine(e.data.text) }),
  inTimeline: true,
  capture: [{ kind: 'monthly', group: 'recuerdos', bornOnly: true, untilMonths: MONTHLY_UNTIL_MONTHS }],
  validate: (d) => (d.data.files.length ? null : 'Falta la foto del mes'),
}
