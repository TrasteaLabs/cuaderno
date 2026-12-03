import { PROCEDURE_STATUS_LABEL } from '../labels'
import type { ProcedureData } from '../types'
import type { TypeSpec } from './registry'

export const procedureSpec: TypeSpec<'procedure'> = {
  type: 'procedure',
  label: 'Trámite',
  category: 'papers',
  summarize: (e) => ({ title: e.data.title, subtitle: PROCEDURE_STATUS_LABEL[e.data.status] }),
  inTimeline: true,
  capture: [{ kind: 'procedure', group: 'recuerdos' }],
  validate: (d) => (String(d.data.title ?? '').trim() ? null : 'Ponle un nombre'),
  // Cada cambio de estado queda en su historial, con cuándo.
  prepare(d, { existing }) {
    const p: ProcedureData = d.data
    const prev = existing?.data
    const data = !prev || prev.status !== p.status ? { ...p, history: [...(prev?.history ?? []), { status: p.status, at: new Date().toISOString() }] } : p
    return { date: d.date, time: d.time || null, data }
  },
}
