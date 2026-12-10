import { addDays, toIsoDate } from './dates'
import { asleepMinutes, RANGE_MIN_AGE_DAYS, typicalRange, type Range } from './sleep'
import { sleepIssues } from './sleepCheck'
import { sleepRhythm } from './sleepRhythm'
import type { Entry, IsoDate, SleepData } from './types'
import { readSleeps } from './sleepKinds'

/**
 * «Sueño de hoy» (S9, D30, D111): el arco del día y el de la noche, como en Napper.
 *
 * - El arco del día va de que se levanta a que se acuesta; el de la noche, al revés.
 * - Lo que propone (D111) sale del rato que lleva despierta, comparado con lo que ella misma ha aguantado despierta
 *   estos días a esa altura del día: un dato suyo, en pasado, siempre un rango (D30: no hay predictores validados).
 *   Lo sombreado en el arco, la cuenta atrás y la hora del widget son esa misma propuesta.
 * - Calla si no lo sabe: antes de las 8 semanas, sin días suficientes, con un rango ancho o ya pasado.
 */

const MIN = 60_000
const H = 60 * MIN

/** Los ratos despierta que se comparan: los que empezaron hasta esto antes o después en el reloj (D111). */
const NEAR_MIN = 90
/** Mínimo para proponer (D21): 5 ratos en 4 días distintos. */
const MIN_WINDOWS = 5
const MIN_WINDOW_DAYS = 4
/** Un rango más ancho que esto (o que este tanto de lo habitual, lo que sea más) no ayuda: calla (D111). */
const WIDE_MIN = 45
const WIDE_SHARE = 0.4
/** Qué vino después (siesta o noche) tiene que repetirse en al menos esta parte de esos ratos. */
const MAJORITY = 0.6
/** Más de 8 h despierta casi siempre es que falta algo por apuntar (como en `awakeIntervals`). */
const MAX_AWAKE_MIN = 8 * 60
const MIN_AWAKE_MIN = 10

interface ArcItem {
  id: string
  kind: 'noche' | 'siesta'
  /** Milisegundos, recortados al arco. */
  from: number
  to: number
  running: boolean
  /** Despertares dentro del sueño. */
  gaps: { from: number; to: number }[]
}

interface Expected {
  /** Dibujo: de la primera a la última hora a la que se dormiría (ms). */
  from: number
  to: number
  /** Lo mismo, para la cuenta atrás. */
  startLo: number
  startHi: number
}

