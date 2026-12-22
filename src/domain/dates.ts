import type { IsoDate, IsoTime } from './types'

/** Utilidades de fechas locales. Las fechas viajan como texto `YYYY-MM-DD`, sin zona horaria. */

const pad = (n: number) => String(n).padStart(2, '0')

export function toIsoDate(d: Date): IsoDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function toIsoTime(d: Date): IsoTime {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function today(now = new Date()): IsoDate {
  return toIsoDate(now)
}

/** Fecha local (mediodía, para no tropezar con cambios de hora). */
export function parseDate(s: IsoDate): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate()
}

export function addDays(s: IsoDate, n: number): IsoDate {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return toIsoDate(d)
}

/** Suma meses respetando fin de mes: 31 ene + 1 mes = 28/29 feb. */
export function addMonths(s: IsoDate, n: number): IsoDate {
  const [y, m, d] = s.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  const ny = Math.floor(total / 12)
  const nm = total - ny * 12
  return `${ny}-${pad(nm + 1)}-${pad(Math.min(d, daysInMonth(ny, nm)))}`
}

export function diffDays(from: IsoDate, to: IsoDate): number {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86_400_000)
}

/** Meses cumplidos completos entre dos fechas (como se cuentan los cumplemeses). */
export function fullMonths(from: IsoDate, to: IsoDate): number {
  if (to < from) return -fullMonths(to, from)
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  let months = (ty - fy) * 12 + (tm - fm)
  if (addMonths(from, months) > to) months--
  return months
}

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

export function monthName(month0: number): string {
  return MONTHS[month0]
}

/** «3 de marzo de 2026» */
export function formatLongDate(s: IsoDate): string {
  const d = parseDate(s)
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`
}

/** «3 mar 2026» */
export function formatShortDate(s: IsoDate): string {
  const d = parseDate(s)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`
}

/** Fecha de una fuente, que puede ser solo el año o el mes: «2018», «abr 2026», «9 nov 2018». */
export function formatSourceDate(s: string): string {
  const [y, m, d] = s.split('-')
  if (!m) return y
  if (!d) return `${MONTHS_SHORT[Number(m) - 1]} ${y}`
  return formatShortDate(s as IsoDate)
}

/** «3 mar» (sin año si es el año en curso) */
export function formatCompactDate(s: IsoDate, now = new Date()): string {
  const d = parseDate(s)
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

/** «marzo de 2026» */
export function formatMonthYear(s: IsoDate): string {
  const d = parseDate(s)
  return `${MONTHS[d.getMonth()]} de ${d.getFullYear()}`
}

export function weekday(s: IsoDate): string {
  return WEEKDAYS[parseDate(s).getDay()]
}

/**
 * La fecha de un campo de formulario (014): «Hoy, 29 nov», «Ayer, 28 nov», «Mañana, 30 nov» o el día de la semana
 * corto, «Vie, 27 nov» (con el año si no es el de ahora). Cabe en media fila a 360 dp.
 */
export function formatFieldDate(s: IsoDate, now = new Date()): string {
  // Lo que no es AAAA-MM-DD se enseña tal cual: un campo no tumba la pantalla (revisión del 014).
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const diff = diffDays(toIsoDate(now), s)
  const day = diff === 0 ? 'Hoy' : diff === -1 ? 'Ayer' : diff === 1 ? 'Mañana' : weekday(s).slice(0, 3)
  return `${day[0].toUpperCase()}${day.slice(1)}, ${formatCompactDate(s, now)}`
}

/** «1 h 20 min», «45 min» */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r} min`
  if (r === 0) return `${h} h`
  return `${h} h ${r} min`
}

/** Combina fecha y hora locales en un Date. */
export function combine(date: IsoDate, time: IsoTime | null | undefined): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = (time ?? '12:00').split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm)
}

/**
 * Una hora de reloj de ese día, en ms: `wallMs(d, 18)` son las 18:00 también el día del cambio de hora, que no dura 24 h.
 * Pasadas las 24, del día siguiente (30 son sus 06:00).
 */
export function wallMs(date: IsoDate, hours: number, minutes = 0): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, hours, minutes).getTime()
}

/** La hora con su artículo: «las 20:40», y «la 01:10» o «la 1:10», que es una. */
export const theHour = (clock: string) => `${/^0?1:/.test(clock) ? 'la' : 'las'} ${clock}`
