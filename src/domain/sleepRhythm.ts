import { addDays } from './dates'
import { sleepIssues } from './sleepCheck'
import { allWakesTimed, asleepMinutes, awakeIntervals, RANGE_MIN_AGE_DAYS, sleepMinutes, typicalRange, wakeCount, type AwakeSlot, type Range } from './sleep'

export { typicalRange, type Range }
import type { Entry, IsoDate } from './types'

/**
 * «Su ritmo» (S4–S6, D19 y D21): describe lo que ha pasado en sus días, nunca lo que «toca».
 *
 * Un día de su ritmo va de las 18:00 de la víspera a las 18:00 del día: la noche que empezó la
 * tarde anterior, el despertar y las siestas de ese día. Así cada fila de la franja cuenta una
 * historia completa y la noche no queda partida a medianoche.
 */

const H = 3600_000

/** Mínimo de noches o de días completos para dar un rango (decisión de diseño, no evidencia). */
export const RHYTHM_MIN = 5
/** Un rato despierta de más de 8 h en el día casi siempre es que faltó apuntar una siesta. */
const MAX_DAY_GAP_H = 8
/** Desde los 3 años muchos ya no duermen siesta: un día sin siestas puede estar completo. */
const NO_NAP_CHECK_MONTHS = 36

export interface Segment {
  id: string
  kind: 'noche' | 'siesta'
  /** Milisegundos, ya recortados a la ventana. */
  from: number
  to: number
  running: boolean
  /** Despertares dentro del sueño, recortados a la ventana. */
  gaps: { from: number; to: number }[]
  /** El sueño empezó antes de la ventana o sigue después (cruza el borde). */
  cutStart: boolean
  cutEnd: boolean
  /** Duración del sueño entero, no del trozo dibujado. */
  minutes: number
}

/** Una fila de franja: un intervalo de tiempo y los trozos de sueño que caen dentro. */
export interface StripRow {
  date: IsoDate
  from: number
  to: number
  segments: Segment[]
}

export interface RhythmDay extends StripRow {
  date: IsoDate
  /** 18:00 de la víspera y 18:00 del día (ms). */
  from: number
  to: number
  segments: Segment[]
  /** Dormido dentro de la ventana (minutos). */
  totalMinutes: number
  /** La noche: empezó entre las 18:00 y las 06:00 y ya terminó. */
  night: null | {
    /** Se durmió, en minutos desde el mediodía de la víspera (las 0:30 son 750). */
    bedtime: number
    /** Se despertó, en minutos desde la medianoche del día. */
    wake: number
    minutes: number
    /** Despertares apuntados (null si no se sabe). */
    wakings: number | null
    /** Tramo seguido más largo, si se conocen los despertares. */
    longest: number | null
  }
  naps: number
  /** Noche y siestas apuntadas: sirve para el total del día y las siestas. */
  complete: boolean
}

const windowOf = (date: IsoDate) => {
  const [y, m, d] = date.split('-').map(Number)
  return { from: new Date(y, m - 1, d - 1, 18).getTime(), to: new Date(y, m - 1, d, 18).getTime(), midnight: new Date(y, m - 1, d).getTime() }
}

const startMs = (s: Entry<'sleep'>) => new Date(s.data.start).getTime()
const endMs = (s: Entry<'sleep'>, now: number) => (s.data.end ? new Date(s.data.end).getTime() : now)

/** Tramos dormidos de un sueño, quitando los despertares apuntados. */
function stretches(s: Entry<'sleep'>, now: number): number[] {
  const out: number[] = []
  let cursor = startMs(s)
  const wakes = [...(s.data.wakes ?? [])].sort((a, b) => a.start.localeCompare(b.start))
  for (const w of wakes) {
    out.push((new Date(w.start).getTime() - cursor) / 60000)
    cursor = w.end ? new Date(w.end).getTime() : now
  }
  out.push((endMs(s, now) - cursor) / 60000)
  return out
}

