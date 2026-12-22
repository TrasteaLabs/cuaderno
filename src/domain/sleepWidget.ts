import { addDays, diffDays, today, toIsoTime, theHour } from './dates'
import { asleepIntervals, asleepMinutes, classifySleep, openWake, sleepConflict, sleepToday, wakeCount } from './sleep'
import { dayArc } from './sleepArc'
import { sleepDayDetail } from './sleepDay'
import type { Entry, IsoDate, SleepData } from './types'
import { readSleeps, recordId, runningKind } from './sleepKinds'
import { continuesSleep, currentSleepDay, finishLeftOpen, type SleepFinish } from './sleepEdit'

/**
 * El sueño a la vista (D51): el widget de la pantalla de inicio y la notificación fija.
 *
 * La app le pasa a Android una foto del estado (`WidgetSnapshot`) y Android la dibuja sin la app:
 * el reloj lo cuenta el propio sistema. Lo que se toca en el widget o en la notificación se guarda
 * en una cola de Android con su hora (`WidgetTap`), y la app lo pasa al cuaderno al abrirse con
 * `planTap`, por el mismo camino que los botones de la app. Nada escribe en el cuaderno sin la app.
 */

/** Cuándo se ve la notificación fija. El widget se ve siempre que esté puesto. */
export type WidgetNotify = 'always' | 'asleep' | 'never'
export const DEFAULT_WIDGET_NOTIFY: WidgetNotify = 'always'
export const META_SLEEP_WIDGET = 'sleep_widget'

/**
 * Lo que se puede tocar:
 * - `sleep`: se ha dormido;
 * - `wake`: se ha despertado de una siesta (la termina);
 * - `nightWake`: se ha despertado de noche (abre un despertar dentro de la noche);
 * - `backToSleep`: se ha vuelto a dormir (cierra el despertar);
 * - `endNight`: fin de la noche (si estaba despierta, la noche terminó al despertarse).
 */
type WidgetAction = 'sleep' | 'wake' | 'nightWake' | 'backToSleep' | 'endNight'

export interface WidgetTap {
  id: string
  action: WidgetAction
  /** Cuándo se tocó (ms). */
  at: number
  /** El niño de la foto que se veía al tocar (017; Android lo copia de `WidgetSnapshot.child`). Sin él, el primero. */
  child?: string
}

export interface WidgetSnapshot {
  v: 1
  born: boolean
  notify: WidgetNotify
  /** El sueño en marcha, si lo hay. */
  /** `awakeMs`: lo que ha estado sin dormir dentro de este sueño; el reloj de «Durmiendo» no lo cuenta (D115). */
  sleep: { start: number; kind: SleepData['kind']; wakes: number; awakeMs: number; openWake: number | null } | null
  /** Despierta desde (el último sueño que terminó), si se sabe. */
  awakeSince: number | null
  /** Lo que viene (D111): una siesta o la noche, con el rango de la hora de dormirse, en ms. Vacío si no se sabe. */
  expected: { kind: SleepData['kind']; lo: number; hi: number }[]
  /** El resumen del día para el widget ancho (D52): siestas ya terminadas y la noche que acabó esta mañana. */
  day?: { naps: number; napMinutes: number; lastNight: { minutes: number; wakes: number } | null }
  at: number
  /** De quién es (017): su id, para que los toques vayan a él; con hermanos, su nombre de pila, que se ve delante. */
  child?: string
  name?: string
}

/** Los sueños que hacen falta para la foto: los de sus últimas dos semanas largas (como el modo noche). */
export const snapshotFrom = (now = new Date()) => addDays(today(now), -16)

export function widgetSnapshot(all: Entry<'sleep'>[], child: Entry<'child'>, notify: WidgetNotify, now = new Date()): WidgetSnapshot {
  const sessions = readSleeps(all, now)
  const born = child.data.born !== false
  const base: WidgetSnapshot = { v: 1, born, notify, sleep: null, awakeSince: null, expected: [], at: now.getTime() }
  if (!born) return base
  const day = today(now)
  const t = sleepToday(sessions, day, now)
  // Lo que viene (D111): lo mismo que en Hoy y lo sombreado. Con un sueño en marcha no va nada, porque depende
  // de cuándo se despierte; tras un toque en el widget, el modo sin pantalla repinta la foto con la hora nueva.
  const arc = dayArc(sessions, day, diffDays(child.data.birthDate, day), now)
  const upcoming: WidgetSnapshot['expected'] = arc.proposal ? [{ kind: arc.proposal.kind, lo: arc.proposal.lo, hi: arc.proposal.hi }] : []
  // El día del resumen es el de ahora: con la noche en marcha de madrugada, el de ayer (D52).
  const summaryDay = currentSleepDay(sessions, now)
  // Las mismas cuentas que en Sueño (D115): la noche, con todos sus trozos y los despertares entre ellos.
  const detail = (d: IsoDate) => sleepDayDetail(sessions, d, diffDays(child.data.birthDate, day), now)
  const naps = detail(summaryDay).naps.filter((s) => s.data.end)
  const before = detail(addDays(summaryDay, -1))
  const dayInfo: WidgetSnapshot['day'] = {
    naps: naps.length,
    napMinutes: Math.round(asleepMinutes(naps.map((x) => x.data), -Infinity, Infinity, now)),
    lastNight: before.nights.length && before.nights.every((s) => s.data.end) ? { minutes: before.totals.nightMinutes ?? 0, wakes: before.totals.nightWakes } : null,
  }
  if (t.running) {
    const d = t.running.data
    const open = openWake(d)
    const start = new Date(d.start).getTime()
    const until = open ? new Date(open.start).getTime() : now.getTime()
    const awakeMs = Math.max(0, until - start - asleepIntervals(d, now, true).reduce((n, [a, b]) => n + b - a, 0))
    return { ...base, day: dayInfo, sleep: { start, kind: d.kind, wakes: wakeCount(d) ?? 0, awakeMs, openWake: open ? until : null }, expected: [] }
  }
  return { ...base, day: dayInfo, awakeSince: t.awakeSince ? t.awakeSince.getTime() : null, expected: upcoming }
}

