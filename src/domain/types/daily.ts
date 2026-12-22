import { firstLine } from '../labels'
import type { TypeSpec } from './registry'

export const dailySpec: TypeSpec<'daily'> = {
  type: 'daily',
  label: 'Foto del día',
  feminine: true,
  category: 'memory',
  summarize: (e) => ({ title: `Día ${e.data.day}`, subtitle: firstLine(e.data.text) || 'Su primer mes, día a día' }),
  inTimeline: true,
  validate: (d) => (d.data.files.length ? null : 'Falta la foto del día'),
}
