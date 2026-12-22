import { normalizeText } from '../store/text'
import { formatDuration, toIsoDate, toIsoTime, theHour } from './dates'
import { decimalText, type Draft } from './draft'
import { type CatalogFood, searchFoods } from './food'
import { to } from './paths'
import { classifySleep, sleepConflict } from './sleep'
import type { Entry, IsoDate } from './types'
import { specOf } from './types/registry'
import { findWord, wordDay, wordKey, wordShown } from './words'
import { formatMeasure, REACTION_LABEL } from './labels'
import { readSleeps } from './sleepKinds'

/** «¿Le gustó?», como en su formulario. */
const LIKED_LABEL: Record<-1 | 0 | 1, string> = { 1: 'Le gustó', 0: 'Indiferente', [-1]: 'No le gustó' }

/**
 * Lo dicho, resuelto por la app (006, H3 y H4). El modelo no da fechas ni horas completas, ni unidades convertidas,
 * ni ids de alimentos: llama a `propose_entries` con lo dicho en campos sencillos (`SpokenItem`), y aquí se pone el
 * día y la hora, la duración, las unidades y el alimento, y se marca lo que no cuadra. Puro: sin React, sin red y sin
 * escribir nada (lo escribe `commitProposal`, en `src/assistant/writes.ts`, cuando la familia lo confirma).
 */

export type SpokenDay = 'today' | 'yesterday' | 'day_before' | 'last_night' | { date: IsoDate }
export type DayPart = 'early_morning' | 'morning' | 'noon' | 'afternoon' | 'evening' | 'night'
export interface SpokenTime {
  day?: SpokenDay
  /** 'H:MM' o 'HH:MM', en 12 o en 24 h, tal como se dijo. */
  time?: string
  part?: DayPart
}
export interface SpokenNumber {
  value: number
  unit?: 'kg' | 'g' | 'cm' | 'mm'
}
export type RedirectKind = 'vaccine' | 'visit' | 'medication' | 'dose' | 'allergy' | 'paper' | 'procedure' | 'appointment' | 'sleep_start' | 'sleep_end' | 'unknown'
export type SpokenItem =
  | { kind: 'sleep'; start?: SpokenTime; end?: SpokenTime }
  | { kind: 'food'; name: string; at?: SpokenTime; reaction?: 'none' | 'some'; liked?: -1 | 0 | 1 }
  | { kind: 'measurement'; at?: SpokenTime; weight?: SpokenNumber; length?: SpokenNumber; head?: SpokenNumber }
  | { kind: 'word'; word: string; means?: string; at?: SpokenTime }
  | { kind: 'milestone'; title: string; text?: string; at?: SpokenTime }
  | { kind: 'note'; text: string; at?: SpokenTime }
  | { kind: 'other'; what: RedirectKind; said: string }

export type ProposalType = 'sleep' | 'food_try' | 'measurement' | 'word' | 'milestone' | 'note'
type ProblemCode = 'end_before_start' | 'too_long' | 'future' | 'before_birth' | 'out_of_range' | 'unknown_food' | 'ambiguous_food' | 'overlap' | 'repeated_word' | 'invalid'
export interface ProposalRow {
  /** Estable dentro de la propuesta. */
  key: string
  type: ProposalType
  /** El mismo borrador que daría su formulario (`src/domain/draft.ts`). */
  draft: Draft
  /** «Siesta · 2 h», «Plátano», «Peso · 8,30 kg». */
  title: string
  /** «Hoy, jue 12 nov · de 15:00 a 17:00» y la referencia si la hay. */
  line: string
  /** `false` si hay `problem`. */
  checked: boolean
  problem?: { code: ProblemCode; text: string; fix?: 'pick_food' }
  /** Lo que puso la app sin que se dijera. */
  note?: string
}
/** `path`: su formulario, su pantalla o Hoy. */
export interface Redirect {
  what: RedirectKind
  text: string
  path: string
}
export interface Proposal {
  id: string
  rows: ProposalRow[]
  redirects: Redirect[]
}
export interface ProposalContext {
  now: Date
  child: Entry<'child'>
  foods: CatalogFood[]
  sleeps: Entry<'sleep'>[]
  words: Entry<'word'>[]
  runningSleep: boolean
}

