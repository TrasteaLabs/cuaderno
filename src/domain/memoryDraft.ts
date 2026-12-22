import { formatAge } from './age'
import { formatLongDate, today } from './dates'
import { isLetter, isSealed, memoryFields, monthLabel, monthRange } from './memories'
import { buildSummary, DECIMALS, fixed, MEASURE_NAME, percentileText, summaryDays, UNIT, type PediatricianSummary, type SummaryGrowthRow } from './pediatrician'
import type { AnyEntry, Entry, IsoDate, MemoryFields } from './types'
import { distinctWords, wordShown } from './words'
import { plural } from './plural'

/**
 * «Proponer un pie» (007 P1): lo que sale hacia el modelo para el pie de una foto de una nota o un hito. La app
 * reúne lo escrito en el recuerdo (fecha, edad de ese día, tipo, título, texto, «con quién», el lugar si está escrito
 * y los pies de las otras fotos) y lo pasa a texto llano. Nunca ids, nombres de fichero, coordenadas ni la foto.
 * Puro: sin React ni red. El mes (P2) reutiliza `buildSummary` para medidas, vacunas y alimentos.
 */

export interface CaptionFacts {
  /** Solo el nombre de pila de ella (nunca apellidos ni sexo); `null` si no se da. */
  name: string | null
  date: IsoDate
  /** La edad de ese día, como la diríais en voz alta («3 meses y 4 días»). */
  age: string
  kind: 'note' | 'milestone'
  title: string | null
  text: string | null
  people: string[]
  /** Solo si está escrito (`data.place`); nunca `geo`. */
  place: string | null
  /** Los pies ya escritos de las otras fotos, sin el de esta. */
  otherCaptions: string[]
}

export interface CaptionInput {
  /** El nombre de ella tal como está en su ficha; solo sale el primer nombre. */
  name?: string | null
  birth: IsoDate
  type: 'note' | 'milestone'
  date: IsoDate
  data: MemoryFields & { title?: string; text?: string; files: string[] }
  /** La foto que se pide; no sale. */
  fileId: string
}

const clean = (s: string | undefined | null) => (s ?? '').trim() || null

/** `null` si no hay título, texto, «con quién» ni lugar (H3): no se pregunta, aunque haya pies en otras fotos. */
export function captionFacts(input: CaptionInput): CaptionFacts | null {
  const { data } = input
  const title = clean(data.title)
  const text = clean(data.text)
  const people = (data.people ?? []).map((p) => p.trim()).filter(Boolean)
  const place = clean(data.place)
  if (!title && !text && !people.length && !place) return null
  const captions = data.captions ?? {}
  const otherCaptions = data.files
    .filter((id) => id !== input.fileId)
    .map((id) => clean(captions[id]))
    .filter((c): c is string => c !== null)
  const name = clean(input.name)?.split(/\s+/)[0] ?? null
  return { name, date: input.date, age: formatAge(input.birth, input.date), kind: input.type, title, text, people, place, otherCaptions }
}

/** El texto llano que se envía (y contra el que se comprueban las cifras). */
export function captionText(f: CaptionFacts): string {
  const lines = [...(f.name ? [`Nombre: ${f.name}`] : []), `Tipo de recuerdo: ${f.kind === 'milestone' ? 'hito' : 'momento'}`, `Fecha: ${formatLongDate(f.date)}`, `Edad ese día: ${f.age}`]
  if (f.title) lines.push(`Título: ${f.title}`)
  if (f.text) lines.push(`Texto: ${f.text}`)
  if (f.people.length) lines.push(`Con quién: ${f.people.join(', ')}`)
  if (f.place) lines.push(`Dónde: ${f.place}`)
  if (f.otherCaptions.length) {
    lines.push('Pies de otras fotos del mismo recuerdo:')
    for (const c of f.otherCaptions) lines.push(`- ${c}`)
  }
  return lines.join('\n')
}

/**
 * «Redactar el mes» (007 P2): lo que sale hacia el modelo para el texto de la foto del mes. La app reúne el mes de vida
 * con las funciones de sus pantallas: medidas con su diferencia, vacunas puestas y alimentos nuevos salen de `buildSummary`
 * con el rango del mes (así cada cifra es la que enseña su pantalla); los hitos, las primeras palabras y lo escrito en los
 * recuerdos del mes se suman. No entran lo privado, las cartas (abiertas o cerradas), la Ficha, la salud que no sean
 * vacunas, el sueño, lo borrado ni el texto de la propia foto del mes.
 */

export interface MonthInput {
  child: Entry<'child'>
  /** Del formulario (`draft.data.month`). */
  month: number
  /** El registro de la foto del mes que se edita: su texto no entra. */
  selfId: string | null
  measurements: Entry<'measurement'>[]
  vaccines: Entry<'vaccine'>[]
  foodTries: Entry<'food_try'>[]
  words: Entry<'word'>[]
  /** Notas, hitos y días del cuaderno (se filtran aquí); lo demás que se pase no entra. */
  memories: AnyEntry[]
  now: Date
}

export interface MonthFacts {
  month: number
  from: IsoDate
  to: IsoDate
  milestones: { date: IsoDate; title: string }[]
  /** La primera vez de cada palabra (`distinctWords`) dentro del rango. */
  words: { date: IsoDate; word: string }[]
  foods: PediatricianSummary['foods']
  growth: SummaryGrowthRow[]
  vaccines: { date: IsoDate; names: string[] }[]
  memories: { date: IsoDate; title: string | null; text: string | null; captions: string[] }[]
  empty: boolean
}

