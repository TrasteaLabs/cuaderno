import { today } from '../dates'
import type { TypeSpec } from './registry'

export const vaccineSpec: TypeSpec<'vaccine'> = {
  type: 'vaccine',
  label: 'Vacuna',
  feminine: true,
  category: 'health',
  summarize: (e) => ({ title: e.data.name, subtitle: e.data.place }),
  inTimeline: true,
  capture: [{ kind: 'vaccine', group: 'salud' }],
  validate(d) {
    if (!String(d.data.name ?? '').trim()) return 'Falta el nombre de la vacuna'
    return d.date > today() ? 'Esa fecha aún no ha llegado' : null
  },
}
