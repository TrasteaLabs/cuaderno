import sleep from '../sleep.json'
import feeding from '../feeding.json'
import prep from '../feedingPrep.json'
import type { Picto } from '../../domain/foodPrep'
import type { Path } from '../../domain/paths'

/**
 * Guías como artículos (S8, D29). El texto de un artículo está redactado para leerse seguido, pero
 * no añade nada: cada frase dice de qué punto verificado sale (`from`, el principio exacto de su
 * texto en sleep.json, feeding.json o feedingPrep.json). De ahí salen sus fuentes, su numeración y si
 * es orientativa. Un test comprueba que cada `from` existe y que ningún punto verificado se queda
 * fuera de las guías.
 */

export type Strength = 'consenso' | 'recomendacion' | 'orientativo'

/** Uno o varios principios de puntos verificados. */
export type Basis = string | string[]

/** Una frase. `lead` va en negrita al principio. Sin `from` solo puede ser un enlace entre ideas. */
export interface Sentence {
  text: string
  lead?: string
  from?: Basis
}

export type FigureId = 'cuna' | 'temperatura' | 'empezar' | 'texturas' | 'veces'
export type TileIcon = 'sentada' | 'interes' | 'coge' | 'traga' | 'sal' | 'azucar' | 'miel' | 'edulcorantes'

export type Block =
  /** Párrafo de texto seguido. */
  | { type: 'p'; parts: Sentence[]; muted?: boolean }
  /** Subtítulo dentro de un apartado. */
  | { type: 'h3'; text: string }
  /** El resumen destacado de la guía (uno como mucho). No lleva números: resume lo de abajo. */
  | { type: 'essentials'; title: string; items: Sentence[] }
  /** Lista de comprobación: cosas que se hacen siempre. */
  | { type: 'checks'; items: Sentence[] }
  /** Lista simple (señales, situaciones). */
  | { type: 'list'; intro?: Sentence; items: Sentence[] }
  /** Opciones comparadas: lo recomendado, con cuidado y nunca. */
  | { type: 'options'; items: { mark: 'si' | 'cuidado' | 'no'; title: string; text: Sentence; list?: string[] }[] }
  /** Las fuentes no coinciden: se dice dónde y en qué. Aquí sí se nombra a cada organismo. */
  | { type: 'disagree'; title: string; rows: { who: string; what: string }[]; from: Basis }
  /** Dos ideas enfrentadas (arcada / atragantamiento; vosotros / ella). */
  | { type: 'pair'; from: Basis; items: { label?: string; title: string; text?: string; tone?: 'accent' | 'danger' }[] }
  /** Señales o ideas cortas con un dibujo. */
  | { type: 'tiles'; from: Basis; items: { icon: TileIcon; text: string }[]; crossed?: boolean }
  /** Grupo de alimentos destacados. */
  | { type: 'chips'; from: Basis; items: string[] }
  /** Una ilustración que explica algo; su leyenda lleva las fuentes. */
  | { type: 'figure'; figure: FigureId; caption: string; from?: Basis; legend?: Sentence[]; note?: Sentence }
  /** Las formas de ofrecer los alimentos, con sus pictogramas. */
  | { type: 'forms'; items: { picto: Picto; title: string; text: Sentence }[] }
  /** Bloques que salen tal cual de los datos verificados (no se redactan aquí). */
  | { type: 'meal' }
  | { type: 'avoid' }
  | { type: 'hours'; band: string }
  /** Enlace a otra guía o a una pantalla de la app. */
  | { type: 'link'; label: string; to: Path; detail?: string }

export interface ArticleSection {
  id: string
  title: string
  blocks: Block[]
}

export interface Article {
  id: string
  module: 'sueno' | 'alimentacion'
  /** Encima del título: de qué guía forma parte. */
  kicker: string
  title: string
  /** La entradilla: el mensaje principal, en dos o tres líneas. Resume; no lleva números. */
  deck: string
  /** Una línea para las listas de guías. */
  summary: string
  /** Edad a la que se refiere, en meses [desde, hasta): sirve para «la niña está aquí». */
  months?: [number, number]
  /** Antes del primer apartado (normalmente, «Lo esencial»). */
  intro?: Block[]
  sections: ArticleSection[]
  /** Guía siguiente de la serie. */
  next?: string
}

// ── Puntos verificados ───────────────────────────────────────────────────

export interface VerifiedPoint {
  text: string
  sources: string[]
  strength: Strength
  reviewedAt: string
  /** Colección de origen; el test exige que todas las de la lista COVERED salgan en alguna guía. */
  collection: string
}

type RawPoint = { text: string; sources?: string[]; strength?: string }
const pt = (p: RawPoint, collection: string, reviewedAt: string): VerifiedPoint => ({
  text: p.text,
  sources: p.sources ?? [],
  strength: (p.strength as Strength) ?? 'consenso',
  reviewedAt,
  collection,
})

export const POINTS: VerifiedPoint[] = [
  ...sleep.byAge.flatMap((b) => [b.naps, b.nightWakings, ...b.notes].filter((p): p is NonNullable<typeof p> => !!p).map((p) => pt(p, `sueno.edad.${b.label}`, sleep.reviewedAt))),
  { text: sleep.wakeWindowsNote, sources: [], strength: 'consenso', reviewedAt: sleep.reviewedAt, collection: 'sueno.ventanas' },
  ...sleep.safeSleep.map((p) => pt(p, 'sueno.seguro', sleep.reviewedAt)),
  ...sleep.routines.map((p) => pt(p, 'sueno.rutinas', sleep.reviewedAt)),
  ...sleep.whenToConsult.map((p) => pt(p, 'sueno.consultar', sleep.reviewedAt)),
  ...feeding.stages.flatMap((s) => s.points.map((p) => pt(p, `comer.${s.id}`, feeding.reviewedAt))),
  ...prep.allergens.points.map((p) => pt(p, 'comer.alergenos', prep.reviewedAt)),
  ...prep.forms.map((p) => pt(p, 'comer.formas', prep.reviewedAt)),
  pt(prep.formNote, 'comer.formas', prep.reviewedAt),
]

