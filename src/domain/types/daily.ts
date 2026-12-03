import { firstLine } from '../labels'
import type { TypeSpec } from './registry'

export const dailySpec: TypeSpec<'daily'> = {
  type: 'daily',
  label: 'Foto del día',
  category: 'memory',
  summarize: (e) => ({ title: `Día ${e.data.day}`, subtitle: firstLine(e.data.text) || 'Su primer mes, día a día' }),
  inTimeline: true,
  validate: (d) => (d.data.files.length ? null : 'Añade la foto del día'),
}
