import { addDays, toIsoDate } from './dates'
import { asleepMinutes, classifySleep, RANGE_MIN_AGE_DAYS, typicalRange, type Range } from './sleep'
import { sleepRhythm } from './sleepRhythm'
import type { Entry, IsoDate } from './types'

/**
 * «Sueño de hoy» (S9, D30): el arco del día y el de la noche, como en Napper.
 *
 * - El arco del día va de que se levanta a que se acuesta; el de la noche, al revés.
 * - Las siestas «esperadas» son las horas a las que ha dormido siesta sus últimos 7 días: un dato
 *   suyo, en pasado. La cuenta atrás es un rango sacado de esas mismas horas, nunca una cifra exacta
 *   (D30: lo pidió la familia sabiendo que no hay predictores validados).
 * - Antes de las 8 semanas, o sin datos suficientes, no hay ni siestas esperadas ni cuenta atrás.
 */

const MIN = 60_000
const H = 60 * MIN

/** Siestas de estos días que se agrupan como «la misma» si empiezan a menos de esto. */
const CLUSTER_GAP_MIN = 75
/** Días (de 7) en que tiene que repetirse una siesta para darla por habitual. */
const USUAL_MIN_DAYS = 4
/** Una siesta de hoy «es» la habitual si empieza hasta esto antes o después de su rango. */
const MATCH_MARGIN_MIN = 45

export interface ArcItem {
  id: string
  kind: 'noche' | 'siesta'
  /** Milisegundos, recortados al arco. */
  from: number
  to: number
  running: boolean
  /** Despertares dentro del sueño. */
  gaps: { from: number; to: number }[]
}

/** Una siesta habitual de sus últimos 7 días, en minutos desde la medianoche. */
export interface UsualNap {
  start: Range
  /** Lo más habitual al terminar. */
  end: number
  /** De lo más temprano a lo más tarde al terminar. */
  endRange: Range
  /** Cuánto dura. */
  duration: Range
  /** Cuánto estuvo despierta antes (desde el sueño anterior), si se sabe. */
  awakeBefore: Range | null
  days: number
  /** Cada uno de los 7 días: cuándo empezó y terminó esa siesta (null si no la hubo). */
  perDay: { date: IsoDate; start: number | null; end: number | null }[]
}

export interface Expected {
  /** Dibujo: de su hora habitual de empezar a la de terminar (ms). */
  from: number
  to: number
  /** Rango de horas a las que ha empezado (ms), para la cuenta atrás. */
  startLo: number
  startHi: number
}

export interface Arc {
  mode: 'dia' | 'noche'
  start: number
  end: number
  /** Se sabe a qué hora empezó o terminó (si no, es su hora habitual o una por defecto). */
  startKnown: boolean
  endKnown: boolean
  items: ArcItem[]
  /** Lo dormido de verdad en el arco (D100): de día, las siestas; de noche, todos los trozos de la noche. */
  asleep: number
  expected: Expected[]
  /** Noche: su hora habitual de despertarse, si la noche sigue en marcha (ms). */
  usualWake: { lo: number; hi: number } | null
  /** Día: su hora habitual de dormirse por la noche (ms). */
  usualBed: { lo: number; hi: number } | null
  /** Noche: la que se dibuja. Día: la que terminó al levantarse. */
  night: Entry<'sleep'> | null
  /** Día: la noche de ese día, la que empieza al acostarla (D52). */
  evening: Entry<'sleep'> | null
}

const midnightOf = (date: IsoDate) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}
const startMs = (s: Entry<'sleep'>) => new Date(s.data.start).getTime()
const endMs = (s: Entry<'sleep'>, now: number) => (s.data.end ? new Date(s.data.end).getTime() : now)
const minuteOfDay = (ms: number) => {
  const d = new Date(ms)
  return d.getHours() * 60 + d.getMinutes()
}

