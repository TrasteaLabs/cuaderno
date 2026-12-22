import { addDays, diffDays, toIsoDate } from './dates'
import { asleepIntervals, asleepMinutes, longestStretch, typicalRange, type Range } from './sleep'
import { sleepDayDetail } from './sleepDay'
import { currentSleepDay } from './sleepEdit'
import type { Entry, IsoDate, SleepData } from './types'
import { readSleeps } from './sleepKinds'

/**
 * Las estadísticas del sueño (D115), con sus datos y nada más. Se cuentan días enteros: de que se despierta a que se
 * despierta al día siguiente (D52), y el último es el que acabó esta mañana. Una cifra que necesita el día entero solo
 * sale si el día está entero apuntado; si no, queda vacía (no cuenta como cero).
 */

const MIN = 60_000
/** Una semana de las estadísticas: 7 días seguidos, no de lunes a domingo, para que nunca salga a medias. */
export const WEEK = 7
/** Con menos días que estos, ni media ni rango (decisión de diseño, no evidencia). */
export const MIN_DAYS = 3

export interface DayStats {
  date: IsoDate
  /** Siestas más la noche de ese día. Solo con el día entero (se levantó y la noche ya acabó). */
  totalSleep: number | null
  /** Siestas, con el día de siestas entero (se levantó y se acostó). */
  daySleep: number | null
  /** La noche de ese día, ya terminada. */
  nightSleep: number | null
  /** Minutos desde la medianoche a los que se despertó por la mañana. */
  wokeAt: number | null
  /** Minutos desde el mediodía a los que se durmió por la noche (para que las 00:30 no salten al principio). */
  bedAt: number | null
  napCount: number | null
  /** Lo que duró cada siesta. */
  naps: number[]
  /** Los ratos sin dormir entre levantarse, las siestas y acostarse. */
  awake: number[]
  /** De la noche: sus despertares, las tomas y el tramo dormido más largo. */
  nightWakes: number | null
  nightFeeds: number | null
  longestNight: number | null
  /** Tiene algún sueño que revisar (D100): sus cifras quedan vacías y no cuenta en las medias hasta que se corrija. */
  review: boolean
}

const minuteOfDay = (ms: number) => {
  const d = new Date(ms)
  return d.getHours() * 60 + d.getMinutes()
}
const fromNoon = (ms: number) => (minuteOfDay(ms) - 720 + 1440) % 1440

export function dayStats(sessions: Entry<'sleep'>[], date: IsoDate, ageDays: number, now = new Date()): DayStats {
  const d = sleepDayDetail(sessions, date, ageDays, now)
  const t = d.totals
  // Un día con algo que revisar (D100) cuenta como uno a medias: sin cifras, fuera de las medias.
  const review = d.issues.size > 0
  const known = !review
  // La noche, en todos sus trozos (D100): terminada cuando el último ha terminado.
  const nightDone = known && d.nights.length > 0 && d.nights.every((n) => !!n.data.end)
  const napsDone = known && d.wokeAt != null && d.bedAt != null && !d.naps.some((n) => !n.data.end)
  return {
    date,
    totalSleep: d.wokeAt != null && nightDone ? t.sleepMinutes : null,
    daySleep: napsDone ? t.napMinutes : null,
    nightSleep: nightDone ? t.nightMinutes : null,
    wokeAt: known && d.wokeAt != null ? minuteOfDay(d.wokeAt) : null,
    bedAt: known && d.bedAt != null ? fromNoon(d.bedAt) : null,
    napCount: napsDone ? t.napCount : null,
    // Lo dormido de verdad (D100), sin sus despertares.
    naps: known ? d.naps.filter((n) => n.data.end).map((n) => asleepMinutes([n.data])) : [],
    // Los huecos entre los trozos de la noche son despertares, no ratos sin dormir (D115).
    awake: known && d.bedAt != null ? [...d.rows].reverse().flatMap((r) => (r.type === 'awake' && !r.night ? [(r.to - r.from) / MIN] : [])) : [],
    nightWakes: nightDone ? t.nightWakes : null,
    nightFeeds: nightDone ? t.nightFeeds : null,
    longestNight: nightDone ? longestStretch(d.nights.map((n) => n.data)) : null,
    review,
  }
}

