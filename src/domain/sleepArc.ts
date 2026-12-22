import { addDays, toIsoDate, wallMs } from './dates'
import { asleepMinutes, RANGE_MIN_AGE_DAYS, type Range } from './sleep'
import { sleepIssues } from './sleepCheck'
import { sleepRhythm } from './sleepRhythm'
import type { Entry, IsoDate, SleepData } from './types'
import { readSleeps } from './sleepKinds'

/**
 * El arco del sueño (S9, D30, D111): el arco del día y el de la noche, como en Napper.
 *
 * - El arco del día va de que se levanta a que se acuesta; el de la noche, al revés.
 * - Lo que propone (D111, D115) sale de cuándo se despertó y de lo que él mismo ha aguantado sin dormir estas dos
 *   semanas a esa altura del día: un dato suyo, en pasado, siempre un rango de horas (D30: no hay predictores validados).
 *   Se decide al despertarse y no se mueve hasta que se duerme. Lo sombreado en el arco, las horas de Hoy y las del
 *   widget son esa misma propuesta.
 * - Calla si no lo sabe: antes de las 8 semanas, sin días suficientes, con un rango muy ancho o ya pasado.
 */

const MIN = 60_000
const H = 60 * MIN

/** Los días que se miran hacia atrás. */
const LOOK_BACK_DAYS = 14
/**
 * Cuánto cuenta cada rato sin dormir (D115): más cuanto más se parece la hora a la que empezó y cuanto más reciente es.
 * Sin escalones: con un corte a los 90 min, un rato entraba o salía de la cuenta y la hora saltaba de un día a otro.
 */
const NEAR_MIN = 90
const HALF_LIFE_DAYS = 7
const MIN_WEIGHT = 0.02
/** Mínimo para proponer (D21): 5 ratos en 4 días distintos. */
const MIN_WINDOWS = 5
const MIN_WINDOW_DAYS = 4
/** …que entre todos pesen al menos como un rato de hoy a la misma hora: con todos lejos en el reloj no se sabe. */
const MIN_TOTAL_WEIGHT = 1
/** El rango deja fuera lo más raro por abajo y por arriba. */
const LOW_SHARE = 0.15
const HIGH_SHARE = 0.85
/** Nunca más estrecho que esto: una hora clavada diría más de lo que se sabe. */
const NARROW_MIN = 20
/** Más ancho que esto (y que lo que suele aguantar) no ayuda: calla. */
const WIDE_MIN = 120
/** Con hora fija de siesta, la hora de reloj se repite más que el rato sin dormir: se usa si es así de más estrecha. */
const CLOCK_SHARE = 0.8
const CLOCK_MIN = 15
/** Más de 8 h despierta casi siempre es que falta algo por apuntar. */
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

/** Lo que viene (D111): siesta o noche, y entre qué horas se dormiría si aguanta lo que suele. */
interface Proposal {
  kind: SleepData['kind']
  /** Hora más temprana y más tardía (ms). */
  lo: number
  hi: number
  /** Despierta desde (ms). */
  since: number
}

