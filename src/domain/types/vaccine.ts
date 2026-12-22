import type { TypeSpec } from './registry'

export const vaccineSpec: TypeSpec<'vaccine'> = {
  type: 'vaccine',
  label: 'Vacuna',
  feminine: true,
  category: 'health',
  summarize: (e) => ({ title: e.data.name, subtitle: e.data.place }),
  inTimeline: true,
  capture: [{ kind: 'vaccine', group: 'salud' }],
  validate: (d) => (String(d.data.name ?? '').trim() ? null : 'Falta el nombre de la vacuna'),
}
