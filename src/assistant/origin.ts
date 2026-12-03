import { numbering, reviewedDates, SOURCES, type Article } from '../content/guides/model'
import type { Origin } from './ask'

/**
 * La marca de origen (H17, C6, D89) y qué se guarda como duda (H22). Las pone la app según las herramientas que
 * se han usado, nunca el modelo: «Del cuaderno», la guía con su título, su fuente, su enlace y su fecha, o
 * «Respuesta de IA, sin revisar» cuando no se apoya en ninguna de las dos.
 */

export const ORIGIN_LABEL = { notebook: 'Del cuaderno', ai: 'Respuesta de IA, sin revisar' } as const

export function originLabel(o: Origin): string {
  return o.kind === 'guide' ? o.title : ORIGIN_LABEL[o.kind]
}

/** Las marcas de una respuesta, sin repetir y en el orden en que llegaron; sin ninguna, «IA sin revisar». */
export function answerOrigin(fromTools: (Origin | null | undefined)[]): Origin[] {
  const out: Origin[] = []
  for (const o of fromTools) {
    if (!o || o.kind === 'ai') continue
    if (!out.some((x) => JSON.stringify(x) === JSON.stringify(o))) out.push(o)
  }
  return out.length ? out : [{ kind: 'ai' }]
}

export type AnswerEnd = 'done' | 'cut' | 'aborted' | 'error'

/**
 * Se guarda como duda la respuesta que acaba bien y se apoya en una guía o es de la IA sin revisar; la que solo sale
 * del cuaderno («¿cuánto pesaba al mes?», la tarjeta de la Ficha), no (plan del 005, «Lo que se guarda solo como duda»).
 * Tampoco la que propone apuntar algo (`propose_entries`, 006 P2): no es una duda, es lo que ha pasado.
 */
export function saveAsQuestion(origin: Origin[], end: AnswerEnd, toolsUsed: string[] = []): boolean {
  return end === 'done' && !toolsUsed.includes('propose_entries') && origin.some((o) => o.kind === 'guide' || o.kind === 'ai')
}

/** La marca de una guía de la app: su título, la primera fuente que cita, su enlace y la fecha más antigua. */
export function guideOrigin(article: Article): Origin {
  const ids = [...numbering(article).keys()]
  const source = ids.map((id) => SOURCES.get(id)).find((s) => s?.url) ?? SOURCES.get(ids[0])
  return {
    kind: 'guide',
    title: article.title,
    sourceTitle: source ? `${source.org}: ${source.title}` : article.kicker,
    url: source?.url ?? '',
    reviewedAt: reviewedDates(article)[0] ?? '',
  }
}
