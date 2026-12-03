import { contactLabel } from '../contacts'
import type { TypeSpec } from './registry'

export const contactSpec: TypeSpec<'contact'> = {
  type: 'contact',
  label: 'Médico o centro',
  category: 'papers',
  summarize: (e) => ({ title: e.data.name, subtitle: [contactLabel(e.data), e.data.center].filter(Boolean).join(' · ') }),
  validate(d) {
    if (!String(d.data.name ?? '').trim()) return 'Falta el nombre'
    if (d.data.kind === 'escuela') return null
    return String(d.data.role ?? '').trim() ? null : 'Escribe qué es (en «Otro»)'
  },
}
