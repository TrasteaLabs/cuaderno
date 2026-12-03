import { addMonths, diffDays, fullMonths } from './dates'
import type { IsoDate } from './types'

export interface Age {
  days: number
  weeks: number
  months: number
  years: number
  /** Días desde el último cumplemés. */
  daysIntoMonth: number
}

export function ageAt(birth: IsoDate, at: IsoDate): Age {
  const days = diffDays(birth, at)
  const months = Math.max(0, fullMonths(birth, at))
  return {
    days,
    weeks: Math.floor(days / 7),
    months,
    years: Math.floor(months / 12),
    daysIntoMonth: days < 0 ? 0 : diffDays(addMonths(birth, months), at),
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * Edad como la diríais en voz alta:
 * - antes de nacer: «Nace en 12 días»
 * - primeras 8 semanas: «3 semanas y 2 días»
 * - hasta los 2 años: «5 meses y 12 días»
 * - después: «2 años y 3 meses»
 */
export function formatAge(birth: IsoDate, at: IsoDate): string {
  const a = ageAt(birth, at)
  if (a.days < 0) return `Nace en ${plural(-a.days, 'día', 'días')}`
  if (a.days === 0) return 'Primeros días'
  if (a.days < 7) return plural(a.days, 'día', 'días')
  if (a.months < 2 && a.days < 56) {
    const rest = a.days % 7
    return rest ? `${plural(a.weeks, 'semana', 'semanas')} y ${plural(rest, 'día', 'días')}` : plural(a.weeks, 'semana', 'semanas')
  }
  if (a.months < 24) {
    return a.daysIntoMonth
      ? `${plural(a.months, 'mes', 'meses')} y ${plural(a.daysIntoMonth, 'día', 'días')}`
      : plural(a.months, 'mes', 'meses')
  }
  const restMonths = a.months % 12
  return restMonths ? `${plural(a.years, 'año', 'años')} y ${plural(restMonths, 'mes', 'meses')}` : plural(a.years, 'año', 'años')
}

/** Edad corta para etiquetas: «3 sem», «5 m», «2 a 3 m». */
export function formatAgeShort(birth: IsoDate, at: IsoDate): string {
  const a = ageAt(birth, at)
  if (a.days < 0) return '—'
  if (a.days < 14) return `${a.days} d`
  if (a.months < 2 && a.days < 56) return `${a.weeks} sem`
  if (a.months < 24) return `${a.months} m`
  const r = a.months % 12
  return r ? `${a.years} a ${r} m` : `${a.years} a`
}

/** Fecha en la que cumple `n` meses. */
export function monthBirthday(birth: IsoDate, n: number): IsoDate {
  return addMonths(birth, n)
}

/** Edad en meses con decimales (para curvas: mes = 30,4375 días, como la OMS). */
export function ageInMonthsExact(birth: IsoDate, at: IsoDate): number {
  return diffDays(birth, at) / 30.4375
}

/** Antes de nacer: cuenta atrás hasta la fecha prevista de parto. */
export function formatExpected(due: IsoDate, at: IsoDate): string {
  const days = ageAt(due, at).days * -1
  if (days > 70) return `Nace en unas ${Math.round(days / 7)} semanas`
  if (days > 1) return `Nace en ${days} días`
  if (days === 1) return 'Fecha prevista: mañana'
  if (days === 0) return 'Hoy es la fecha prevista'
  return `La fecha prevista fue hace ${-days} ${days === -1 ? 'día' : 'días'}`
}

/** Edad o cuenta atrás según haya nacido o no. */
export function formatAgeOrExpected(child: { born?: boolean; birthDate: IsoDate }, at: IsoDate): string {
  return child.born === false ? formatExpected(child.birthDate, at) : formatAge(child.birthDate, at)
}

/**
 * Cuánto lleva del mes en curso, de 0 (el día que cumple el mes) a casi 1 (la víspera del siguiente), para el
 * anillo de su foto (encargo 001). Los meses miden lo que miden (28 a 31 días; del 31 de enero, al 28 o 29 de
 * febrero). Antes de nacer, 0.
 */
export function monthProgress(birth: IsoDate, at: IsoDate): number {
  if (at <= birth) return 0
  const months = Math.max(0, fullMonths(birth, at))
  const start = monthBirthday(birth, months)
  const next = monthBirthday(birth, months + 1)
  const span = diffDays(start, next)
  return span > 0 ? diffDays(start, at) / span : 0
}