export type TapPlan =
  /** Con `finish`, antes se cierra el que se dejó abierto al despertarse (D115). */
  | { kind: 'create'; data: SleepData; finish: SleepFinish | null }
  | { kind: 'update'; entry: Entry<'sleep'>; data: SleepData }
  /** Ya estaba hecho (un toque repetido o pasado ya al cuaderno): no se dice nada. */
  | { kind: 'done' }
  /** No encaja con lo apuntado (por ejemplo, lo que apuntó el otro móvil): se avisa. */
  | { kind: 'skip'; reason: string }

/**
 * Qué cambio hace en el cuaderno un toque del widget, con la hora a la que se tocó. Es tolerante:
 * si lo apuntado ya no encaja (otro móvil apuntó antes), no inventa nada y lo dice. `sessions`, como están guardados.
 */
export function planTap(sessions: Entry<'sleep'>[], tap: WidgetTap, now = new Date()): TapPlan {
  const at = new Date(tap.at)
  const iso = at.toISOString()
  // El que se veía en marcha al tocar; si no, el que siga abierto en el cuaderno.
  const piece = readSleeps(sessions, at).find((s) => !s.data.end)
  const running = sessions.find((s) => !s.data.end && (!piece || recordId(piece.id) === s.id)) ?? null
  const startedAt = (s: Entry<'sleep'>) => new Date(s.data.start).getTime()

  const falls = tap.action === 'sleep' || tap.action === 'backToSleep'
  if (falls && sessions.some((s) => startedAt(s) === tap.at)) return { kind: 'done' }
  // Se duerme otra vez tras un despertar que sigue abierto: si es la misma noche (o la misma siesta), se cierra el
  // despertar; si no, lo de antes terminó al despertarse y empieza otro sueño (D115).
  const back = falls ? finishLeftOpen(sessions, at) : null
  const sameSleep = !!back && !!continuesSleep(sessions, at)

  if (tap.action === 'sleep' ? !sameSleep : back && !sameSleep) {
    const data: SleepData = { start: iso, end: null, kind: classifySleep(at), wakes: [] }
    const conflict = sleepConflict(data, back ? sessions.map((s) => (s === back.entry ? { ...s, data: back.data } : s)) : sessions, null, now)
    return conflict ? { kind: 'skip', reason: conflict } : { kind: 'create', data, finish: back }
  }

  if (!running) return { kind: 'done' }
  if (startedAt(running) >= tap.at) return { kind: 'skip', reason: `El sueño en marcha empezó a ${theHour(hm(startedAt(running)))}, después de tocar el widget` }
  const open = openWake(running.data)
  const wakes = running.data.wakes ?? []
  // Un toque ya pasado, que se convirtió en un despertar.
  if (wakes.some((w) => new Date(w.start).getTime() === tap.at)) return { kind: 'done' }
  // De un registro partido (D115), el trozo en marcha puede ser la siesta de después de la noche.
  const kind = piece?.data.kind ?? runningKind(running.data, at)

  // El botón del widget pudo pintarse cuando aún parecía una siesta: si a esa hora ya es la noche, no la termina (D115).
  if (tap.action === 'nightWake' || (tap.action === 'wake' && !open && kind === 'noche')) {
    if (open) return { kind: 'done' }
    return { kind: 'update', entry: running, data: { ...running.data, wakes: [...wakes, { start: iso, end: null }] } }
  }
  if (falls) {
    if (!open) return { kind: 'done' }
    if (new Date(open.start).getTime() > tap.at) return { kind: 'done' }
    return { kind: 'update', entry: running, data: { ...running.data, wakes: wakes.map((w) => (w === open ? { ...w, end: iso } : w)) } }
  }
  // `wake` y `endNight` terminan el sueño. Si estaba despierta dentro de él, terminó al despertarse.
  const end = open ? open.start : iso
  return { kind: 'update', entry: running, data: { ...running.data, end, wakes: wakes.filter((w) => w !== open), kind: classifySleep(new Date(running.data.start), new Date(end)) } }
}

const hm = (ms: number) => toIsoTime(new Date(ms))

/** «se ha dormido a las 14:05», para el aviso al pasar la cola al cuaderno. */
export function describeTap(tap: WidgetTap): string {
  const t = hm(tap.at)
  switch (tap.action) {
    case 'sleep':
      return `se ha dormido a ${theHour(t)}`
    case 'wake':
      return `se ha despertado a ${theHour(t)}`
    case 'nightWake':
      return `se ha despertado a ${theHour(t)}, de noche`
    case 'backToSleep':
      return `se ha vuelto a dormir a ${theHour(t)}`
    case 'endNight':
      return `fin de la noche a ${theHour(t)}`
  }
}
