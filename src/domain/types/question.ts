import type { QuestionOrigin } from '../types'
import type { TypeSpec } from './registry'

/**
 * La duda (005, H22): una pregunta de crianza con su respuesta, que el asistente guarda sola al acabar (solo lo hace
 * `src/assistant/writes.ts`). No sale en el Diario, en Hoy, en el calendario ni en «+»; se ve en Dudas (P7) y en la
 * hoja de registro, con su vista propia.
 */
export const questionSpec: TypeSpec<'question'> = {
  type: 'question',
  label: 'Duda',
  feminine: true,
  category: 'health',
  summarize: (e) => {
    // Una duda de otra versión puede traer otros campos: sin pregunta, «Duda».
    const title = typeof e.data.question === 'string' && e.data.question.trim() ? e.data.question.trim() : 'Duda'
    return e.data.forPediatrician === true ? { title, subtitle: 'Para preguntar al pediatra' } : { title }
  },
}

/** Lo que dice cada marca de origen: lo mismo que en la conversación (`ORIGIN_LABEL` de `src/assistant/origin.ts`). */
export function questionOriginLabel(o: QuestionOrigin): string {
  return o.kind === 'guide' ? o.title : o.kind === 'notebook' ? 'Del cuaderno' : 'Respuesta de IA, sin revisar'
}
