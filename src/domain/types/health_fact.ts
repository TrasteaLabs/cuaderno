import type { TypeSpec } from './registry'

export const healthFactSpec: TypeSpec<'health_fact'> = {
  type: 'health_fact',
  label: 'Alergia o condición',
  category: 'health',
  summarize: (e) => ({ title: e.data.title, subtitle: `${e.data.kind === 'alergia' ? 'Alergia' : e.data.kind === 'intolerancia' ? 'Intolerancia' : 'Condición'}${e.data.status === 'resuelta' ? ' · resuelta' : ''}` }),
  inTimeline: true,
  capture: [{ kind: 'fact', group: 'salud' }],
  validate: (d) => (String(d.data.title ?? '').trim() ? null : 'Falta a qué es alérgica o qué condición es'),
}