// ---------- Las horas (plan › «La regla de las horas») ----------

const DAY_OFFSET: Record<'today' | 'yesterday' | 'day_before' | 'last_night', number> = { today: 0, yesterday: -1, day_before: -2, last_night: -1 }

/** La hora de cada parte del día cuando se dice sin hora («ayer por la tarde»). */
const PART_HOUR: Record<DayPart, number> = { early_morning: 4, morning: 10, noon: 13, afternoon: 17, evening: 20, night: 22 }

/**
 * Una hora de 1 a 12 dicha con su parte del día, en horas desde el principio del día (más de 24: de madrugada del día
 * siguiente, «el martes por la noche a las dos»).
 */
function withPart(h: number, part: DayPart): number {
  switch (part) {
    case 'early_morning':
      return h % 12
    case 'morning':
      return h
    case 'noon':
      return h === 12 ? 12 : h <= 5 ? h + 12 : h
    case 'afternoon':
      return h === 12 ? 12 : h + 12
    case 'evening':
      return h === 12 ? 24 : h + 12
    case 'night':
      return h === 12 ? 24 : h <= 5 ? h + 24 : h + 12
  }
}

/** Las horas candidatas (desde el principio del día) de lo dicho: una si no hay duda, dos (mañana y tarde) si la hay. */
function candidates(h: number, part: DayPart | undefined, lastNight: boolean): number[] {
  let hours: number[]
  if (h === 0 || h > 12) hours = [h]
  else if (part) hours = [withPart(h, part)]
  else if (lastNight) hours = [withPart(h, 'night')]
  else hours = [h % 12, (h % 12) + 12]
  // «Anoche» es la noche que acaba hoy: lo de antes de mediodía es de madrugada de hoy.
  return lastNight ? hours.map((x) => (x < 12 ? x + 24 : x)) : hours
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const at = (day: Date, hours: number, minutes: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes)

function baseDay(day: SpokenDay | undefined, now: Date): Date {
  if (day && typeof day === 'object') {
    const [y, m, d] = day.date.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  const today = startOfDay(now)
  return at(today, 24 * DAY_OFFSET[day ?? 'today'], 0)
}

/** La más tardía que no esté en el futuro; si todas lo están, la primera (la propuesta la marcará). */
function latestPast(times: Date[], now: Date): Date | null {
  const past = times.filter((t) => t.getTime() <= now.getTime())
  return past.length ? past.reduce((a, b) => (b > a ? b : a)) : null
}

/**
 * El instante de lo dicho, con `now` del móvil. Día: hoy por defecto; «anoche», la noche que acaba hoy. Una hora de 1 a
 * 12 sin parte del día: de las dos de ese día, la más tardía que no esté en el futuro y, si las dos lo están (sin día
 * dicho), la de ayer. Con `after` (el fin de un sueño): el primer instante de esa hora tras el inicio. Sin hora: la de
 * ahora (en el día dicho) o la de su parte del día, con `guessed`; «anoche» sola, la de la noche. Con `shared`, el día y
 * la parte se dijeron una vez para las dos horas de un sueño («por la noche, de once a siete»): el fin puede caer fuera.
 */
export function resolveTime(t: SpokenTime | undefined, now: Date, opts: { after?: Date; shared?: boolean } = {}): { at: Date; guessed: boolean } {
  const m = t?.time?.trim().match(/^(\d{1,2})(?::(\d{2}))?$/)
  const hour = m ? Number(m[1]) : NaN
  const minutes = m?.[2] ? Number(m[2]) : 0
  const lastNight = t?.day === 'last_night'
  const explicitDay = t?.day !== undefined && !lastNight

  if (!m || hour > 23 || minutes > 59) {
    // Sin hora (o una que no se entiende): la de su parte del día, o la de ahora.
    const part = t?.part ?? (lastNight ? 'night' : undefined)
    if (t && part) {
      const hours = lastNight && PART_HOUR[part] < 12 ? PART_HOUR[part] + 24 : PART_HOUR[part]
      if (t.day) return { at: at(baseDay(t.day, now), hours, 0), guessed: true }
      const today = at(startOfDay(now), hours, 0)
      return { at: today <= now ? today : at(baseDay('yesterday', now), hours, 0), guessed: true }
    }
    if (!t?.day || t.day === 'today') return { at: new Date(now), guessed: true }
    return { at: at(baseDay(t.day, now), now.getHours(), now.getMinutes()), guessed: true }
  }

  const hours = candidates(hour, t?.part, lastNight)
  const after = opts.after
  if (after) {
    // El fin de un sueño: el primer instante de esa hora tras el inicio, en el día dicho o en el del inicio y el siguiente.
    const days = explicitDay && !opts.shared ? [baseDay(t!.day, now)] : [startOfDay(after), at(startOfDay(after), 24, 0)]
    const ends = [...(lastNight ? candidates(hour, t?.part, false) : hours), ...(opts.shared ? candidates(hour, undefined, false) : [])]
    const all = days.flatMap((d) => ends.map((h) => at(d, h, minutes)))
    const next = all.filter((x) => x > after).sort((a, b) => a.getTime() - b.getTime())[0]
    if (next) return { at: next, guessed: false }
    return { at: latestPast(all, now) ?? all[0], guessed: false }
  }

  const base = baseDay(t?.day, now)
  const onBase = hours.map((h) => at(base, h, minutes))
  const found = latestPast(onBase, now)
  if (found) return { at: found, guessed: false }
  if (!t?.day) {
    const yesterday = latestPast(hours.map((h) => at(baseDay('yesterday', now), h, minutes)), now)
    if (yesterday) return { at: yesterday, guessed: false }
  }
  return { at: onBase.sort((a, b) => a.getTime() - b.getTime())[0], guessed: false }
}

// ---------- Cómo se enseña ----------

const WEEKDAY_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** «Hoy, jue 12 nov», «Ayer, mié 11 nov», «Lun 9 nov», «Vie 4 sep 2025». */
function dayLine(d: Date, now: Date): string {
  const back = Math.round((startOfDay(now).getTime() - startOfDay(d).getTime()) / 86_400_000)
  const year = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`
  const date = `${WEEKDAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}${year}`
  const word = back === 0 ? 'Hoy' : back === 1 ? 'Ayer' : back === 2 ? 'Anteayer' : null
  return word ? `${word}, ${date}` : date[0].toUpperCase() + date.slice(1)
}

const hm = (d: Date) => toIsoTime(d)
const number = (n: number, decimals: number) => n.toFixed(decimals).replace(/\.?0+$/, '').replace('.', ',')
const kg = (n: number) => `${formatMeasure('weight', n)} kg`
const cm = (n: number) => `${number(n, 1)} cm`
const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const firstLine = (s: string, max = 60) => {
  const line = s.split('\n').find((l) => l.trim())?.trim() ?? ''
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line
}

function guessedNote(when: Date, now: Date): string {
  return when.getTime() === now.getTime() ? 'No habéis dicho la hora: pongo la de ahora.' : `No habéis dicho la hora: pongo las ${hm(when)}.`
}

// ---------- Lo que no se apunta hablando (H2, H8) ----------

const REDIRECT: Record<Exclude<RedirectKind, 'sleep_start' | 'sleep_end'>, { text: string; path: string }> = {
  vaccine: { text: 'La vacuna no se apunta hablando: va en su formulario, en Vacunas.', path: to.vaccines },
  visit: { text: 'La visita no se apunta hablando: va en su formulario.', path: to.create('health') },
  appointment: { text: 'La cita no se apunta hablando: va en su formulario.', path: to.create('health') },
  medication: { text: 'La medicina no se apunta hablando: va en Medicación.', path: to.medications },
  dose: { text: 'La toma no se apunta hablando: se marca en Medicación.', path: to.medications },
  allergy: { text: 'La alergia no se apunta hablando: va en su Ficha.', path: to.ficha },
  paper: { text: 'El papel no se apunta hablando: va en Papeles.', path: to.papers },
  procedure: { text: 'El trámite no se apunta hablando: va en Papeles.', path: to.papers },
  unknown: { text: 'Esto no es algo que se apunte hablando: se apunta desde «+», en Hoy.', path: '/' },
}

/** Hoy, donde está el bloque del sueño (no hay ruta en `to`: es la pestaña de inicio). */
const TODAY_PATH = '/'

function sleepRedirect(what: 'sleep_start' | 'sleep_end', ctx: ProposalContext): Redirect {
  const running = ctx.runningSleep ? ctx.sleeps.find((s) => !s.deletedAt && !s.data.end) : undefined
  const name = ctx.child.data.name
  if (ctx.runningSleep) {
    const since = running ? ` desde ${theHour(hm(new Date(running.data.start)))}` : ''
    return { what, text: `${name} duerme${since}. Lo que está en curso no se cambia hablando: se para en Hoy.`, path: TODAY_PATH }
  }
  return what === 'sleep_start'
    ? { what, text: 'Lo que empieza ahora no se apunta hablando: el sueño se pone en marcha en Hoy.', path: TODAY_PATH }
    : { what, text: 'Un sueño sin la hora de dormirse no se apunta hablando: se apunta en Hoy, con sus dos horas.', path: TODAY_PATH }
}

// ---------- La propuesta ----------

/** Lo dicho, ya con su clave para juntar lo repetido o corregido. */
interface Pending {
  key: string
  item: Exclude<SpokenItem, { kind: 'other' }>
}

const said = (t: SpokenTime | undefined) => !!t && (!!t.time?.trim() || !!t.part)

/**
 * Una hora de 1 a 12 sin parte del día en un día pasado dicho («ayer a las diez»): la regla del plan pone la más
 * tardía de ese día, que puede no ser la que era. No se cambia, pero se dice en la fila.
 */
function halfDayGuess(t: SpokenTime | undefined): boolean {
  if (!t?.time?.trim() || t.part || !t.day || t.day === 'today' || t.day === 'last_night') return false
  const h = Number(t.time.trim().split(':')[0])
  return h >= 1 && h <= 12
}
const halfDayNote = (d: Date) => `No habéis dicho si era de la mañana o de la tarde: pongo las ${hm(d)}. Revisadla.`

/** La clave de lo repetido: el mismo alimento, el mismo sueño (mismo inicio), la misma palabra, la medida del mismo día. */
function mergeKey(item: Pending['item'], ctx: ProposalContext, index: number): string {
  switch (item.kind) {
    case 'sleep':
      return `sleep:${resolveTime(item.start, ctx.now).at.getTime()}`
    case 'food':
      // Con la hora, la parte del día u otro día dichos, entran en la clave: por la mañana y por la tarde son dos filas.
      return `food:${normalizeText(item.name)}${said(item.at) || (item.at?.day && item.at.day !== 'today') ? `@${resolveTime(item.at, ctx.now).at.getTime()}` : ''}`
    case 'word':
      return `word:${wordKey(item.word)}`
    case 'measurement':
      return `measurement:${toIsoDate(resolveTime(item.at, ctx.now).at)}`
    default:
      return `${item.kind}:${index}`
  }
}

/** Junta dos medidas del mismo día: lo último de cada cifra. */
function mergeItems(prev: Pending['item'], next: Pending['item']): Pending['item'] {
  if (prev.kind === 'measurement' && next.kind === 'measurement') return { ...prev, ...Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) } as Pending['item']
  return next
}

function weightKg(n: SpokenNumber): number {
  if (n.unit === 'g') return n.value / 1000
  if (n.unit === 'kg') return n.value
  return n.value > 100 ? n.value / 1000 : n.value // como `parseWeight`: «6300» son gramos
}
const centimeters = (n: SpokenNumber) => (n.unit === 'mm' ? n.value / 10 : n.value)

/** Los límites del formulario de la medida (`sanityMeasurement`), dichos con su rango. */
const RANGES = [
  { field: 'weightKg', min: 0.3, max: 40, text: 'Fuera de lo que admite el peso (de 0,3 a 40 kg).' },
  { field: 'lengthCm', min: 25, max: 130, text: 'Fuera de lo que admite la longitud (de 25 a 130 cm).' },
  { field: 'headCm', min: 20, max: 60, text: 'Fuera de lo que admite el perímetro de la cabeza (de 20 a 60 cm).' },
] as const

type Built = Omit<ProposalRow, 'key' | 'checked'>

/** El día y la parte, dichos una vez para las dos horas de un sueño: el modelo los pone iguales en las dos. */
const sharedWhen = (start: SpokenTime | undefined, end: SpokenTime | undefined) => !!start?.part && start.part === end?.part && (!end?.day || end.day === start.day)

/** «Fresas» → «fresa», «nueces» → «nuez»: el catálogo tiene casi todo en singular. */
function singulars(name: string): string[] {
  const n = name.trim()
  return [/ces$/i.test(n) ? `${n.slice(0, -3)}z` : null, /s$/i.test(n) ? n.slice(0, -1) : null, /es$/i.test(n) ? n.slice(0, -2) : null].filter((x): x is string => !!x && x.length > 2)
}

function pickFood(name: string, foods: CatalogFood[]): { food: CatalogFood } | { problem: NonNullable<ProposalRow['problem']> } {
  const n = normalizeText(name)
  if (!n) return { problem: { code: 'unknown_food', text: 'No habéis dicho qué alimento.', fix: 'pick_food' } }
  const found = searchFoods(foods, name)
  const exact = found.filter((f) => normalizeText(f.name) === n)
  if (exact.length === 1) return { food: exact[0] }
  if (found.length === 1) return { food: found[0] }
  if (!found.length) for (const one of singulars(name)) if (searchFoods(foods, one).length) return pickFood(one, foods)
  if (!found.length || !n) return { problem: { code: 'unknown_food', text: `«${capital(name.trim())}» no está en el catálogo ni entre los vuestros.`, fix: 'pick_food' } }
  const names = (exact.length ? exact : found).slice(0, 3).map((f) => f.name)
  return { problem: { code: 'ambiguous_food', text: `«${capital(name.trim())}» puede ser ${names.join(', ').replace(/, ([^,]*)$/, ' o $1')}${found.length > 3 ? '…' : ''}: elegid cuál.`, fix: 'pick_food' } }
}

/** Fecha y hora del borrador, y la nota si la puso la app. */
function when(t: SpokenTime | undefined, ctx: ProposalContext) {
  const r = resolveTime(t, ctx.now)
  const note = r.guessed ? guessedNote(r.at, ctx.now) : halfDayGuess(t) ? halfDayNote(r.at) : undefined
  return { at: r.at, guessed: r.guessed, date: toIsoDate(r.at), time: toIsoTime(r.at), note }
}

function buildRow(item: Pending['item'], ctx: ProposalContext): Built | Redirect {
  switch (item.kind) {
    case 'sleep': {
      // «Se ha dormido» (sin fin) o «se ha despertado» (sin inicio): no es un sueño terminado (H8).
      if (!said(item.end)) return sleepRedirect('sleep_start', ctx)
      if (!said(item.start)) return sleepRedirect('sleep_end', ctx)
      const start = resolveTime(item.start, ctx.now)
      const end = resolveTime(item.end, ctx.now, { after: start.at, shared: sharedWhen(item.start, item.end) })
      const kind = classifySleep(start.at, end.at)
      const draft: Draft<'sleep'> = {
        type: 'sleep',
        date: toIsoDate(start.at),
        time: toIsoTime(start.at),
        data: { start: start.at.toISOString(), end: end.at.toISOString(), kind, wakings: null, text: '' },
      }
      const minutes = (end.at.getTime() - start.at.getTime()) / 60_000
      const guessed = start.guessed || end.guessed
      const half = halfDayGuess(item.start) ? start.at : halfDayGuess(item.end) ? end.at : null
      return {
        type: 'sleep',
        draft,
        // Como lo dirá el Diario (D115): lo guardado al apuntar puede leerse de otra forma.
        title: `${readSleeps([{ id: '', type: 'sleep', data: draft.data } as Entry<'sleep'>], ctx.now)[0].data.kind === 'noche' ? 'Noche' : 'Siesta'} · ${formatDuration(minutes)}`,
        line: `${dayLine(start.at, ctx.now)} · de ${hm(start.at)} a ${hm(end.at)}`,
        ...(guessed ? { note: 'No habéis dicho la hora exacta: revisadla.' } : half ? { note: halfDayNote(half) } : {}),
      }
    }
    case 'food': {
      const w = when(item.at, ctx)
      const picked = pickFood(item.name, ctx.foods)
      const food = 'food' in picked ? picked.food : null
      const draft: Draft<'food_try'> = {
        type: 'food_try',
        date: w.date,
        time: w.time,
        ...(w.guessed ? { autoTime: true } : {}),
        data: {
          foodId: food?.id ?? '',
          foodName: food?.name ?? '',
          reaction: item.reaction === 'none' ? 'ninguna' : item.reaction === 'some' ? 'algo' : null,
          liked: item.liked ?? null,
          form: '',
          text: '',
          files: [],
        },
      }
      const allergen = food && food.allergens.length ? ' · Alérgeno' : ''
      // Lo que dijeron de cómo le sentó y de si le gustó, con las palabras de su formulario (H22a, frase 4).
      const reaction = draft.data.reaction ? ` · ${REACTION_LABEL[draft.data.reaction]}` : ''
      const liked = item.liked === undefined ? '' : ` · ${LIKED_LABEL[item.liked]}`
      return {
        type: 'food_try',
        draft,
        title: food?.name ?? (capital(item.name.trim()) || 'Alimento'),
        line: `${dayLine(w.at, ctx.now)} · ${w.time}${allergen}${reaction}${liked}`,
        ...('problem' in picked ? { problem: picked.problem } : {}),
        ...(w.note ? { note: w.note } : {}),
      }
    }
    case 'measurement': {
      const w = when(item.at, ctx)
      const values = {
        weightKg: item.weight ? weightKg(item.weight) : null,
        lengthCm: item.length ? centimeters(item.length) : null,
        headCm: item.head ? centimeters(item.head) : null,
      }
      const draft: Draft<'measurement'> = {
        type: 'measurement',
        date: w.date,
        time: w.time,
        ...(w.guessed ? { autoTime: true } : {}),
        data: { ...values, note: '' },
        measurement: { weight: decimalText(values.weightKg), length: decimalText(values.lengthCm), head: decimalText(values.headCm) },
      }
      const parts = [
        values.weightKg != null ? ['Peso', kg(values.weightKg)] : null,
        values.lengthCm != null ? ['Longitud', cm(values.lengthCm)] : null,
        values.headCm != null ? ['Cabeza', cm(values.headCm)] : null,
      ].filter((p): p is string[] => !!p)
      const title = parts.length === 1 ? `${parts[0][0]} · ${parts[0][1]}` : parts.length ? parts.map((p) => p.join(' ')).join(' · ') : 'Medida'
      const range = RANGES.find((r) => values[r.field] != null && (values[r.field]! < r.min || values[r.field]! > r.max))
      return {
        type: 'measurement',
        draft,
        title,
        line: `${dayLine(w.at, ctx.now)} · ${w.time}`,
        ...(range ? { problem: { code: 'out_of_range' as const, text: range.text } } : {}),
        ...(w.note ? { note: w.note } : {}),
      }
    }
    case 'word': {
      const w = when(item.at, ctx)
      const data = { word: item.word.trim(), ...(item.means?.trim() ? { means: item.means.trim() } : {}) }
      const draft: Draft<'word'> = { type: 'word', date: w.date, time: '', data }
      const shown = wordShown(data)
      const repeated = findWord(ctx.words, data.word)
      return {
        type: 'word',
        draft,
        title: `Palabra · «${shown}»`,
        line: `${dayLine(w.at, ctx.now)}${shown !== data.word ? ` · la dice «${data.word}»` : ''}`,
        ...(repeated ? { problem: { code: 'repeated_word' as const, text: `«${repeated.data.word.trim()}» ya está, del ${wordDay(repeated, ctx.now)}.` } } : {}),
      }
    }
    case 'milestone': {
      const w = when(item.at, ctx)
      const draft: Draft<'milestone'> = { type: 'milestone', date: w.date, time: w.time, ...(w.guessed ? { autoTime: true } : {}), data: { title: item.title.trim(), text: item.text?.trim() ?? '', files: [], suggestionId: null } }
      return { type: 'milestone', draft, title: `Hito · ${item.title.trim()}`, line: `${dayLine(w.at, ctx.now)} · ${w.time}`, ...(w.note ? { note: w.note } : {}) }
    }
    case 'note': {
      const w = when(item.at, ctx)
      const draft: Draft<'note'> = { type: 'note', date: w.date, time: w.time, ...(w.guessed ? { autoTime: true } : {}), data: { text: item.text.trim(), files: [], letter: false, title: '' } }
      return { type: 'note', draft, title: `Momento · ${firstLine(item.text)}`, line: `${dayLine(w.at, ctx.now)} · ${w.time}`, ...(w.note ? { note: w.note } : {}) }
    }
  }
}

/** Lo que no cuadra y es común a todos los tipos, en orden: su formulario, el futuro, antes de nacer y el solape. */
function check(row: Built, ctx: ProposalContext): ProposalRow['problem'] | undefined {
  if (row.problem) return row.problem
  const invalid = specOf(row.type).validate?.(row.draft as never) ?? null
  if (invalid) {
    if (row.type === 'sleep' && /antes de dormirse/.test(invalid)) return { code: 'end_before_start', text: invalid }
    if (row.type === 'sleep' && /16 horas/.test(invalid)) return { code: 'too_long', text: invalid }
    return { code: 'invalid', text: invalid }
  }
  const sleep = row.type === 'sleep' ? (row.draft as Draft<'sleep'>).data : null
  const last = sleep?.end ? new Date(sleep.end) : row.draft.time ? new Date(`${row.draft.date}T${row.draft.time}`) : new Date(`${row.draft.date}T00:00`)
  if (last.getTime() > ctx.now.getTime() + 60_000 || row.draft.date > toIsoDate(ctx.now)) return { code: 'future', text: 'Esa hora aún no ha llegado: revisad cuándo fue.' }
  const first = sleep ? new Date(sleep.start) : last
  if (toIsoDate(first) < ctx.child.data.birthDate) return { code: 'before_birth', text: `Es de antes de que naciera ${ctx.child.data.name}: revisad el día.` }
  if (sleep) {
    const clash = sleepConflict(sleep, ctx.sleeps.filter((s) => !s.deletedAt), null, ctx.now)
    if (clash) return { code: 'overlap', text: clash.replace(/: revisad las horas$/, ', ya apuntada.') }
  }
  return undefined
}

/**
 * Lo dicho → la propuesta: una fila por registro (con lo repetido o corregido juntado, quedándose con lo último) y lo
 * que no se apunta hablando, con adónde ir. Lo que no cuadra sale con su motivo y desmarcado. Antes de nacer, ninguna
 * fila. No escribe nada ni lee fuera de `ctx`.
 */
export function buildProposal(items: SpokenItem[], ctx: ProposalContext): Proposal {
  const id = `propuesta-${ctx.now.getTime().toString(36)}`
  const redirects: Redirect[] = []
  const pending: Pending[] = []
  const born = ctx.child.data.born !== false
  let unbornSaid = false

  items.forEach((item, index) => {
    if (item.kind === 'other') {
      const r = item.what === 'sleep_start' || item.what === 'sleep_end' ? sleepRedirect(item.what, ctx) : { what: item.what, ...REDIRECT[item.what] }
      redirects.push(r)
      return
    }
    if (!born) {
      if (!unbornSaid) redirects.push({ what: 'unknown', text: `${ctx.child.data.name} aún no ha nacido: hablando solo se apunta lo de después de nacer. Lo de ahora, desde «+», en Hoy.`, path: TODAY_PATH })
      unbornSaid = true
      return
    }
    const key = mergeKey(item, ctx, index)
    const prev = pending.find((p) => p.key === key)
    if (prev) prev.item = mergeItems(prev.item, item)
    else pending.push({ key, item })
  })

  const rows: ProposalRow[] = []
  // Los sueños de esta misma propuesta que ya han pasado: dos dichos a la vez que se pisan tampoco cuadran.
  const proposedSleeps: Entry<'sleep'>[] = []
  pending.forEach((p, i) => {
    const built = buildRow(p.item, ctx)
    if ('path' in built) {
      redirects.push(built)
      return
    }
    let problem = check(built, ctx)
    if (!problem && built.type === 'sleep') {
      const data = (built.draft as Draft<'sleep'>).data
      if (sleepConflict(data, proposedSleeps, null, ctx.now)) problem = { code: 'overlap', text: 'Se solapa con otro sueño de esta misma lista: revisad las horas.' }
      else proposedSleeps.push({ id: `propuesto-${i}`, data } as Entry<'sleep'>)
    }
    rows.push({ ...built, key: `${built.type}-${i + 1}`, checked: !problem, ...(problem ? { problem } : {}) })
  })
  return { id, rows, redirects }
}
