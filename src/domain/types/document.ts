import type { TypeSpec } from './registry'

export const documentSpec: TypeSpec<'document'> = {
  type: 'document',
  label: 'Documento',
  category: 'papers',
  summarize: (e) => ({ title: e.data.title, subtitle: e.data.number }),
  inTimeline: true,
  capture: [{ kind: 'document', group: 'recuerdos' }],
  validate: (d) => (String(d.data.title ?? '').trim() ? null : 'Ponle un nombre'),
}
