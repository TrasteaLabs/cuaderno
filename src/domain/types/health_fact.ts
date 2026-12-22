import type { TypeSpec } from './registry'

export const healthFactSpec: TypeSpec<'health_fact'> = {
  type: 'health_fact',
  label: 'Alergia o condición',
  feminine: true,
  category: 'health',
  summarize: (e) => ({ title: e.data.title, subtitle: `${e.data.kind === 'alergia' ? 'Alergia' : e.data.kind === 'intolerancia' ? 'Intolerancia' : 'Condición'}${e.data.status === 'resuelta' ? ' · ya no la tiene' : ''}` }),
  inTimeline: true,
  capture: [{ kind: 'fact', group: 'salud' }],
  validate: (d) => (String(d.data.title ?? '').trim() ? null : 'Falta la alergia o la condición'),
}
