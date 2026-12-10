import { addDays, parseDate, toIsoDate } from './dates'
import { asleepMinutes } from './sleep'
import { sleepDayDetail } from './sleepDay'
import { wasFed } from './sleepEdit'
import type { Entry, IsoDate } from './types'
import { readSleeps } from './sleepKinds'

/**
 * Tendencias y estadísticas (D54), como las de Napper, con sus datos y nada más: cada día, las
 * cifras apuntadas; cada semana, la media de sus días. Un día va de que se despierta a que se
 * despierta al día siguiente (D52). Una cifra que necesita el día entero solo sale si el día está
 * entero apuntado; si no, queda vacía (no cuenta como cero).
 */

const MIN = 60_000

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
  /** Cada siesta: cuándo empezó y terminó (minutos desde la medianoche) y cuánto duró. */
  naps: { from: number; to: number; minutes: number }[]
  /** Despierta en total entre levantarse y acostarse. */
  awakeTotal: number | null
  /** Los ratos despierta del día, en orden (entre levantarse, siestas y acostarse). */
  wakeWindows: { from: number; to: number; minutes: number }[]
  /** Despertares de la noche, despierta por la noche (los que tienen hora) y tomas. */
  nightWakes: number | null
  nightAwake: number | null
  nightFeeds: number | null
  /** Horas de las tomas de la noche (minutos desde el mediodía). */
  feedTimes: number[]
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
  // Medianoche de ese día (parseDate da el mediodía).
  const dayStart = new Date(parseDate(date).setHours(0, 0, 0, 0)).getTime()
  const rel = (ms: number) => (ms - dayStart) / MIN
  const naps = d.naps.filter((n) => known && n.data.end).map((n) => {
    const a = new Date(n.data.start).getTime()
    const b = new Date(n.data.end!).getTime()
    // Lo dormido de verdad (D100), sin sus despertares.
    return { from: rel(a), to: rel(b), minutes: asleepMinutes([n.data]) }
  })
  const windows = [...d.rows].reverse().filter((r) => known && r.type === 'awake' && !r.open) as { from: number; to: number }[]
  const wakes = known ? d.nights.flatMap((n) => n.data.wakes ?? []) : []
  // Despierta por la noche: los despertares con hora de fin y los huecos entre trozos.
  const between = d.nights.slice(1).reduce((m, n, i) => m + Math.max(0, new Date(n.data.start).getTime() - new Date(d.nights[i].data.end ?? n.data.start).getTime()) / MIN, 0)
  return {
    date,
    totalSleep: d.wokeAt != null && nightDone ? t.sleepMinutes : null,
    daySleep: napsDone ? t.napMinutes : null,
    nightSleep: nightDone ? t.nightMinutes : null,
    wokeAt: known && d.wokeAt != null ? minuteOfDay(d.wokeAt) : null,
    bedAt: known && d.bedAt != null ? fromNoon(d.bedAt) : null,
    napCount: napsDone ? t.napCount : null,
    naps,
    awakeTotal: napsDone ? t.awakeMinutes : null,
    wakeWindows: windows.map((w) => ({ from: rel(w.from), to: rel(w.to), minutes: (w.to - w.from) / MIN })),
    nightWakes: nightDone ? t.nightWakes : null,
    nightAwake: nightDone ? Math.round(between + wakes.filter((w) => w.end).reduce((m, w) => m + (new Date(w.end!).getTime() - new Date(w.start).getTime()) / MIN, 0)) : null,
    nightFeeds: nightDone ? wakes.filter(wasFed).length : null,
    feedTimes: wakes.filter(wasFed).map((w) => fromNoon(new Date(w.start).getTime())),
    review,
  }
}

/** Los días de `from` a `to` (incluidos), sin pasar de hoy ni de antes de nacer. */
export function statsRange(all: Entry<'sleep'>[], from: IsoDate, to: IsoDate, birthDate: IsoDate, now = new Date()): DayStats[] {
  const sessions = readSleeps(all)
  const out: DayStats[] = []
  const last = to > toIsoDate(now) ? toIsoDate(now) : to
  for (let d = from < birthDate ? birthDate : from; d <= last; d = addDays(d, 1)) {
    const age = Math.round((parseDate(d).getTime() - parseDate(birthDate).getTime()) / 86_400_000)
    out.push(dayStats(sessions, d, age, now))
  }
  return out
}

export const mean = (xs: (number | null)[]): number | null => {
  const v = xs.filter((x): x is number => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

/** Cuánto suma cada siesta por orden (primera, segunda…): media de su duración y su parte del sueño de día. */
export function napsByOrdinal(days: DayStats[], max = 4): { ordinal: number; perDay: (number | null)[]; mean: number | null; share: number }[] {
  const total = days.reduce((m, d) => m + d.naps.reduce((a, n) => a + n.minutes, 0), 0)
  const n = Math.min(max, Math.max(0, ...days.map((d) => d.naps.length)))
  return Array.from({ length: n }, (_, i) => {
    const perDay = days.map((d) => d.naps[i]?.minutes ?? null)
    const sum = perDay.reduce<number>((a, b) => a + (b ?? 0), 0)
    return { ordinal: i + 1, perDay, mean: mean(perDay), share: total ? sum / total : 0 }
  })
}

/**
 * Agrupa los días por cuántas siestas hicieron (1, 2, 3…) y da la media de cada siesta (o de cada
 * rato despierta) por orden: las barras apiladas de Napper.
 */
export function byNapCount(days: DayStats[], pick: 'naps' | 'windows'): { count: number; days: number; parts: number[] }[] {
  const groups = new Map<number, DayStats[]>()
  for (const d of days) {
    if (d.napCount == null || d.napCount === 0) continue
    groups.set(d.napCount, [...(groups.get(d.napCount) ?? []), d])
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([count, list]) => {
      const len = pick === 'naps' ? count : count + 1
      const parts = Array.from({ length: len }, (_, i) => mean(list.map((d) => (pick === 'naps' ? d.naps[i]?.minutes : d.wakeWindows[i]?.minutes) ?? null)) ?? 0)
      return { count, days: list.length, parts }
    })
}

export interface WeekStats {
  monday: IsoDate
  days: DayStats[]
}

/** Semanas de lunes a domingo que terminan en la de `to`. */
export function weeksRange(sessions: Entry<'sleep'>[], to: IsoDate, weeks: number, birthDate: IsoDate, now = new Date()): WeekStats[] {
  const d = parseDate(to)
  const lastMonday = addDays(to, -((d.getDay() + 6) % 7))
  const firstMonday = addDays(lastMonday, -7 * (weeks - 1))
  const all = statsRange(sessions, firstMonday, addDays(lastMonday, 6), birthDate, now)
  return Array.from({ length: weeks }, (_, i) => {
    const monday = addDays(firstMonday, 7 * i)
    const sunday = addDays(monday, 6)
    return { monday, days: all.filter((x) => x.date >= monday && x.date <= sunday) }
  }).filter((w) => w.days.length > 0)
}
