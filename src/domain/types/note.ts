import { today as todayIso } from '../dates'
import { firstLine } from '../labels'
import type { TypeSpec } from './registry'

export const noteSpec: TypeSpec<'note'> = {
  type: 'note',
  label: 'Momento',
  category: 'memory',
  summarize(e) {
    if (e.data.letter) return { title: e.data.title || 'Carta', subtitle: e.data.openOn && !e.data.openedEarly && e.data.openOn > todayIso() ? 'Cerrada' : firstLine(e.data.text) }
    return e.data.title ? { title: e.data.title, subtitle: firstLine(e.data.text) } : { title: firstLine(e.data.text) || 'Momento' }
  },
  inTimeline: true,
  capture: [
    { kind: 'letter', group: 'recuerdos' },
    { kind: 'voice', group: 'recuerdos', bornOnly: true },
  ],
  validate: (d) => (String(d.data.text ?? '').trim() || d.data.files.length || String(d.data.title ?? '').trim() ? null : 'Escribid algo o añadid una foto'),
}