function itemOf(s: Entry<'sleep'>, a: number, b: number, now: number): ArcItem {
  const from = Math.max(startMs(s), a)
  const to = Math.min(endMs(s, now), b)
  const gaps = (s.data.wakes ?? [])
    .map((w) => ({ from: Math.max(new Date(w.start).getTime(), from), to: Math.min(w.end ? new Date(w.end).getTime() : now, to) }))
    .filter((g) => g.to > g.from)
  return { id: s.id, kind: s.data.kind, from, to, running: !s.data.end, gaps }
}

/**
 * Sus siestas habituales: las de los 7 días antes de `date`, agrupadas por la hora a la que
 * empezaron. Solo cuentan las que se repiten al menos 4 días de 7.
 */
export function usualNaps(sessions: Entry<'sleep'>[], date: IsoDate, ageDays: number): UsualNap[] {
  const date0 = date
  if (ageDays < RANGE_MIN_AGE_DAYS) return []
  const from = midnightOf(addDays(date, -7))
  const to = midnightOf(date)
  const ended = sessions.filter((s) => s.data.end).map((s) => ({ a: startMs(s), b: new Date(s.data.end!).getTime() }))
  const naps = sessions
    .filter((s) => s.data.kind === 'siesta' && s.data.end && startMs(s) >= from && startMs(s) < to)
    .map((s) => {
      const a = startMs(s)
      const start = minuteOfDay(a)
      const endAbs = new Date(s.data.end!).getTime()
      // Despierta antes: desde que terminó el sueño anterior (si fue en las 8 h previas).
      const prev = ended.filter((o) => o.b <= a && o.b > a - 8 * H).reduce((m, o) => Math.max(m, o.b), 0)
      return { start, end: start + (endAbs - a) / MIN, day: toIsoDate(new Date(a)), awake: prev ? (a - prev) / MIN : null }
    })
    .sort((a, b) => a.start - b.start)
  const groups: (typeof naps)[] = []
  for (const n of naps) {
    const last = groups[groups.length - 1]
    if (last && n.start - last[last.length - 1].start <= CLUSTER_GAP_MIN) last.push(n)
    else groups.push([n])
  }
  return groups
    .map((g) => ({ g, days: new Set(g.map((n) => n.day)).size }))
    .filter(({ days }) => days >= USUAL_MIN_DAYS)
    .map(({ g, days }) => {
      const endRange = typicalRange(g.map((n) => n.end))!
      const awake = g.map((n) => n.awake).filter((x): x is number => x != null)
      const perDay = Array.from({ length: 7 }, (_, i) => {
        const date = addDays(date0, i - 7)
        const n = g.find((x) => x.day === date)
        return { date, start: n?.start ?? null, end: n?.end ?? null }
      })
      return { start: typicalRange(g.map((n) => n.start))!, end: endRange.mid, endRange, duration: typicalRange(g.map((n) => n.end - n.start))!, awakeBefore: awake.length >= 3 ? typicalRange(awake) : null, days, perDay }
    })
}

/** Su hora habitual de dormirse (minutos desde el mediodía) y de despertarse (desde la medianoche). */
function usualNight(sessions: Entry<'sleep'>[], date: IsoDate, ageDays: number, now: Date) {
  const r = sleepRhythm(sessions, date, ageDays, now)
  return r.ok ? { bed: r.rhythm.bedtime, wake: r.rhythm.wake } : { bed: null, wake: null }
}

const at = (anchor: number, r: Range) => ({ lo: anchor + r.lo * MIN, hi: anchor + r.hi * MIN, mid: anchor + r.mid * MIN })

