import { ARTICLES } from '../../content/guides'
import { hoursFor, numbering, pointsOf, reviewedDates, SOURCES, type Article, type Basis, type Block, type Sentence } from '../../content/guides/model'
import type { Tool } from '.'
import { guideOrigin } from '../origin'

/**
 * `guides`: una guía de la app (las de Sueño y Alimentación, D29) tal cual, para que el modelo responda con ella y
 * no con lo que sabe (H13, H17). Cada frase lleva sus fuentes como «[n]» y, si su punto verificado es orientativo,
 * lo dice; la marca de origen es la guía, con su fuente, su enlace y su fecha. La fiebre no es una guía (D79): sus
 * señales de alarma las pone la app (`alarms.ts`).
 */

const STATUS = 'Mirando las guías'

/** Lo que dice un bloque, en texto seguido, con sus fuentes numeradas. */
function blockText(b: Block, n: Map<string, number>): string[] {
  const refs = (from: Basis | undefined) => {
    const points = pointsOf(from)
    const nums = [...new Set(points.flatMap((p) => p.sources).map((id) => n.get(id)).filter((x): x is number => x !== undefined))]
    const mark = nums.length ? ` [${nums.join(', ')}]` : ''
    return points.some((p) => p.strength === 'orientativo') ? `${mark} (orientativo)` : mark
  }
  const line = (s: Sentence) => `${s.lead ? `${s.lead} ` : ''}${s.text}${refs(s.from)}`
  switch (b.type) {
    case 'p':
      return b.parts.map(line)
    case 'h3':
      return [`${b.text}:`]
    case 'essentials':
      return [`${b.title}: ${b.items.map(line).join(' ')}`]
    case 'checks':
      return b.items.map(line)
    case 'forms':
      return b.items.map((i) => `${i.title}: ${line(i.text)}`)
    case 'list':
      return [...(b.intro ? [line(b.intro)] : []), ...b.items.map((s) => `- ${line(s)}`)]
    case 'options':
      return b.items.map((i) => `${i.mark === 'si' ? 'Sí' : i.mark === 'no' ? 'No' : 'Con cuidado'}: ${i.title}. ${line(i.text)}${i.list?.length ? ` (${i.list.join(', ')})` : ''}`)
    case 'disagree':
      return [`${b.title} (las fuentes no coinciden): ${b.rows.map((r) => `${r.who}: ${r.what}`).join('; ')}${refs(b.from)}`]
    case 'pair':
      return [`${b.items.map((i) => `${i.title}${i.text ? `: ${i.text}` : ''}`).join(' / ')}${refs(b.from)}`]
    case 'tiles':
      return [`${b.crossed ? 'Nada de: ' : ''}${b.items.map((i) => i.text).join('; ')}${refs(b.from)}`]
    case 'chips':
      return [`${b.items.join(', ')}${refs(b.from)}`]
    case 'figure':
      return [b.caption, ...(b.legend ?? []).map(line), ...(b.note ? [line(b.note)] : [])]
    case 'hours': {
      const h = hoursFor(b.band)
      return h ? [`Horas de sueño al día a esta edad: entre ${h.min} y ${h.max} h`] : []
    }
    default:
      return []
  }
}

export function guideContent(a: Article) {
  const n = numbering(a)
  const sections = [
    ...(a.intro?.length ? [{ title: 'Lo esencial', blocks: a.intro }] : []),
    ...a.sections.map((s) => ({ title: s.title, blocks: s.blocks })),
  ]
    .map((s) => ({ title: s.title, text: s.blocks.flatMap((b) => blockText(b, n)).join(' ') }))
    .filter((s) => s.text.trim())
  const full = {
    title: a.title,
    deck: a.deck,
    reviewedAt: reviewedDates(a)[0] ?? null,
    note: 'Información general de la guía de la app; no describe a este bebé. Cítala tal cual, con sus fuentes.',
    sections,
    sources: [...n].map(([id, num]) => {
      const s = SOURCES.get(id)
      return { n: num, org: s?.org ?? id, title: s?.title ?? id, ...(s?.url ? { url: s.url } : {}) }
    }),
  }
  if (JSON.stringify(full).length <= GUIDE_MAX_CHARS) return full
  // Una guía larga (Comer de 6 a 8 meses): primero las fuentes sin título y, si aún no cabe, se quitan apartados
  // desde el final, nombrados para que la familia los lea en la app, en vez de cortarla a media frase
  // (MAX_RESULT_CHARS). Nunca los de seguridad ni el primero (revisión de P3).
  const compact = { ...full, sources: full.sources.map(({ n: num, org, url }) => ({ n: num, org, ...(url ? { url } : {}) })), omitted: [] as string[] }
  for (let i = compact.sections.length - 1; i > 0 && JSON.stringify(compact).length > GUIDE_MAX_CHARS; i--) {
    if (KEEP.test(compact.sections[i].title)) continue
    compact.omitted.unshift(compact.sections[i].title)
    compact.sections = compact.sections.filter((_, j) => j !== i)
  }
  if (compact.omitted.length) compact.note += ` Los apartados de «omitted» no caben aquí: están en la guía de la app.`
  return compact
}

/** Por debajo del tope de un resultado (`MAX_RESULT_CHARS`, 6000), con margen. */
const GUIDE_MAX_CHARS = 5800
/** Los apartados que no se quitan nunca de una guía larga. */
const KEEP = /segur|riesgo|evitar|atragant|consultar|alarma/i

export const guidesTool: Tool = {
  def: {
    name: 'guides',
    description: `Una guía de la app, con sus frases y sus fuentes. Úsala para cualquier pregunta de sueño o de alimentación antes de responder con lo que sepas. Temas: ${ARTICLES.map((a) => `${a.id} (${a.title})`).join('; ')}.`,
    parameters: {
      type: 'object',
      properties: { topic: { type: 'string', enum: ARTICLES.map((a) => a.id), description: 'El id de la guía' } },
      required: ['topic'],
    },
  },
  async run(raw) {
    const { topic } = raw as { topic: string }
    const article = ARTICLES.find((a) => a.id === topic)!
    return { content: guideContent(article), origin: guideOrigin(article), status: STATUS }
  },
}
