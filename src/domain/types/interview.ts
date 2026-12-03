import type { TypeSpec } from './registry'

export const interviewSpec: TypeSpec<'interview'> = {
  type: 'interview',
  label: 'Entrevista de cumpleaños',
  category: 'memory',
  summarize: (e) => ({ title: `Su entrevista de los ${e.data.age} años`, subtitle: `${e.data.answers.filter((a) => a.text || a.audioFileId).length} respuestas` }),
  inTimeline: true,
  validate: (d) => (d.data.answers.some((a) => a.text?.trim() || a.audioFileId) ? null : 'Escribe o graba al menos una respuesta'),
}
