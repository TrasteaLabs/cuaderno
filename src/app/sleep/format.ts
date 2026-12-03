import { parseDate } from '../../domain/dates'
import type { Range } from '../../domain/sleepRhythm'

/** Formatos del módulo de sueño. Los rangos se redondean a 5 minutos: más no es información. */

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export const round5 = (m: number) => Math.round(m / 5) * 5

/** «9 h 45», «45 min», «10 h» (compacto, para rangos y tablas). */
export function durShort(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r} min`
  if (r === 0) return `${h} h`
  return `${h} h ${String(r).padStart(2, '0')}`
}

const clock = (m: number) => {
  const t = ((Math.round(m) % 1440) + 1440) % 1440
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

/** Minutos desde la medianoche → «7:05». */
export const clockFromMidnight = (m: number) => clock(m)
/** Minutos desde el mediodía (horas de dormirse, que pueden pasar de medianoche) → «20:50». */
export const clockFromNoon = (m: number) => clock(m + 720)

export function durRange(r: Pick<Range, 'lo' | 'hi'>): string {
  const lo = round5(r.lo)
  const hi = round5(r.hi)
  return lo === hi ? durShort(lo) : `${durShort(lo)} – ${durShort(hi)}`
}

export function clockRange(r: Pick<Range, 'lo' | 'hi'>, fmt: (m: number) => string): string {
  const lo = round5(r.lo)
  const hi = round5(r.hi)
  return lo === hi ? fmt(lo) : `${fmt(lo)} – ${fmt(hi)}`
}

/** «16 feb» */
export function dayMonth(iso: string): string {
  const d = parseDate(iso)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}
