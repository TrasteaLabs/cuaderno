import { combine, formatCompactDate, toIsoDate, theHour } from './dates'
import type { Entry, IsoDate, MedicationData } from './types'

/**
 * Medicación (D45): las tomas que tocan según la pauta que apunta la familia. Aquí no se valora
 * nada: solo se calcula a qué horas toca, cuál se ha dado y cuál viene.
 */

export const EVERY_OPTIONS = [24, 12, 8, 6, 4] as const
export const DAYS_OPTIONS = [3, 5, 7, 10] as const

const HOUR = 3600_000

/** Primera toma. Sin hora («si hace falta» sin empezar), al principio del día. */
function medStart(m: Pick<Entry<'medication'>, 'date' | 'time'>): Date {
  return combine(m.date!, m.time ?? '00:00')
}

/**
 * Cuándo termina (exclusivo), o null si no tiene fin. Con días, cuentan desde la primera toma
 * («7 días» son 21 tomas cada 8 h); con fecha, el día entero; parar antes manda sobre las dos.
 */
export function medEnd(m: Pick<Entry<'medication'>, 'date' | 'time' | 'data'>): Date | null {
  const ends: number[] = []
  // Las tomas movidas corren también el final: el número de tomas no cambia (D55).
  const moved = shiftMs(m)
  if (m.data.days) {
    const s = medStart(m)
    ends.push(new Date(s.getFullYear(), s.getMonth(), s.getDate() + m.data.days, s.getHours(), s.getMinutes()).getTime() + moved)
  }
  if (m.data.endDate) ends.push(combine(m.data.endDate, '00:00').getTime() + 24 * HOUR + moved)
  if (m.data.stoppedAt) ends.push(new Date(m.data.stoppedAt).getTime())
  return ends.length ? new Date(Math.min(...ends)) : null
}

/** En curso o por empezar. */
export function isActive(m: Entry<'medication'>, now: Date): boolean {
  const end = medEnd(m)
  return !end || end.getTime() > now.getTime()
}

/** Último día con tomas (para «hasta el 22 oct»), o null si no tiene fin. */
export function lastDay(m: Entry<'medication'>): IsoDate | null {
  const end = medEnd(m)
  return end ? toIsoDate(new Date(end.getTime() - 1)) : null
}

/** Lo que se ha corrido el horario en total, en milisegundos. */
function shiftMs(m: Pick<Entry<'medication'>, 'data'>): number {
  return (m.data.shifts ?? []).reduce((a, s) => a + s.minutes * 60_000, 0)
}

/**
 * Horas previstas entre `from` (incluida) y `to` (excluida). Se cuenta en hora de reloj desde la
 * primera toma (la vitamina de las 10 sigue a las 10 tras el cambio de hora). Una toma movida corre
 * esa y todas las siguientes (D55).
 */
export function slotsBetween(m: Entry<'medication'>, from: Date, to: Date): Date[] {
  const every = m.data.everyHours
  if (!every || !m.date) return []
  const start = medStart(m)
  const end = medEnd(m)
  const limit = Math.min(to.getTime(), end ? end.getTime() : Infinity)
  const shifts = (m.data.shifts ?? []).map((s) => ({ from: new Date(s.from).getTime(), ms: s.minutes * 60_000 })).sort((a, b) => a.from - b.from)
  const out: Date[] = []
  // Sin tomas movidas se empieza un poco antes del índice estimado (el cambio de hora mueve una hora
  // como mucho); con ellas, desde la primera, para ir sumando lo que se corre cada una.
  let k = shifts.length ? 0 : Math.max(0, Math.floor((from.getTime() - start.getTime()) / (every * HOUR)) - 1)
  let acc = 0
  let j = 0
  for (; ; k++) {
    const base = new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours() + k * every, start.getMinutes()).getTime()
    while (j < shifts.length && shifts[j].from <= base + acc) acc += shifts[j++].ms
    const t = base + acc
    if (t >= limit) break
    if (t >= from.getTime()) out.push(new Date(t))
    if (out.length > 2000 || k > 50_000) break
  }
  return out
}

