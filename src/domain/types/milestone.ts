import { firstLine } from '../labels'
import type { TypeSpec } from './registry'

export const milestoneSpec: TypeSpec<'milestone'> = {
  type: 'milestone',
  label: 'Hito',
  category: 'memory',
  summarize: (e) => ({ title: e.data.title, subtitle: firstLine(e.data.text) }),
  inTimeline: true,
  capture: [{ kind: 'milestone', group: 'recuerdos' }],
  validate: (d) => (String(d.data.title ?? '').trim() ? null : 'Falta el título del hito'),
}