function segmentOf(s: Entry<'sleep'>, a: number, b: number, gaps: Segment['gaps'], nowMs: number): Segment {
  return { id: s.id, kind: s.data.kind, from: a, to: b, running: !s.data.end, gaps, cutStart: startMs(s) < a, cutEnd: endMs(s, nowMs) > b, minutes: sleepMinutes(s.data, new Date(nowMs)) }
}

/**
 * Un día natural (de 00:00 a 24:00) para dibujarlo: cada sueño se recorta al día y uno que cruza
 * la medianoche sale en dos filas, cada una con su trozo. No se suma ni se cambia nada: el
 * registro sigue siendo uno y su duración, la del sueño entero.
 */
export function calendarDay(sessions: Entry<'sleep'>[], date: IsoDate, now = new Date()): StripRow {
  const nowMs = now.getTime()
  const [y, m, d] = date.split('-').map(Number)
  const from = new Date(y, m - 1, d).getTime()
  const to = new Date(y, m - 1, d + 1).getTime()
  const segments: Segment[] = []
  for (const s of sessions) {
    const a = Math.max(startMs(s), from)
    const b = Math.min(endMs(s, nowMs), to, nowMs)
    if (b <= a) continue
    const gaps = (s.data.wakes ?? [])
      .map((w) => ({ from: Math.max(new Date(w.start).getTime(), a), to: Math.min(w.end ? new Date(w.end).getTime() : nowMs, b) }))
      .filter((g) => g.to > g.from)
    segments.push(segmentOf(s, a, b, gaps, nowMs))
  }
  segments.sort((p, q) => p.from - q.from)
  return { date, from, to, segments }
}

/** Días naturales, del más reciente (`last`) hacia atrás. */
export function calendarDays(sessions: Entry<'sleep'>[], last: IsoDate, count: number, now = new Date()): StripRow[] {
  return Array.from({ length: count }, (_, i) => calendarDay(sessions, addDays(last, -i), now))
}

/** Un día de su ritmo. */
export function rhythmDay(sessions: Entry<'sleep'>[], date: IsoDate, ageMonths: number, now = new Date()): RhythmDay {
  const nowMs = now.getTime()
  const { from, to, midnight } = windowOf(date)
  const inside = sessions.filter((s) => startMs(s) < to && endMs(s, nowMs) > from).sort((a, b) => startMs(a) - startMs(b))

  const segments: Segment[] = []
  for (const s of inside) {
    const a = Math.max(startMs(s), from)
    const b = Math.min(endMs(s, nowMs), to, nowMs)
    if (b <= a) continue
    const gaps = (s.data.wakes ?? [])
      .map((w) => ({ from: Math.max(new Date(w.start).getTime(), a), to: Math.min(w.end ? new Date(w.end).getTime() : nowMs, b) }))
      .filter((g) => g.to > g.from)
    segments.push(segmentOf(s, a, b, gaps, nowMs))
  }

  // Lo dormido de verdad (D100): sin los despertares y sin contar dos veces lo que se pisa.
  const total = asleepMinutes(inside.map((x) => x.data), from, Math.min(to, nowMs), now)

  // La noche: los sueños de noche que empezaron entre las 18:00 y las 06:00.
  const nights = inside.filter((s) => s.data.kind === 'noche' && startMs(s) >= from && startMs(s) < from + 12 * H)
  let night: RhythmDay['night'] = null
  if (nights.length && nights.every((s) => s.data.end)) {
    const first = nights[0]
    const lastEnd = Math.max(...nights.map((s) => endMs(s, nowMs)))
    const counts = nights.map((s) => wakeCount(s.data))
    const known = counts.every((c) => c != null)
    // Una noche partida en dos registros cuenta como un despertar más.
    const wakings = known ? (counts as number[]).reduce((a, b) => a + b, 0) + nights.length - 1 : null
    const detailed = nights.every((s) => allWakesTimed(s.data))
    night = {
      bedtime: (startMs(first) - (from - 6 * H)) / 60000,
      wake: (lastEnd - midnight) / 60000,
      minutes: asleepMinutes(nights.map((x) => x.data), -Infinity, Infinity, now),
      wakings,
      longest: detailed ? Math.max(...nights.flatMap((s) => stretches(s, nowMs))) : null,
    }
  }

  // Un día con algo que revisar (D100: se pisa o dura de más) no entra en su ritmo, como un día a medias.
  if (sleepIssues(inside, now).size) night = null
  const napList = inside.filter((s) => s.data.kind === 'siesta' && startMs(s) >= from)
  let complete = to <= nowMs && night != null && inside.every((s) => s.data.end)
  if (complete && ageMonths < NO_NAP_CHECK_MONTHS) {
    // ¿Hay algún rato despierta imposible de largo entre el despertar y las 18:00?
    let cursor = midnight + night!.wake * 60000
    for (const s of napList.filter((x) => startMs(x) >= cursor)) {
      if (startMs(s) - cursor > MAX_DAY_GAP_H * H) complete = false
      cursor = Math.max(cursor, endMs(s, nowMs))
    }
    if (to - cursor > MAX_DAY_GAP_H * H) complete = false
  }

  return { date, from, to, segments, totalMinutes: Math.round(total), night, naps: napList.length, complete }
}