/** Diferencia a partir de la cual «Dada» pregunta si se acaba de dar o se dio a su hora (D55). */
export const LATE_MS = 15 * 60_000

/**
 * La toma prevista a la que corresponde dar una ahora (D55):
 * - la que toca a menos de 15 min, si la hay;
 * - si no, la última que pasó sin darse (desde la última toma, como mucho un intervalo atrás): se olvidó
 *   y se da tarde, así no se pierde ninguna;
 * - si no, la siguiente dentro del margen (se da antes).
 */
export function doseTarget(m: Entry<'medication'>, doses: GivenDose[], at: Date): Date | null {
  const every = m.data.everyHours
  if (!every) return null
  const t = at.getTime()
  const open = (from: number, to: number) => slotsBetween(m, new Date(from), new Date(to)).filter((s) => !covered(s, doses))
  const now = open(t - LATE_MS, t + LATE_MS + 1)
  if (now.length) return now.sort((a, b) => Math.abs(a.getTime() - t) - Math.abs(b.getTime() - t))[0]
  const lastAt = doses.length ? new Date(doses[doses.length - 1].at).getTime() : -Infinity
  const missed = open(Math.max(t - every * HOUR + 1, lastAt + 1), t + 1)
  if (missed.length) return missed[missed.length - 1]
  return open(t + 1, t + graceMs(every) + 1)[0] ?? null
}

/**
 * Mover el horario desde la toma `slot` a la hora en que se dio (`at`, al minuto): esa y las siguientes
 * se corren. Devuelve los datos nuevos de la medicina y la hora nueva de esa toma.
 */
export function shiftFrom(m: Entry<'medication'>, slot: Date, at: Date): { data: MedicationData; slot: Date } {
  const minutes = Math.floor(at.getTime() / 60_000) - Math.floor(slot.getTime() / 60_000)
  const data = minutes ? { ...m.data, shifts: [...(m.data.shifts ?? []), { from: slot.toISOString(), minutes }] } : m.data
  return { data, slot: new Date(slot.getTime() + minutes * 60_000) }
}

/** Una toma dada, lo justo para el cálculo. */
export interface GivenDose {
  id: string
  at: string
  slot?: string | null
  by?: string
}

const toGiven = (d: Entry<'dose'>): GivenDose => ({ id: d.id, at: d.data.at, slot: d.data.slot ?? null, by: d.data.by })

export function givenDoses(doses: Entry<'dose'>[]): GivenDose[] {
  return doses.map(toGiven).sort((a, b) => a.at.localeCompare(b.at))
}

/** Margen alrededor de una toma prevista: la mitad del intervalo, y como mucho 3 h. */
export function graceMs(every: number): number {
  return Math.min(every / 2, 3) * HOUR
}

/** ¿Está cubierta esta toma prevista? */
function covered(slot: Date, doses: GivenDose[]): boolean {
  const iso = slot.toISOString()
  return doses.some((d) => d.slot === iso)
}

/**
 * La toma prevista que cubre dar una ahora: la más cercana sin dar dentro del margen. Si no hay
 * ninguna (antes de tiempo, muy tarde o «si hace falta»), null: se apunta igual, fuera de pauta.
 */
export function pickSlot(m: Entry<'medication'>, doses: GivenDose[], at: Date): Date | null {
  const every = m.data.everyHours
  if (!every) return null
  const g = graceMs(every)
  const near = slotsBetween(m, new Date(at.getTime() - g), new Date(at.getTime() + g + 1)).filter((s) => !covered(s, doses))
  near.sort((a, b) => Math.abs(a.getTime() - at.getTime()) - Math.abs(b.getTime() - at.getTime()))
  return near[0] ?? null
}

export interface MedStatus {
  /** Aún no ha empezado: la primera toma. */
  startsAt: Date | null
  /** Una toma que toca ahora (o en menos de media hora) y no está dada. */
  due: Date | null
  /** La siguiente toma prevista sin dar, después de `due`. */
  next: Date | null
  /** La última toma dada. */
  last: GivenDose | null
  /** «Si hace falta» con horas mínimas: no antes de esta hora, según la pauta. */
  notBefore: Date | null
  /** Ha terminado. */
  ended: boolean
}