const inRange = (date: IsoDate | null | undefined, from: IsoDate, to: IsoDate): date is IsoDate => !!date && date >= from && date <= to

export function monthFacts(input: MonthInput): MonthFacts {
  const { child, month, now } = input
  const { from, to } = monthRange(child.data.birthDate, month)
  const at = today(now)
  const visible = input.memories
    .filter((e) => !e.deletedAt && e.id !== input.selfId && (e.type === 'note' || e.type === 'milestone' || e.type === 'daily'))
    .filter((e) => !memoryFields(e).private && !isLetter(e) && !isSealed(e, at) && inRange(e.date, from, to))
    .sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : a.createdAt < b.createdAt ? -1 : 1))
  const milestones = visible.flatMap((e) => (e.type === 'milestone' && e.data.title?.trim() ? [{ date: e.date!, title: e.data.title.trim() }] : []))
  const memories = visible.flatMap((e) => {
    const data = e.data as { title?: string; text?: string }
    const title = e.type === 'note' ? clean(data.title) : null
    const text = clean(data.text)
    // Solo los de las fotos que siguen: el pie de una quitada puede haberse quedado guardado.
    const own = memoryFields(e).captions ?? {}
    const captions = (e.data as { files?: string[] }).files?.flatMap((id) => clean(own[id]) ?? []) ?? []
    return title || text || captions.length ? [{ date: e.date!, title, text, captions }] : []
  })
  const words = distinctWords(input.words)
    .filter((w) => inRange(w.date, from, to))
    .sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : 0))
    .map((w) => ({ date: w.date!, word: wordShown(w.data) }))
  const s = buildSummary({ child, from, to, measurements: input.measurements, vaccines: input.vaccines, sleeps: [], foodTries: input.foodTries, questions: [], now })
  const empty = !milestones.length && !words.length && !s.foods.length && !s.growth.length && !s.vaccines.given.length && !memories.length
  return { month, from, to, milestones, words, foods: s.foods, growth: s.growth, vaccines: s.vaccines.given, memories, empty }
}

const oneLine = (t: string) => t.replace(/\s+/g, ' ').trim()

/** El texto llano que se envía: las cifras con los mismos formatos que el resumen del pediatra (`summaryText`). */
export function monthText(f: MonthFacts, child: Entry<'child'>): string {
  const { d, full } = summaryDays(f.to)
  const name = child.data.name?.trim() || 'Su mes'
  const lines = [`${name} · ${monthLabel(f.month)} (del ${d(f.from)} al ${full(f.to)})`]
  if (f.milestones.length) {
    lines.push('', 'Hitos')
    for (const m of f.milestones) lines.push(`- ${d(m.date)}: ${m.title}`)
  }
  if (f.words.length) {
    lines.push('', 'Primeras palabras')
    for (const w of f.words) lines.push(`- ${d(w.date)}: ${w.word}`)
  }
  if (f.foods.length) {
    lines.push('', 'Alimentos nuevos')
    for (const x of f.foods) lines.push(`- ${x.name}: ${d(x.date)}${x.allergen ? ` · alérgeno: ${x.allergen.toLowerCase()}` : ''}${x.reaction ? `. ${x.reaction}` : ''}`)
  }
  if (f.growth.length) {
    lines.push('', 'Medidas')
    for (const g of f.growth) {
      const dec = DECIMALS[g.indicator]
      const unit = UNIT[g.indicator]
      const ref = [d(g.date), g.percentile != null ? percentileText(g.percentile) : null].filter(Boolean).join(' · ')
      const diff = g.diff != null && g.diffFrom ? `; ${g.diff >= 0 ? '+' : '−'}${fixed(Math.abs(g.diff), dec)} ${unit} desde el ${d(g.diffFrom)} (${fixed(g.value - g.diff, dec)} ${unit})` : ''
      lines.push(`- ${MEASURE_NAME[g.indicator]}: ${fixed(g.value, dec)} ${unit} (${ref})${diff}`)
    }
    if (f.growth.some((g) => g.percentile != null)) lines.push('  Percentiles de la OMS.')
  }
  if (f.vaccines.length) {
    lines.push('', 'Vacunas')
    for (const v of f.vaccines) lines.push(`- ${v.names.join(', ')}: ${d(v.date)}`)
  }
  if (f.memories.length) {
    lines.push('', 'Lo escrito en los recuerdos del mes')
    for (const m of f.memories) {
      const body = [m.title, m.text].filter(Boolean).join(': ')
      const caps = m.captions.length ? ` Pies de foto: ${m.captions.join('; ')}.` : ''
      lines.push(`- ${d(m.date)}${body ? ` · ${oneLine(body)}` : ''}${caps}`)
    }
  }
  return lines.join('\n')
}

/** Los chips de «qué entra»: solo los que no son cero, en este orden: hitos, palabras, alimentos, medidas, vacunas, recuerdos. */
export function monthChips(f: MonthFacts): string[] {
  const chips: [number, string, string][] = [
    [f.milestones.length, 'hito', 'hitos'],
    [f.words.length, 'palabra', 'palabras'],
    [f.foods.length, 'alimento', 'alimentos'],
    [f.growth.length, 'medida', 'medidas'],
    [f.vaccines.reduce((n, v) => n + v.names.length, 0), 'vacuna', 'vacunas'],
    [f.memories.length, 'recuerdo', 'recuerdos'],
  ]
  return chips.filter(([n]) => n > 0).map(([n, one, many]) => plural(n, one, many))
}