export interface Arc {
  /** El día (hasta acostarse), la noche o un día ya terminado, entero (D115). */
  mode: 'dia' | 'noche' | 'entero'
  start: number
  end: number
  /** Se sabe a qué hora empezó o terminó (si no, es su hora habitual o una por defecto). */
  startKnown: boolean
  endKnown: boolean
  items: ArcItem[]
  /** Lo dormido de verdad en el arco (D100): de día, las siestas; de noche, todos los trozos de la noche. */
  asleep: number
  /** Hoy, despierta: lo que viene (D111). Es lo sombreado, y las horas de Hoy y del widget. */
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

const startMs = (s: Entry<'sleep'>) => new Date(s.data.start).getTime()
const endMs = (s: Entry<'sleep'>, now: number) => (s.data.end ? new Date(s.data.end).getTime() : now)

export function itemOf(s: Entry<'sleep'>, a: number, b: number, now: number): ArcItem {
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
  /** Lo que vino después: una siesta, la noche o, entre dos trozos de la noche, seguir en ella. */
  then: SleepData['kind'] | 'sigue'
  day: IsoDate
}

/**
 * Sus ratos despierta ya terminados: de que se despertó de un sueño a que se durmió en el siguiente, con lo que vino
 * después. Los despertares de la noche (entre dos trozos) van aparte (`sigue`); los huecos de menos de 10 min o de más
 * de 8 h no cuentan (casi siempre falta algo por apuntar), ni un día con algo que revisar (D100).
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
      if (minutes >= MIN_AWAKE_MIN && minutes <= MAX_AWAKE_MIN && !badDays.has(day) && !badDays.has(toIsoDate(new Date(startMs(s))))) out.push({ from, minutes, then: night ? 'sigue' : s.data.kind, day })
    }
    if (!prev || new Date(s.data.end!).getTime() > new Date(prev.data.end!).getTime()) prev = s
  }
  return out
}

/** El valor que deja por debajo la parte `p` del peso. */
function weighted(list: { x: number; w: number }[], p: number): number {
  const sorted = [...list].sort((a, b) => a.x - b.x)
  const total = sorted.reduce((m, e) => m + e.w, 0)
  let sum = 0
  for (const e of sorted) {
    sum += e.w
    if (sum >= p * total) return e.x
  }
  return sorted[sorted.length - 1].x
}

const STEP = 5 * MIN

/**
 * Lo que viene (D111, D115): despierta desde una hora conocida, se compara con sus ratos sin dormir de las dos últimas
 * semanas, contando más los que empezaron a una hora parecida y los más recientes. Qué viene (siesta o noche) es lo que
 * vino después en la mayoría. Las horas van a los 5 minutos, hacia fuera. Calla si no lo sabe, y de madrugada: si a esa
 * hora lo suyo es volver a dormirse, sigue siendo la noche, y ni la siesta ni la noche son «lo que viene».
 */
function proposeNext(all: Entry<'sleep'>[], ageDays: number, now: Date): Proposal | null {
  if (ageDays < RANGE_MIN_AGE_DAYS) return null
  const sessions = readSleeps(all, now)
  const nowMs = now.getTime()
  if (sessions.some((s) => !s.data.end && startMs(s) <= nowMs)) return null
  const ends = sessions.map((s) => new Date(s.data.end!).getTime()).filter((t) => t <= nowMs)
  if (!ends.length) return null
  const since = Math.max(...ends)
  if ((nowMs - since) / MIN > MAX_AWAKE_MIN) return null
  const at = minuteOfDay(since)
  const first = since - LOOK_BACK_DAYS * 24 * H
  const around = pastWindows(sessions, now)
    .filter((w) => w.from >= first && w.from < since)
    .map((w) => {
      const clock = (minuteOfDay(w.from) - at) / NEAR_MIN
      return { ...w, w: Math.exp(-0.5 * clock * clock) * 0.5 ** ((since - w.from) / (24 * H) / HALF_LIFE_DAYS) }
    })
    .filter((w) => w.w > MIN_WEIGHT)
  const weight = (list: typeof around) => list.reduce((m, w) => m + w.w, 0)
  const near = around.filter((w) => w.then !== 'sigue')
  if (near.length < MIN_WINDOWS || new Set(near.map((w) => w.day)).size < MIN_WINDOW_DAYS || weight(near) < MIN_TOTAL_WEIGHT) return null
  if (weight(near) <= weight(around) / 2) return null
  const kind: SleepData['kind'] = weight(near.filter((w) => w.then === 'noche')) * 2 >= weight(near) ? 'noche' : 'siesta'
  const same = near.filter((w) => w.then === kind)
  const spread = (value: (w: (typeof near)[number]) => number) => {
    const list = same.map((w) => ({ x: value(w), w: w.w }))
    return [weighted(list, LOW_SHARE), weighted(list, HIGH_SHARE)]
  }
  let [lo, hi] = spread((w) => w.minutes)
  const [clockLo, clockHi] = spread((w) => minuteOfDay(w.from) + w.minutes - at)
  if (clockHi - clockLo < (hi - lo) * CLOCK_SHARE && clockHi > CLOCK_MIN) [lo, hi] = [clockLo, clockHi]
  const mid = (lo + hi) / 2
  if (hi - lo < NARROW_MIN) [lo, hi] = [mid - NARROW_MIN / 2, mid + NARROW_MIN / 2]
  if (hi - lo > Math.max(WIDE_MIN, mid)) return null
  const from = Math.floor((since + Math.max(0, lo) * MIN) / STEP) * STEP
  const to = Math.ceil((since + hi * MIN) / STEP) * STEP
  return to < nowMs ? null : { kind, lo: from, hi: to, since }
}

/** Su hora habitual de dormirse (minutos desde el mediodía) y de despertarse (desde la medianoche). */
function usualNight(sessions: Entry<'sleep'>[], date: IsoDate, ageDays: number, now: Date) {
  const r = sleepRhythm(sessions, date, ageDays, now)
  return r.ok ? { bed: r.rhythm.bedtime, wake: r.rhythm.wake } : { bed: null, wake: null }
}

/** Un rango en minutos desde las `hours` de ese día, en ms y con la hora del reloj. */
const at = (date: IsoDate, hours: number, r: Range) => ({ lo: wallMs(date, hours, r.lo), hi: wallMs(date, hours, r.hi), mid: wallMs(date, hours, r.mid) })

/** La noche que terminó la mañana de `date` (o que sigue en marcha desde la víspera). */
export function morningNight(all: Entry<'sleep'>[], date: IsoDate, now: number) {
  const sessions = readSleeps(all, new Date(now))
  let last =
    sessions
      .filter((s) => s.data.kind === 'noche' && startMs(s) < wallMs(date, 6) && endMs(s, now) >= wallMs(date, 0))
      .sort((a, b) => startMs(b) - startMs(a))[0] ?? null
  // La noche en trozos (013, D100): entre los ya leídos como noche (D111), el que empieza a menos de 2 h del anterior,
  // antes del mediodía, sigue siendo la misma noche (21–23:30, 00:15–05:00 y 05:30–08:00: se levanta a las 08:00).
  while (last) {
    const prev: Entry<'sleep'> = last
    const end = endMs(prev, now)
    const next = sessions
      .filter((s) => s.data.kind === 'noche' && startMs(s) > startMs(prev) && startMs(s) <= end + 2 * H && startMs(s) < wallMs(date, 12))
      .sort((a, b) => startMs(a) - startMs(b))[0]
    if (!next) break
    last = next
  }
  return last
}

/** La noche que empieza la tarde de `date`. */
function eveningNight(sessions: Entry<'sleep'>[], date: IsoDate, after: number) {
  return (
    sessions
      .filter((s) => s.data.kind === 'noche' && startMs(s) >= Math.max(after, wallMs(date, 12)) && startMs(s) < wallMs(date, 30))
      .sort((a, b) => startMs(a) - startMs(b))[0] ?? null
  )
}

/** El arco del día: de que se levanta a que se acuesta. */
export function dayArc(all: Entry<'sleep'>[], date: IsoDate, ageDays: number, now = new Date()): Arc {
  const sessions = readSleeps(all, now)
  const nowMs = now.getTime()
  const isToday = toIsoDate(now) === date
  const morning = morningNight(sessions, date, nowMs)
  const wokeAt = morning?.data.end ? new Date(morning.data.end).getTime() : null
  // Sus horas habituales, solo si falta alguna de las dos: con el día entero no hacen falta.
  let evening = wokeAt == null ? null : eveningNight(sessions, date, wokeAt)
  const usual = evening ? { bed: null, wake: null } : usualNight(sessions, date, ageDays, now)
  const bed = usual.bed && at(date, 12, usual.bed)
  let start = wokeAt ?? (usual.wake ? at(date, 0, usual.wake).mid : wallMs(date, 6))
  evening ??= eveningNight(sessions, date, start)
  let end = evening ? startMs(evening) : (bed?.mid ?? wallMs(date, 21))

  // Lo de antes de levantarse es de la noche (en las primeras semanas, varios trozos).
  const floor = wokeAt ?? wallMs(date, 4)
  const inDay = sessions.filter((s) => s !== morning && s !== evening && startMs(s) >= floor && startMs(s) < wallMs(date, 24))
  for (const s of inDay) {
    start = Math.min(start, startMs(s))
    if (!evening) end = Math.max(end, endMs(s, nowMs))
  }
  if (isToday && !evening) end = Math.max(end, nowMs + 30 * MIN)
  start = Math.min(start, end - 2 * H)

  const items = inDay.map((s) => itemOf(s, start, end, nowMs)).filter((i) => i.to > i.from).sort((a, b) => a.from - b.from)

  // Lo que viene (D111), solo hoy y con ella despierta. Si es la noche, su hora es la del final del arco.
  const proposal = isToday && !evening ? proposeNext(sessions, ageDays, now) : null
  if (proposal) end = Math.max(end, proposal.hi + (proposal.kind === 'siesta' ? 30 * MIN : 0))
  const usualBed = proposal?.kind === 'noche' ? { lo: proposal.lo, hi: proposal.hi } : bed && !evening ? { lo: bed.lo, hi: bed.hi } : null

  return {
    mode: 'dia',
    start,
    end,
    startKnown: wokeAt != null,
    endKnown: evening != null,
    items,
    asleep: asleepMinutes(inDay.filter((s) => s.data.kind === 'siesta').map((s) => s.data), start, end, now),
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
  const sessions = readSleeps(all, now)
  const nowMs = now.getTime()
  // Desde las 16:00: la que empieza a media tarde y pasa la medianoche también es la noche (D115, `sleepKinds`).
  const nights = sessions.filter((s) => s.data.kind === 'noche' && startMs(s) >= wallMs(date, 16) && startMs(s) < wallMs(date, 36) && startMs(s) <= nowMs).sort((a, b) => startMs(a) - startMs(b))
  const usual = usualNight(sessions, date, ageDays, now)
  const wake = usual.wake && at(addDays(date, 1), 0, usual.wake)
  const bed = usual.bed && at(date, 12, usual.bed)

  if (!nights.length) {
    const start = bed?.mid ?? wallMs(date, 21)
    return { mode: 'noche', start, end: wake?.mid ?? wallMs(date, 31), startKnown: false, endKnown: false, items: [], asleep: 0, proposal: null, usualWake: null, usualBed: null, night: null, evening: null }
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
    proposal: null,
    usualWake: running && wake ? { lo: wake.lo, hi: wake.hi } : null,
    usualBed: null,
    night,
    evening: null,
  }
}
