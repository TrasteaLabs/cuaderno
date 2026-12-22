import { addDays, toIsoDate } from './dates'
import { classifySleep, minuteMs, openWake } from './sleep'
import type { Entry, IsoDate, SleepData, SleepWake } from './types'
import { readSleeps } from './sleepKinds'

/**
 * Apuntar el sueño en el sitio (D52): cada toque abre la hoja con la hora puesta en «ahora» para
 * corregirla, porque casi siempre se apunta con retraso. Aquí, lo que no depende de la pantalla.
 */

const MIN = 60_000

/** «Ha tomado»: lo único que se pregunta de un despertar (D52). Los antiguos pueden tener más. */
export const FED = 'toma'
export const wasFed = (w: SleepWake) => !!w.what?.includes(FED)

/** Redondea al minuto (las horas se apuntan en minutos; los segundos solo estorban al comparar). */
export const floorMinute = (d: Date) => new Date(minuteMs(d.getTime()))

/**
 * Una hora de reloj («03:40») colocada en el día que toca: la última vez que fue esa hora hasta
 * `ref`. Así, a las 00:10, «23:55» es de ayer.
 */
export function placeClock(hhmm: string, ref: Date): Date {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date(ref)
  d.setHours(h, m, 0, 0)
  if (d.getTime() > ref.getTime() + MIN) d.setDate(d.getDate() - 1)
  return d
}

const ms = (iso: string) => new Date(iso).getTime()
const hm = (t: number) => {
  const d = new Date(t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Despierta un rato: abre un despertar dentro del sueño en marcha. */
export function openWakeAt(d: SleepData, at: Date): SleepData {
  return { ...d, wakes: [...(d.wakes ?? []), { start: at.toISOString(), end: null }].sort((a, b) => a.start.localeCompare(b.start)) }
}

/** Se ha vuelto a dormir: cierra el despertar abierto, con «ha tomado» o sin él. */
export function closeWakeAt(d: SleepData, at: Date, fed: boolean): SleepData {
  return { ...d, wakes: (d.wakes ?? []).map((w) => (w.end ? w : withFed({ ...w, end: at.toISOString() }, fed))) }
}

export function withFed(w: SleepWake, fed: boolean): SleepWake {
  const rest = (w.what ?? []).filter((x) => x !== FED)
  return { ...w, what: fed ? [...rest, FED] : rest }
}

/**
 * Termina el sueño. Si estaba despierta en ese momento, el despertar abierto se quita: el sueño
 * acabó cuando se despertó (la hoja propone esa hora).
 */
export function finishAt(d: SleepData, at: Date): SleepData {
  const open = openWake(d)
  const end = at.toISOString()
  const wakes = (d.wakes ?? []).filter((w) => w !== open && ms(w.start) < at.getTime()).map((w) => (w.end && ms(w.end) > at.getTime() ? { ...w, end } : w))
  return { ...d, end, wakes, kind: classifySleep(new Date(d.start), at) }
}

/** Cambia a qué hora se durmió (y vuelve a decidir si es noche o siesta, D20). */
export function startAt(d: SleepData, at: Date): SleepData {
  return { ...d, start: at.toISOString(), kind: classifySleep(at, d.end ? new Date(d.end) : null) }
}

/**
 * Lo que no cuadra en los despertares de un sueño: fuera del sueño, al revés, solapados o más de
 * uno abierto. Devuelve el motivo, o null.
 */
export function wakesProblem(d: SleepData, now = new Date()): string | null {
  const start = ms(d.start)
  const end = d.end ? ms(d.end) : now.getTime() + MIN
  const list = [...(d.wakes ?? [])].sort((a, b) => a.start.localeCompare(b.start))
  if (list.filter((w) => !w.end).length > (d.end ? 0 : 1)) return 'Hay un despertar sin hora de volver a dormirse'
  for (let i = 0; i < list.length; i++) {
    const w = list[i]
    const a = ms(w.start)
    const b = w.end ? ms(w.end) : now.getTime()
    if (a < start - MIN) return `El despertar de las ${hm(a)} es de antes de dormirse (${hm(start)})`
    if (a > end) return `El despertar de las ${hm(a)} es de después de despertarse`
    if (w.end && b <= a) return `En el despertar de las ${hm(a)}, la vuelta a dormir va antes que el despertar`
    if (w.end && b > end + MIN) return `El despertar de las ${hm(a)} termina después de despertarse`
    const next = list[i + 1]
    if (next && ms(next.start) < b - MIN) return `Los despertares de las ${hm(a)} y las ${hm(ms(next.start))} se solapan`
  }
  return null
}

/** Si al terminarlo a esa hora se quita lo que durmió después de un despertar: en un registro partido (D115), otro sueño. */
export const dropsLater = (d: SleepData, at: Date) => (d.wakes ?? []).some((w) => !!w.end && ms(w.end) > at.getTime())

/** Un registro y cómo queda ya cerrado. */
export interface SleepFinish {
  entry: Entry<'sleep'>
  data: SleepData
}

/**
 * El sueño que se dejó abierto al despertarse, ya cerrado en esa hora, para guardarlo antes de empezar otro que empieza
 * en `at` (D115). Null si no hay ninguno, o si se durmió antes de ese despertar. `sessions`, como están guardados.
 */
export function finishLeftOpen(sessions: Entry<'sleep'>[], at: Date): SleepFinish | null {
  const entry = sessions.find((s) => !s.data.end)
  const open = entry && openWake(entry.data)
  return open && ms(open.start) < at.getTime() ? { entry, data: finishAt(entry.data, new Date(open.start)) } : null
}

/** Si dormirse en `at`, con un despertar abierto, es seguir el mismo sueño: la misma noche o la misma siesta (D115). */
export function continuesSleep(sessions: Entry<'sleep'>[], at: Date): Entry<'sleep'> | null {
  const left = finishLeftOpen(sessions, at)
  return left && readSleeps(sessions, at).some((s) => !s.data.end) ? left.entry : null
}

const startMs = (s: Entry<'sleep'>) => ms(s.data.start)

/**
 * A qué día pertenece lo que pasa ahora (D52): un día va de que se despierta por la mañana a que
 * se despierta a la mañana siguiente, y la noche es la del día en que la acostaron. Con la noche
 * en marcha a las 03:00 del lunes, el día es el domingo; ya levantada, el lunes.
 */
export function currentSleepDay(all: Entry<'sleep'>[], now = new Date()): IsoDate {
  const sessions = readSleeps(all, now)
  const day = toIsoDate(now)
  const running = sessions.find((s) => !s.data.end)
  if (running && running.data.kind === 'noche') return nightEve(new Date(running.data.start))
  // De madrugada, sin una noche que ya haya terminado hoy: aún es la noche de ayer.
  if (now.getHours() < 5) {
    const midnight = new Date(now)
    midnight.setHours(0, 0, 0, 0)
    const endedToday = sessions.some((s) => s.data.kind === 'noche' && s.data.end && ms(s.data.end) >= midnight.getTime() && startMs(s) < midnight.getTime() + 6 * 3600_000)
    if (!endedToday) return addDays(day, -1)
  }
  return day
}

/** El día al que pertenece una noche que empezó a esa hora (una que empieza a las 00:30 es de la víspera). */
export function nightEve(start: Date): IsoDate {
  const d = toIsoDate(start)
  return start.getHours() < 12 ? addDays(d, -1) : d
}