/** Lo que viene (D111): siesta o noche, y entre qué horas se dormiría si aguanta lo que suele. */
interface Proposal {
  kind: SleepData['kind']
  /** Hora más temprana y más tardía (ms). */
  lo: number
  hi: number
  /** Despierta desde (ms). */
  since: number
  /** Lo que suele aguantar despierta a esa altura del día (minutos). */
  awake: Range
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
  /** Hoy, despierta: lo que viene (D111). Es lo sombreado y la cuenta atrás. */
  proposal: Proposal | null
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

function itemOf(s: Entry<'sleep'>, a: number, b: number, now: number): ArcItem {
  const from = Math.max(startMs(s), a)
  const to = Math.min(endMs(s, now), b)
  const gaps = (s.data.wakes ?? [])
    .map((w) => ({ from: Math.max(new Date(w.start).getTime(), from), to: Math.min(w.end ? new Date(w.end).getTime() : now, to) }))
    .filter((g) => g.to > g.from)
  return { id: s.id, kind: s.data.kind, from, to, running: !s.data.end, gaps }
}

const minuteOfDay = (ms: number) => {
  const d = new Date(ms)
  return d.getHours() * 60 + d.getMinutes()
}

interface PastWindow {
  from: number
  minutes: number
  then: SleepData['kind']
  day: IsoDate
}

/**
 * Sus ratos despierta ya terminados: de que se despertó de un sueño a que se durmió en el siguiente, con lo que vino
 * después. Los despertares de la noche (entre dos trozos) no son ratos despierta; los huecos de menos de 10 min o de
 * más de 8 h tampoco (casi siempre falta algo por apuntar), y un día con algo que revisar (D100) no cuenta.
 */
function pastWindows(sessions: Entry<'sleep'>[], now: Date): PastWindow[] {
  const nowMs = now.getTime()
  const done = sessions.filter((s) => s.data.end).sort((a, b) => startMs(a) - startMs(b))
  const issues = sleepIssues(sessions, now)
  const badDays = new Set([...issues.keys()].map((id) => toIsoDate(new Date(sessions.find((s) => s.id === id)!.data.start))))
  const out: PastWindow[] = []
  let prev: Entry<'sleep'> | null = null
  for (const s of done) {
    if (prev && startMs(s) <= nowMs) {
      const from = new Date(prev.data.end!).getTime()
      const minutes = (startMs(s) - from) / MIN
      const day = toIsoDate(new Date(from))
      const night = prev.data.kind === 'noche' && s.data.kind === 'noche'
      if (!night && minutes >= MIN_AWAKE_MIN && minutes <= MAX_AWAKE_MIN && !badDays.has(day) && !badDays.has(toIsoDate(new Date(startMs(s))))) out.push({ from, minutes, then: s.data.kind, day })
    }
    if (!prev || new Date(s.data.end!).getTime() > new Date(prev.data.end!).getTime()) prev = s
  }
  return out
}

/**
 * Lo que viene (D111): despierta desde una hora conocida, se compara con sus ratos despierta de los últimos 7 días (14
 * si no bastan) que empezaron a una hora parecida. Qué viene (siesta o noche) es lo que vino después en la mayoría de
 * ellos; si no hay mayoría, la noche solo si cae en su hora habitual de acostarse. Calla si no lo sabe.
 */
function proposeNext(all: Entry<'sleep'>[], ageDays: number, now: Date, bed: { lo: number; hi: number } | null = null): Proposal | null {
  if (ageDays < RANGE_MIN_AGE_DAYS) return null
  const sessions = readSleeps(all)
  const nowMs = now.getTime()
  if (sessions.some((s) => !s.data.end && startMs(s) <= nowMs)) return null
  const ends = sessions.map((s) => new Date(s.data.end!).getTime()).filter((t) => t <= nowMs)
  if (!ends.length) return null
  const since = Math.max(...ends)
  if ((nowMs - since) / MIN > MAX_AWAKE_MIN) return null
  const windows = pastWindows(sessions, now)
  const at = minuteOfDay(since)
  const today = toIsoDate(now)
  for (const days of [7, 14]) {
    const first = addDays(today, -days)
    const near = windows.filter((w) => w.day >= first && Math.abs(minuteOfDay(w.from) - at) <= NEAR_MIN)
    if (near.length < MIN_WINDOWS || new Set(near.map((w) => w.day)).size < MIN_WINDOW_DAYS) continue
    const nights = near.filter((w) => w.then === 'noche')
    const share = nights.length / near.length
    let kind: SleepData['kind']
    let values = near
    if (share >= MAJORITY) {
      kind = 'noche'
      values = nights
    } else if (1 - share >= MAJORITY) {
      kind = 'siesta'
      values = near.filter((w) => w.then === 'siesta')
    } else {
      // Unos días siesta y otros noche: la noche, solo si cae en su hora habitual de acostarse.
      const mid = since + typicalRange(near.map((w) => w.minutes))!.mid * MIN
      if (!bed || mid < bed.lo) return null
      kind = 'noche'
    }
    const awake = typicalRange(values.map((w) => w.minutes))!
    if (awake.hi - awake.lo > Math.max(WIDE_MIN, WIDE_SHARE * awake.mid)) return null
    const lo = since + awake.lo * MIN
    const hi = since + awake.hi * MIN
    if (hi < nowMs) return null
    return { kind, lo, hi, since, awake }
  }
  return null
}

/** Su hora habitual de dormirse (minutos desde el mediodía) y de despertarse (desde la medianoche). */
function usualNight(sessions: Entry<'sleep'>[], date: IsoDate, ageDays: number, now: Date) {
  const r = sleepRhythm(sessions, date, ageDays, now)
  return r.ok ? { bed: r.rhythm.bedtime, wake: r.rhythm.wake } : { bed: null, wake: null }
}

const at = (anchor: number, r: Range) => ({ lo: anchor + r.lo * MIN, hi: anchor + r.hi * MIN, mid: anchor + r.mid * MIN })

/** La noche que terminó la mañana de `date` (o que sigue en marcha desde la víspera). */
export function morningNight(all: Entry<'sleep'>[], date: IsoDate, now: number) {
  const sessions = readSleeps(all)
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
export function dayArc(all: Entry<'sleep'>[], date: IsoDate, ageDays: number, now = new Date()): Arc {
  const sessions = readSleeps(all)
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

  // Lo que viene (D111), solo hoy y con ella despierta. Si es la noche, su hora es la del final del arco.
  const proposal = isToday && !evening ? proposeNext(sessions, ageDays, now, bed) : null
  if (proposal) end = Math.max(end, proposal.hi + (proposal.kind === 'siesta' ? 30 * MIN : 0))
  const expected: Expected[] = proposal ? [{ from: proposal.lo, to: proposal.hi, startLo: proposal.lo, startHi: proposal.hi }] : []
  const usualBed = proposal?.kind === 'noche' ? { lo: proposal.lo, hi: proposal.hi } : bed && !evening ? { lo: bed.lo, hi: bed.hi } : null

  return {
    mode: 'dia',
    start,
    end,
    startKnown: wokeAt != null,
    endKnown: evening != null,
    items,
    asleep: asleepMinutes(inDay.filter((s) => s.data.kind === 'siesta').map((s) => s.data), start, end, now),
    expected,
    proposal,
    usualWake: null,
    usualBed,
    night: morning,
    evening,
  }
}

/**
 * El arco de la noche: de que se acuesta a que se levanta. La noche de un día es la que empieza
 * al acostarla ese día (D52; antes era la que terminaba esa mañana). En las primeras semanas la
 * noche puede estar en varios trozos: el arco va del primero al último y los dibuja todos.
 */
export function nightArc(all: Entry<'sleep'>[], date: IsoDate, ageDays: number, now = new Date()): Arc {
  const sessions = readSleeps(all)
  const nowMs = now.getTime()
  const from = midnightOf(date) + 18 * H
  const nights = sessions.filter((s) => s.data.kind === 'noche' && startMs(s) >= from && startMs(s) < from + 18 * H && startMs(s) <= nowMs).sort((a, b) => startMs(a) - startMs(b))
  const usual = usualNight(sessions, date, ageDays, now)
  const wake = usual.wake && at(midnightOf(addDays(date, 1)), usual.wake)
  const bed = usual.bed && at(midnightOf(date) + 12 * H, usual.bed)

  if (!nights.length) {
    const start = bed?.mid ?? midnightOf(date) + 21 * H
    return { mode: 'noche', start, end: wake?.mid ?? midnightOf(addDays(date, 1)) + 7 * H, startKnown: false, endKnown: false, items: [], asleep: 0, expected: [], proposal: null, usualWake: null, usualBed: null, night: null, evening: null }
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
    proposal: null,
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
 * La cuenta atrás (D30, D111): cuánto falta para lo que viene, como rango. Si ya se ha pasado, no se dice nada.
 */
export function nextSleep(arc: Arc, now = new Date()): NextSleep | null {
  const p = arc.proposal
  if (!p) return null
  const nowMs = now.getTime()
  const lo = round5(Math.max(0, (p.lo - nowMs) / MIN))
  const hi = round5((p.hi - nowMs) / MIN)
  if (hi <= 0) return null
  return { kind: p.kind, lo: Math.min(lo, hi), hi }
}