/** Los puntos de un principio (`from`). Un test exige que cada principio encaje con uno solo. */
export function pointsOf(from: Basis | undefined): VerifiedPoint[] {
  if (!from) return []
  return (Array.isArray(from) ? from : [from]).map((prefix) => POINTS.find((p) => p.text.startsWith(prefix))).filter((p): p is VerifiedPoint => !!p)
}

// ── Fuentes ──────────────────────────────────────────────────────────────

export interface Source {
  id: string
  org: string
  title: string
  url?: string
  date?: string | null
}

/** Las fuentes de las tres investigaciones. Si una se repite, manda la que trae fecha. */
export const SOURCES = new Map<string, Source>()
for (const s of [...sleep.sources, ...feeding.sources, ...prep.sources] as Source[]) {
  const had = SOURCES.get(s.id)
  if (!had || (!had.date && s.date)) SOURCES.set(s.id, s)
}

/** Los bloques que salen de los datos traen sus propias fuentes y fecha. */
export const DATA_BLOCKS = {
  meal: { sources: [...new Set(prep.meal.flatMap((m) => m.sources))], reviewedAt: prep.reviewedAt, collection: 'comer.toma' },
  avoid: { sources: [...new Set(feeding.avoid.flatMap((a) => a.sources))], reviewedAt: feeding.reviewedAt, collection: 'comer.evitar' },
} as const

export function hoursFor(band: string) {
  const b = sleep.byAge.find((x) => x.label === band)
  return b?.totalHours ? { min: b.totalHours.min, max: b.totalHours.max, sources: b.totalHours.sources, reviewedAt: sleep.reviewedAt } : null
}

// ── Recorrido de un artículo ─────────────────────────────────────────────

/**
 * Las referencias de un artículo, en el orden en que se leen: cada elemento son las fuentes de una
 * marca numerada. El renderizado recorre los bloques en el mismo orden, así que la numeración es la
 * de la primera aparición.
 */
export function blockRefs(block: Block): string[][] {
  const of = (s: Sentence) => [...new Set(pointsOf(s.from).flatMap((p) => p.sources))]
  switch (block.type) {
    case 'p':
      return block.parts.map(of)
    case 'checks':
      return block.items.map(of)
    case 'list':
      return [...(block.intro ? [of(block.intro)] : []), ...block.items.map(of)]
    case 'options':
      return block.items.map((i) => of(i.text))
    case 'disagree':
    case 'pair':
    case 'tiles':
    case 'chips':
      return [of({ text: '', from: block.from })]
    case 'figure':
      return [...(block.legend ?? []).map(of), ...(block.note ? [of(block.note)] : [])]
    case 'forms':
      return block.items.map((i) => of(i.text))
    case 'meal':
    case 'avoid':
      return [[...DATA_BLOCKS[block.type].sources]]
    case 'hours':
      return [hoursFor(block.band)?.sources ?? []]
    default:
      return []
  }
}

export function allBlocks(a: Article): Block[] {
  return [...(a.intro ?? []), ...a.sections.flatMap((s) => s.blocks)]
}

/** Número de cada fuente en un artículo, por orden de aparición. */
export function numbering(a: Article): Map<string, number> {
  const n = new Map<string, number>()
  for (const b of allBlocks(a)) for (const refs of blockRefs(b)) for (const id of refs) if (!n.has(id)) n.set(id, n.size + 1)
  return n
}

/** Fechas de revisión del contenido que usa un artículo (de la más antigua a la más reciente). */
export function reviewedDates(a: Article): string[] {
  const dates = new Set<string>()
  for (const b of allBlocks(a)) {
    if (b.type === 'meal' || b.type === 'avoid') dates.add(DATA_BLOCKS[b.type].reviewedAt)
    else if (b.type === 'hours') dates.add(sleep.reviewedAt)
    else for (const s of sentencesOf(b)) for (const p of pointsOf(s.from)) dates.add(p.reviewedAt)
  }
  return [...dates].sort()
}

/** Las frases de un bloque redactado (las que llevan o pueden llevar `from`). */
export function sentencesOf(b: Block): Sentence[] {
  switch (b.type) {
    case 'p':
      return b.parts
    case 'essentials':
    case 'checks':
      return b.items
    case 'list':
      return [...(b.intro ? [b.intro] : []), ...b.items]
    case 'options':
    case 'forms':
      return b.items.map((i) => i.text)
    case 'disagree':
    case 'pair':
    case 'tiles':
    case 'chips':
      return [{ text: '', from: b.from }]
    case 'figure':
      return [...(b.from ? [{ text: '', from: b.from }] : []), ...(b.legend ?? []), ...(b.note ? [b.note] : [])]
    default:
      return []
  }
}

/** Minutos de lectura (unas 180 palabras por minuto en el móvil), como mínimo 1. */
export function readingMinutes(a: Article): number {
  const words = [a.deck, ...allBlocks(a).flatMap((b) => sentencesOf(b).map((s) => `${s.lead ?? ''} ${s.text}`))].join(' ').split(/\s+/).filter(Boolean).length
  const extra = allBlocks(a).reduce((n, b) => n + (b.type === 'meal' ? 60 : b.type === 'avoid' ? 250 : 0), 0)
  return Math.max(1, Math.round((words + extra) / 180))
}
