import { addDays, wallMs } from './dates'
import { sleepIssues } from './sleepCheck'
import { asleepMinutes, RANGE_MIN_AGE_DAYS, typicalRange, type Range } from './sleep'
import type { Entry, IsoDate } from './types'
import { readSleeps } from './sleepKinds'

/**
 * «Su ritmo» (S4–S6, D19 y D21): describe lo que ha pasado en sus días, nunca lo que «toca». De aquí salen su hora
 * habitual de levantarse y de acostarse (los extremos del arco) y su total al día (las guías).
 *
 * Un día de su ritmo va de las 18:00 de la víspera a las 18:00 del día: la noche que empezó la
 * tarde anterior, el despertar y las siestas de ese día. Así la noche no queda partida a medianoche.
 */

const H = 3600_000

/** Mínimo de noches o de días completos para dar un rango (decisión de diseño, no evidencia). */
const RHYTHM_MIN = 5
/** Un rato despierta de más de 8 h en el día casi siempre es que faltó apuntar una siesta. */
const MAX_DAY_GAP_H = 8
/** Desde los 3 años muchos ya no duermen siesta: un día sin siestas puede estar completo. */
const NO_NAP_CHECK_MONTHS = 36

interface RhythmDay {
  /** Dormido dentro de la ventana (minutos). */
  totalMinutes: number
  /** La noche: empezó desde las 16:00 de la víspera (D115) y ya terminó. */
  night: null | {
    /** Se durmió, en minutos desde el mediodía de la víspera (las 0:30 son 750). */
    bedtime: number
    /** Se despertó, en minutos desde la medianoche del día. */
    wake: number
    minutes: number
  }
  /** Noche y siestas apuntadas: sirve para el total del día. */
  complete: boolean
}

/** Los minutos del reloj de esa hora, desde la medianoche. */
const minuteOfDay = (ms: number) => {
  const d = new Date(ms)
  return d.getHours() * 60 + d.getMinutes()
}

const startMs = (s: Entry<'sleep'>) => new Date(s.data.start).getTime()
const endMs = (s: Entry<'sleep'>, now: number) => (s.data.end ? new Date(s.data.end).getTime() : now)

/** Un día de su ritmo. */
export function rhythmDay(all: Entry<'sleep'>[], date: IsoDate, ageMonths: number, now = new Date()): RhythmDay {
  const sessions = readSleeps(all, now)
  const nowMs = now.getTime()
  const from = wallMs(date, -6)
  const to = wallMs(date, 18)
  const inside = sessions.filter((s) => startMs(s) < to && endMs(s, nowMs) > from).sort((a, b) => startMs(a) - startMs(b))

  // Lo dormido de verdad (D100): sin los despertares y sin contar dos veces lo que se pisa.
  const total = asleepMinutes(inside.map((x) => x.data), from, Math.min(to, nowMs), now)

  // La noche: los sueños de noche que empezaron entre las 16:00 (D115) y el mediodía (D111: el último trozo puede empezar
  // pasadas las 06:00, y se despierta al terminar ese).
  const nights = inside.filter((s) => s.data.kind === 'noche' && startMs(s) >= wallMs(date, -8) && startMs(s) < wallMs(date, 12))
  let night: RhythmDay['night'] = null
  const lastEnd = Math.max(...nights.map((s) => endMs(s, nowMs)))
  // Si lo último acaba antes de la medianoche, falta el resto de la noche.
  if (nights.length && nights.every((s) => s.data.end) && lastEnd >= wallMs(date, 0)) {
    const first = nights[0]
    night = {
      bedtime: (minuteOfDay(startMs(first)) + 720) % 1440,
      wake: minuteOfDay(lastEnd),
      minutes: asleepMinutes(nights.map((x) => x.data), -Infinity, Infinity, now),
    }
  }

  // Un día con algo que revisar (D100: se pisa o dura de más) no entra en su ritmo, como un día a medias.
  if (sleepIssues(inside, now).size) night = null
  const napList = inside.filter((s) => s.data.kind === 'siesta' && startMs(s) >= from)
  let complete = to <= nowMs && night != null && inside.every((s) => s.data.end)
  if (complete && ageMonths < NO_NAP_CHECK_MONTHS) {
    // ¿Hay algún rato despierta imposible de largo entre el despertar y las 18:00?
    let cursor = wallMs(date, 0, night!.wake)
    for (const s of napList.filter((x) => startMs(x) >= cursor)) {
      if (startMs(s) - cursor > MAX_DAY_GAP_H * H) complete = false
      cursor = Math.max(cursor, endMs(s, nowMs))
    }
    if (to - cursor > MAX_DAY_GAP_H * H) complete = false
  }

  return { totalMinutes: Math.round(total), night, complete }
}

/** Los días de su ritmo que terminan en `last`, del más antiguo al más reciente. */
function rhythmDays(sessions: Entry<'sleep'>[], last: IsoDate, count: number, ageMonths: number, now = new Date()): RhythmDay[] {
  return Array.from({ length: count }, (_, i) => rhythmDay(sessions, addDays(last, i - count + 1), ageMonths, now))
}

interface Rhythm {
  /** Días mirados (7 o 14). */
  period: number
  nights: number
  fullDays: number
  bedtime: Range | null
  wake: Range | null
  total: Range | null
}

export type RhythmResult = { ok: true; rhythm: Rhythm } | { ok: false; reason: 'edad' } | { ok: false; reason: 'datos'; nights: number; fullDays: number }

const ifEnough = <T>(n: number, v: T) => (n >= RHYTHM_MIN ? v : null)

/**
 * Su ritmo de los últimos 7 días; si no hay bastante, de los últimos 14. Cada cifra solo sale
 * con 5 noches o 5 días completos detrás (D19: solo con datos suficientes).
 */
export function sleepRhythm(all: Entry<'sleep'>[], today: IsoDate, ageDays: number, now = new Date()): RhythmResult {
  const sessions = readSleeps(all, now)
  if (ageDays < RANGE_MIN_AGE_DAYS) return { ok: false, reason: 'edad' }
  const ageMonths = ageDays / 30.44
  const compute = (period: number): Rhythm => {
    const days = rhythmDays(sessions, today, period, ageMonths, now)
    const nights = days.filter((d) => d.night).map((d) => d.night!)
    const full = days.filter((d) => d.complete)
    return {
      period,
      nights: nights.length,
      fullDays: full.length,
      bedtime: ifEnough(nights.length, typicalRange(nights.map((n) => n.bedtime))),
      wake: ifEnough(nights.length, typicalRange(nights.map((n) => n.wake))),
      total: ifEnough(full.length, typicalRange(full.map((d) => d.totalMinutes))),
    }
  }
  let r = compute(7)
  if (r.nights < RHYTHM_MIN || r.fullDays < RHYTHM_MIN) {
    const wider = compute(14)
    if (wider.nights > r.nights || wider.fullDays > r.fullDays) r = wider
  }
  if (r.nights < RHYTHM_MIN && r.fullDays < RHYTHM_MIN) return { ok: false, reason: 'datos', nights: r.nights, fullDays: r.fullDays }
  return { ok: true, rhythm: r }
}