export function medStatus(m: Entry<'medication'>, doses: GivenDose[], now: Date): MedStatus {
  const start = medStart(m)
  const end = medEnd(m)
  const last = doses.length ? doses[doses.length - 1] : null
  const ended = !!end && end.getTime() <= now.getTime()
  const every = m.data.everyHours
  const base = { last, ended, startsAt: null, due: null, next: null, notBefore: null }
  if (!every) {
    const notBefore = last && m.data.minHours ? new Date(new Date(last.at).getTime() + m.data.minHours * HOUR) : null
    return { ...base, notBefore: notBefore && notBefore.getTime() > now.getTime() ? notBefore : null }
  }
  if (ended) return base
  const soon = 30 * 60_000
  if (start.getTime() > now.getTime() + soon && !doses.length) return { ...base, startsAt: start, next: start }
  const g = graceMs(every)
  const window = slotsBetween(m, new Date(now.getTime() - g), new Date(now.getTime() + soon + 1))
  const due = window.filter((s) => !covered(s, doses))[0] ?? null
  // Una toma que pasó sin marcar no se reclama: se sigue con la próxima.
  const from = due ? new Date(due.getTime() + 1) : now
  const next = slotsBetween(m, from, new Date(from.getTime() + 3 * every * HOUR)).find((s) => !covered(s, doses)) ?? null
  return { ...base, due, next }
}

const hhmm = (d: Date) => d.toTimeString().slice(0, 5)

/** «a las 14:00», «mañana a las 9:00», «el 22 oct a las 9:00». */
export function atText(d: Date, now: Date): string {
  const day = toIsoDate(d)
  const today = toIsoDate(now)
  const tomorrow = toIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))
  if (day === today) return `a ${theHour(hhmm(d))}`
  if (day === tomorrow) return `mañana a ${theHour(hhmm(d))}`
  return `el ${formatCompactDate(day, now)} a ${theHour(hhmm(d))}`
}

/** Cuánto y cada cuánto: «2,5 ml cada 8 h». */
export function doseText(m: Pick<Entry<'medication'>, 'data'>): string {
  const d = m.data
  return [d.dose, d.everyHours === 24 ? 'una vez al día' : d.everyHours ? `cada ${d.everyHours} h` : 'si hace falta'].filter(Boolean).join(' ')
}

/** La pauta en pocas palabras: «2,5 ml cada 8 h · 7 días». */
export function scheduleText(m: Pick<Entry<'medication'>, 'data'>): string {
  const d = m.data
  const span = d.days ? `${d.days} ${d.days === 1 ? 'día' : 'días'}` : d.endDate ? `hasta el ${formatCompactDate(d.endDate)}` : d.everyHours ? 'sin fecha de fin' : ''
  return [doseText(m), span].filter(Boolean).join(' · ')
}

/** La línea de estado para Hoy y el expediente. */
export function statusText(m: Entry<'medication'>, s: MedStatus, now: Date): string {
  const lastText = s.last ? `Dada ${atText(new Date(s.last.at), now)}${s.last.by ? ` (${s.last.by})` : ''}` : ''
  if (!m.data.everyHours) {
    if (!s.last) return 'Ninguna toma apuntada'
    return s.notBefore ? `${lastText} · según la pauta, no antes de ${theHour(hhmm(s.notBefore))}` : lastText
  }
  if (s.ended) return 'Terminada'
  if (s.startsAt) return `Empieza ${atText(s.startsAt, now)}`
  if (s.due) return s.due.getTime() <= now.getTime() ? `Toca ahora, la de ${theHour(hhmm(s.due))}` : `Toca ${atText(s.due, now)}`
  const nextText = s.next ? `la siguiente, ${atText(s.next, now)}` : 'era la última'
  return lastText ? `${lastText} · ${nextText}` : nextText.charAt(0).toUpperCase() + nextText.slice(1)
}

/** Datos de una medicina nueva con lo habitual. */
export function emptyMedication(): MedicationData {
  return { name: '', dose: '', everyHours: 8, days: 5, endDate: null, minHours: null, text: '' }
}