/** La noche que terminó la mañana de `date` (o que sigue en marcha desde la víspera). */
export function morningNight(sessions: Entry<'sleep'>[], date: IsoDate, now: number) {
  const midnight = midnightOf(date)
  let last =
    sessions
      .filter((s) => s.data.kind === 'noche' && startMs(s) < midnight + 6 * H && endMs(s, now) >= midnight)
      .sort((a, b) => startMs(b) - startMs(a))[0] ?? null
  // La noche en trozos (013, D100): un trozo de noche que empieza a menos de 2 h del anterior, antes del mediodía,
  // sigue siendo la noche aunque empiece pasadas las 06:00 (21–23:30, 00:15–05:00 y 06:15–08:00: se levanta a las 08:00).
  while (last) {
    const prev: Entry<'sleep'> = last
    const end = endMs(prev, now)
    const next = sessions
      .filter((s) => s.data.kind === 'noche' && startMs(s) > startMs(prev) && startMs(s) <= end + 2 * H && startMs(s) < midnight + 12 * H)
      .sort((a, b) => startMs(a) - startMs(b))[0]
    if (!next) break
    last = next
  }
  return last
}

/** La noche que empieza la tarde de `date`. */
function eveningNight(sessions: Entry<'sleep'>[], date: IsoDate, after: number) {
  const midnight = midnightOf(date)
  return (
    sessions
      .filter((s) => s.data.kind === 'noche' && startMs(s) >= Math.max(after, midnight + 12 * H) && startMs(s) < midnight + 30 * H)
      .sort((a, b) => startMs(a) - startMs(b))[0] ?? null
  )
}

/** El arco del día: de que se levanta a que se acuesta. */
export function dayArc(sessions: Entry<'sleep'>[], date: IsoDate, ageDays: number, now = new Date()): Arc {
  const nowMs = now.getTime()
  const midnight = midnightOf(date)
  const isToday = nowMs >= midnight && nowMs < midnight + 24 * H
  const usual = usualNight(sessions, date, ageDays, now)
  const bed = usual.bed && at(midnight + 12 * H, usual.bed)
  const usualWake = usual.wake && at(midnight, usual.wake)

  const morning = morningNight(sessions, date, nowMs)
  const wokeAt = morning?.data.end ? new Date(morning.data.end).getTime() : null
  let start = wokeAt ?? usualWake?.mid ?? midnight + 6 * H
  const evening = eveningNight(sessions, date, start)
  let end = evening ? startMs(evening) : (bed?.mid ?? midnight + 21 * H)

  // Lo de antes de levantarse es de la noche (en las primeras semanas, varios trozos).
  const floor = wokeAt ?? midnight + 4 * H
  const inDay = sessions.filter((s) => s !== morning && s !== evening && startMs(s) >= floor && startMs(s) < midnight + 24 * H)
  for (const s of inDay) {
    start = Math.min(start, startMs(s))
    if (!evening) end = Math.max(end, endMs(s, nowMs))
  }
  if (isToday && !evening) end = Math.max(end, nowMs + 30 * MIN)
  start = Math.min(start, end - 2 * H)

  const items = inDay.map((s) => itemOf(s, start, end, nowMs)).filter((i) => i.to > i.from).sort((a, b) => a.from - b.from)

  let expected: Expected[] = []
  if (isToday) {
    const lastNapEnd = items.filter((i) => i.kind === 'siesta').reduce((m, i) => Math.max(m, i.to), start)
    expected = usualNaps(sessions, date, ageDays)
      .filter((u) => !items.some((i) => i.kind === 'siesta' && minuteOfDay(i.from) >= u.start.lo - MATCH_MARGIN_MIN && minuteOfDay(i.from) <= u.start.hi + MATCH_MARGIN_MIN))
      .map((u) => ({ from: midnight + u.start.mid * MIN, to: midnight + u.end * MIN, startLo: midnight + u.start.lo * MIN, startHi: midnight + u.start.hi * MIN }))
      .filter((e) => e.from >= lastNapEnd && e.to > nowMs && e.to <= end)
  }

  return {
    mode: 'dia',
    start,
    end,
    startKnown: wokeAt != null,
    endKnown: evening != null,
    items,
    asleep: asleepMinutes(inDay.filter((s) => s.data.kind === 'siesta').map((s) => s.data), start, end, now),
    expected,
    usualWake: null,
    usualBed: bed && !evening ? { lo: bed.lo, hi: bed.hi } : null,
    night: morning,
    evening,
  }
}