/** Los días de `from` a `to` (incluidos), sin pasar de hoy ni de antes de nacer. */
export function statsRange(all: Entry<'sleep'>[], from: IsoDate, to: IsoDate, birthDate: IsoDate, now = new Date()): DayStats[] {
  const sessions = readSleeps(all, now)
  const out: DayStats[] = []
  const last = to > toIsoDate(now) ? toIsoDate(now) : to
  for (let d = from < birthDate ? birthDate : from; d <= last; d = addDays(d, 1)) out.push(dayStats(sessions, d, diffDays(birthDate, d), now))
  return out
}

/** El último día entero: el de ayer o, con la noche aún en marcha, el de antes. */
export const lastWholeDay = (all: Entry<'sleep'>[], now = new Date()) => addDays(currentSleepDay(all, now), -1)

export interface Week {
  from: IsoDate
  to: IsoDate
  days: DayStats[]
}

/** Las `count` semanas que acaban en `to`, de la más antigua a la más reciente, sin las de antes de nacer. */
export function weeksUntil(all: Entry<'sleep'>[], to: IsoDate, count: number, birthDate: IsoDate, now = new Date()): Week[] {
  const sessions = readSleeps(all, now)
  return Array.from({ length: count }, (_, i) => addDays(to, -WEEK * (count - 1 - i)))
    .filter((end) => end >= birthDate)
    .map((end) => ({ from: addDays(end, 1 - WEEK), to: end, days: statsRange(sessions, addDays(end, 1 - WEEK), end, birthDate, now) }))
}

const one = (v: number | null) => (v == null ? [] : [v])

/** Cada cifra de las estadísticas, con lo que aporta un día (varios valores si se repite: cada siesta, cada rato). */
const VALUES = {
  total: (d: DayStats) => one(d.totalSleep),
  day: (d: DayStats) => one(d.daySleep),
  night: (d: DayStats) => one(d.nightSleep),
  longest: (d: DayStats) => one(d.longestNight),
  wakes: (d: DayStats) => one(d.nightWakes),
  feeds: (d: DayStats) => one(d.nightFeeds),
  naps: (d: DayStats) => one(d.napCount),
  nap: (d: DayStats) => d.naps,
  awake: (d: DayStats) => d.awake,
  wokeAt: (d: DayStats) => one(d.wokeAt),
  bedAt: (d: DayStats) => one(d.bedAt),
}
export type StatId = keyof typeof VALUES

/** Los días con noche y siestas enteras: la noche y las siestas de estos suman su total al día. */
export const wholeDays = (days: DayStats[]) => days.filter((d) => d.totalSleep != null)

const enough = (days: DayStats[], id: StatId) => days.filter((d) => VALUES[id](d).length).length >= MIN_DAYS

/** La media de esos días, si hay bastantes con ese dato. */
export const average = (days: DayStats[], id: StatId): number | null => (enough(days, id) ? mean(days.flatMap(VALUES[id])) : null)

/** Lo habitual esos días, como rango (D21), si hay bastantes con ese dato. */
export const usual = (days: DayStats[], id: StatId): Range | null => (enough(days, id) ? typicalRange(days.flatMap(VALUES[id])) : null)

/** Si se apuntan: con todas las noches a cero, no se sabe si no hubo o si no se apuntan, y no se enseña un cero. */
export const isRecorded = (days: DayStats[], id: 'wakes' | 'feeds') => days.some((d) => VALUES[id](d)[0] > 0)

export const mean = (xs: (number | null)[]): number | null => {
  const v = xs.filter((x): x is number => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

export interface StripPiece {
  id: string
  kind: SleepData['kind']
  /** Dónde empieza y dónde acaba, de 0 (las 06:00) a 1 (las 06:00 del día siguiente). */
  from: number
  to: number
}

/** Un día dibujado de 06:00 a 06:00, para que la noche salga entera a la derecha: lo dormido, sin los despertares. */
export function dayStrip(all: Entry<'sleep'>[], date: IsoDate, now = new Date()): StripPiece[] {
  const [y, m, d] = date.split('-').map(Number)
  const from = new Date(y, m - 1, d, 6).getTime()
  const to = new Date(y, m - 1, d + 1, 6).getTime()
  return readSleeps(all, now).flatMap((s) =>
    asleepIntervals(s.data, now)
      .filter(([a, b]) => b > from && a < to)
      .map(([a, b]) => ({ id: s.id, kind: s.data.kind, from: (Math.max(a, from) - from) / (to - from), to: (Math.min(b, to) - from) / (to - from) })),
  )
}