/** Los días de su ritmo que terminan en `last`, del más antiguo al más reciente. */
export function rhythmDays(sessions: Entry<'sleep'>[], last: IsoDate, count: number, ageMonths: number, now = new Date()): RhythmDay[] {
  return Array.from({ length: count }, (_, i) => rhythmDay(sessions, addDays(last, i - count + 1), ageMonths, now))
}

export interface NapCount {
  /** Lo más habitual. */
  mode: number
  modeDays: number
  days: number
  /** Los demás valores, de más a menos días. */
  others: { naps: number; days: number }[]
  /** Alterna dos valores (el segundo, en el 30 % de los días o más). */
  mixed: boolean
}

export function napCount(days: RhythmDay[]): NapCount | null {
  if (!days.length) return null
  const freq = new Map<number, number>()
  for (const d of days) freq.set(d.naps, (freq.get(d.naps) ?? 0) + 1)
  // Empate: gana lo de los días más recientes.
  const recentFirst = [...days].reverse().map((d) => d.naps)
  const sorted = [...freq.entries()].sort((a, b) => b[1] - a[1] || recentFirst.indexOf(a[0]) - recentFirst.indexOf(b[0]))
  const [mode, modeDays] = sorted[0]
  const others = sorted.slice(1).map(([naps, n]) => ({ naps, days: n }))
  const mixed = others.length > 0 && others[0].days >= 2 && others[0].days / days.length >= 0.3
  return { mode, modeDays, days: days.length, others, mixed }
}

export interface AwakeBySlot {
  slot: AwakeSlot
  range: Range
  days: number
}

export interface Rhythm {
  /** Días mirados (7 o 14). */
  period: number
  nights: number
  fullDays: number
  bedtime: Range | null
  wake: Range | null
  night: Range | null
  wakings: { min: number; max: number; n: number } | null
  longest: Range | null
  naps: NapCount | null
  total: Range | null
  awake: AwakeBySlot[]
}

export type RhythmResult = { ok: true; rhythm: Rhythm } | { ok: false; reason: 'edad' } | { ok: false; reason: 'datos'; nights: number; fullDays: number }

const ifEnough = <T>(n: number, v: T) => (n >= RHYTHM_MIN ? v : null)
const SLOTS: AwakeSlot[] = ['levantarse', 'mediodia', 'tarde', 'antes-noche']

/**
 * Su ritmo de los últimos 7 días; si no hay bastante, de los últimos 14. Cada cifra solo sale
 * con 5 noches o 5 días completos detrás (D19: solo con datos suficientes).
 */
