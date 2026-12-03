import type { Range } from '../../domain/sleepRhythm'

/** Formatos del módulo de sueño. Los rangos se redondean a 5 minutos: más no es información. */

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

export function durRange(r: Pick<Range, 'lo' | 'hi'>): string {
  const lo = round5(r.lo)
  const hi = round5(r.hi)
  return lo === hi ? durShort(lo) : `${durShort(lo)} – ${durShort(hi)}`
}
