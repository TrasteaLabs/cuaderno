import { ofAge } from '../memories'
import { plural } from '../plural'
import type { TypeSpec } from './registry'

export const interviewSpec: TypeSpec<'interview'> = {
  type: 'interview',
  label: 'Entrevista de cumpleaños',
  feminine: true,
  category: 'memory',
  summarize: (e) => ({ title: `Su entrevista ${ofAge(e.data.age, 'de los')}`, subtitle: plural(e.data.answers.filter((a) => a.text || a.audioFileId).length, 'respuesta', 'respuestas') }),
  inTimeline: true,
  validate: (d) => (d.data.answers.some((a) => a.text?.trim() || a.audioFileId) ? null : 'Escribid o grabad al menos una respuesta'),
}