export function sleepRhythm(sessions: Entry<'sleep'>[], today: IsoDate, ageDays: number, now = new Date()): RhythmResult {
  if (ageDays < RANGE_MIN_AGE_DAYS) return { ok: false, reason: 'edad' }
  const ageMonths = ageDays / 30.44
  const compute = (period: number): Rhythm => {
    const days = rhythmDays(sessions, today, period, ageMonths, now)
    const nights = days.filter((d) => d.night).map((d) => d.night!)
    const full = days.filter((d) => d.complete)
    const counts = nights.map((n) => n.wakings).filter((w): w is number => w != null)
    const longest = nights.map((n) => n.longest).filter((w): w is number => w != null)
    const since = days[0].from
    const intervals = awakeIntervals(sessions).filter((i) => i.from.getTime() >= since && i.from.getTime() < now.getTime())
    const awake: AwakeBySlot[] = []
    for (const slot of SLOTS) {
      const list = intervals.filter((i) => i.slot === slot)
      const nDays = new Set(list.map((i) => i.from.toDateString())).size
      if (list.length >= 5 && nDays >= 4) awake.push({ slot, range: typicalRange(list.map((i) => i.minutes))!, days: nDays })
    }
    return {
      period,
      nights: nights.length,
      fullDays: full.length,
      bedtime: ifEnough(nights.length, typicalRange(nights.map((n) => n.bedtime))),
      wake: ifEnough(nights.length, typicalRange(nights.map((n) => n.wake))),
      night: ifEnough(nights.length, typicalRange(nights.map((n) => n.minutes))),
      wakings: counts.length >= RHYTHM_MIN ? { min: Math.min(...counts), max: Math.max(...counts), n: counts.length } : null,
      longest: ifEnough(longest.length, typicalRange(longest)),
      naps: ifEnough(full.length, napCount(full)),
      total: ifEnough(full.length, typicalRange(full.map((d) => d.totalMinutes))),
      awake,
    }
  }
  let r = compute(7)
  if (r.nights < RHYTHM_MIN || r.fullDays < RHYTHM_MIN) {
    const wider = compute(14)
    if (wider.nights > r.nights || wider.fullDays > r.fullDays) r = wider
  }
  if (r.nights < RHYTHM_MIN && r.fullDays < RHYTHM_MIN && !r.awake.length) return { ok: false, reason: 'datos', nights: r.nights, fullDays: r.fullDays }
  return { ok: true, rhythm: r }
}

export interface WeekStats {
  /** Primer y último día de la semana (bloques de 7 días que acaban hoy). */
  start: IsoDate
  end: IsoDate
  nights: number
  fullDays: number
  /** Lo habitual de cada semana (mediana), con 3 días o más. */
  total: number | null
  night: number | null
  bedtime: number | null
  wake: number | null
  wakings: number | null
  naps: NapCount | null
  /** De lo más bajo a lo más alto de esa semana (como en «Su ritmo»), con 3 días o más. */
  ranges: { total: Range | null; night: Range | null; bedtime: Range | null; wake: Range | null; wakings: Range | null }
}

const rangeOf = (v: number[]) => (v.length >= 3 ? typicalRange(v) : null)
const medianOf = (v: number[]) => (v.length >= 3 ? typicalRange(v)!.mid : null)

/** Semana a semana, de la más antigua a la actual (bloques de 7 días que terminan hoy). */
export function weeklyStats(sessions: Entry<'sleep'>[], today: IsoDate, weeks: number, ageDays: number, now = new Date()): WeekStats[] {
  const ageMonths = ageDays / 30.44
  const all = rhythmDays(sessions, today, weeks * 7, ageMonths, now)
  return Array.from({ length: weeks }, (_, w) => {
    const days = all.slice(w * 7, w * 7 + 7)
    const nights = days.filter((d) => d.night).map((d) => d.night!)
    const full = days.filter((d) => d.complete)
    const counts = nights.map((n) => n.wakings).filter((x): x is number => x != null)
    return {
      start: days[0].date,
      end: days[days.length - 1].date,
      nights: nights.length,
      fullDays: full.length,
      total: medianOf(full.map((d) => d.totalMinutes)),
      night: medianOf(nights.map((n) => n.minutes)),
      bedtime: medianOf(nights.map((n) => n.bedtime)),
      wake: medianOf(nights.map((n) => n.wake)),
      wakings: medianOf(counts),
      naps: full.length >= 3 ? napCount(full) : null,
      ranges: {
        total: rangeOf(full.map((d) => d.totalMinutes)),
        night: rangeOf(nights.map((n) => n.minutes)),
        bedtime: rangeOf(nights.map((n) => n.bedtime)),
        wake: rangeOf(nights.map((n) => n.wake)),
        wakings: rangeOf(counts),
      },
    }
  })
}