/**
 * El arco de la noche: de que se acuesta a que se levanta. La noche de un día es la que empieza
 * al acostarla ese día (D52; antes era la que terminaba esa mañana). En las primeras semanas la
 * noche puede estar en varios trozos: el arco va del primero al último y los dibuja todos.
 */
export function nightArc(sessions: Entry<'sleep'>[], date: IsoDate, ageDays: number, now = new Date()): Arc {
  const nowMs = now.getTime()
  const from = midnightOf(date) + 18 * H
  const nights = sessions.filter((s) => s.data.kind === 'noche' && startMs(s) >= from && startMs(s) < from + 12 * H && startMs(s) <= nowMs).sort((a, b) => startMs(a) - startMs(b))
  const usual = usualNight(sessions, date, ageDays, now)
  const wake = usual.wake && at(midnightOf(addDays(date, 1)), usual.wake)
  const bed = usual.bed && at(midnightOf(date) + 12 * H, usual.bed)

  if (!nights.length) {
    const start = bed?.mid ?? midnightOf(date) + 21 * H
    return { mode: 'noche', start, end: wake?.mid ?? midnightOf(addDays(date, 1)) + 7 * H, startKnown: false, endKnown: false, items: [], asleep: 0, expected: [], usualWake: null, usualBed: null, night: null, evening: null }
  }
  const night = nights[nights.length - 1]
  const start = startMs(nights[0])
  const running = !night.data.end
  const end = running ? Math.max(nowMs + 30 * MIN, wake?.hi ?? start + 11 * H) : endMs(night, nowMs)
  const items = sessions
    .filter((s) => startMs(s) < end && endMs(s, nowMs) > start)
    .map((s) => itemOf(s, start, end, nowMs))
    .sort((a, b) => a.from - b.from)
  return {
    mode: 'noche',
    start,
    end,
    startKnown: true,
    endKnown: !running,
    items,
    asleep: asleepMinutes(sessions.filter((s) => s.data.kind === 'noche' && startMs(s) < end && endMs(s, nowMs) > start).map((s) => s.data), start, end, now),
    expected: [],
    usualWake: running && wake ? { lo: wake.lo, hi: wake.hi } : null,
    usualBed: null,
    night,
    evening: null,
  }
}

export interface NextSleep {
  kind: 'siesta' | 'noche'
  /** Minutos desde ahora, redondeados a 5: «en lo–hi min». `lo` es 0 si ya está dentro del rango. */
  lo: number
  hi: number
}

const round5 = (m: number) => Math.round(m / 5) * 5

/**
 * La cuenta atrás (D30): cuánto falta para la hora a la que ha empezado su siguiente siesta estos
 * días (o la noche). Es un rango de lo que ha pasado; si ya se ha pasado, no se dice nada.
 */
export function nextSleep(arc: Arc, now = new Date()): NextSleep | null {
  const nowMs = now.getTime()
  const next = arc.expected.find((e) => e.startHi >= nowMs)
  const target = next ? { kind: 'siesta' as const, lo: next.startLo, hi: next.startHi } : arc.usualBed && arc.usualBed.hi >= nowMs ? { kind: 'noche' as const, ...arc.usualBed } : null
  if (!target) return null
  const kind = target.kind === 'siesta' && classifySleep(new Date(target.lo)) === 'noche' ? 'noche' : target.kind
  const lo = round5(Math.max(0, (target.lo - nowMs) / MIN))
  const hi = round5((target.hi - nowMs) / MIN)
  if (hi <= 0) return null
  return { kind, lo: Math.min(lo, hi), hi }
}