export type ChangeMetric = 'night' | 'bedtime' | 'wake' | 'naps' | 'wakings' | 'total'

export interface SleepChange {
  metric: ChangeMetric
  changed: boolean
  /** Lo habitual hace un mes y estas dos semanas. */
  before: number
  after: number
  /** Solo para las siestas: el reparto de las dos épocas. */
  napsBefore?: NapCount
  napsAfter?: NapCount
}

/** Cuánto tiene que moverse algo para contarlo como cambio (decisión de diseño, no evidencia). */
export const CHANGE_THRESHOLD: Record<Exclude<ChangeMetric, 'naps'>, number> = { night: 30, bedtime: 20, wake: 20, wakings: 1, total: 45 }

/**
 * Cambios frente a sus propias semanas (S6): estas dos semanas frente a hace un mes (de 4 a 8
 * semanas atrás). Solo compara cosas con 5 días o más en las dos épocas. Observaciones, no
 * explicaciones: no dice por qué (D19).
 */
export function sleepChanges(sessions: Entry<'sleep'>[], today: IsoDate, ageDays: number, now = new Date()): SleepChange[] | null {
  if (ageDays < RANGE_MIN_AGE_DAYS + 28) return null
  const ageMonths = ageDays / 30.44
  const recent = rhythmDays(sessions, today, 14, ageMonths, now)
  const before = rhythmDays(sessions, addDays(today, -28), 28, ageMonths, now)
  const out: SleepChange[] = []
  const nightsOf = (days: RhythmDay[]) => days.filter((d) => d.night).map((d) => d.night!)
  const compare = (metric: Exclude<ChangeMetric, 'naps'>, a: number[], b: number[]) => {
    if (a.length < RHYTHM_MIN || b.length < RHYTHM_MIN) return
    const x = typicalRange(a)!.mid
    const y = typicalRange(b)!.mid
    out.push({ metric, changed: Math.abs(y - x) >= CHANGE_THRESHOLD[metric], before: x, after: y })
  }
  const nb = nightsOf(before)
  const na = nightsOf(recent)
  compare('night', nb.map((n) => n.minutes), na.map((n) => n.minutes))
  compare('bedtime', nb.map((n) => n.bedtime), na.map((n) => n.bedtime))
  compare('wake', nb.map((n) => n.wake), na.map((n) => n.wake))
  const wb = nb.map((n) => n.wakings).filter((x): x is number => x != null)
  const wa = na.map((n) => n.wakings).filter((x): x is number => x != null)
  compare('wakings', wb, wa)
  const fb = before.filter((d) => d.complete)
  const fa = recent.filter((d) => d.complete)
  compare('total', fb.map((d) => d.totalMinutes), fa.map((d) => d.totalMinutes))
  if (fb.length >= RHYTHM_MIN && fa.length >= RHYTHM_MIN) {
    const x = napCount(fb)!
    const y = napCount(fa)!
    out.push({ metric: 'naps', changed: x.mode !== y.mode || (y.mixed && !x.mixed), before: x.mode, after: y.mode, napsBefore: x, napsAfter: y })
  }
  return out.length ? out : null
}

/** Lo dormido en las últimas `hours` horas: para los primeros meses, cuando aún no hay ritmo. */
export function lastHours(sessions: Entry<'sleep'>[], hours: number, now = new Date()) {
  const nowMs = now.getTime()
  const from = nowMs - hours * H
  const segments: Segment[] = []
  let total = 0
  let longest = 0
  for (const s of sessions) {
    const a = Math.max(startMs(s), from)
    const b = Math.min(endMs(s, nowMs), nowMs)
    if (b <= a) continue
    total += (b - a) / 60000
    longest = Math.max(longest, ...stretches(s, nowMs))
    segments.push(segmentOf(s, a, b, [], nowMs))
  }
  segments.sort((x, y) => x.from - y.from)
  return { from, to: nowMs, segments, totalMinutes: Math.round(total), count: segments.length, longest: Math.round(longest) }
}
