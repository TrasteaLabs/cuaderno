import { addDays, diffDays, today } from './dates'
import { asleepMinutes, classifySleep, openWake, sleepConflict, sleepToday, wakeCount } from './sleep'
import { currentSleepDay } from './sleepEdit'
import { dayArc, nightArc } from './sleepArc'
import type { Entry, SleepData } from './types'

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
export type WidgetAction = 'sleep' | 'wake' | 'nightWake' | 'backToSleep' | 'endNight'
export const WIDGET_ACTIONS: WidgetAction[] = ['sleep', 'wake', 'nightWake', 'backToSleep', 'endNight']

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
  sleep: { start: number; kind: SleepData['kind']; wakes: number; openWake: number | null } | null
  /** Despierta desde (el último sueño que terminó), si se sabe. */
  awakeSince: number | null
  /** Las siestas y la noche que suelen venir hoy (D30): rangos de la hora de empezar, en ms. */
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

export function widgetSnapshot(sessions: Entry<'sleep'>[], child: Entry<'child'>, notify: WidgetNotify, now = new Date()): WidgetSnapshot {
  const born = child.data.born !== false
  const base: WidgetSnapshot = { v: 1, born, notify, sleep: null, awakeSince: null, expected: [], at: now.getTime() }
  if (!born) return base
  const day = today(now)
  const t = sleepToday(sessions, day, now)
  const nowMs = now.getTime()
  // Lo que suele venir va también con un sueño en marcha: si se despierta desde el widget, Android
  // ya sabe cuál es la siguiente sin esperar a la app. El arco ya quita la siesta que está haciendo.
  const arc = dayArc(sessions, day, diffDays(child.data.birthDate, day), now)
  const expected: WidgetSnapshot['expected'] = arc.expected.map((e) => ({ kind: classifySleep(new Date(e.startLo)), lo: e.startLo, hi: e.startHi }))
  if (arc.usualBed) expected.push({ kind: 'noche', lo: arc.usualBed.lo, hi: arc.usualBed.hi })
  const upcoming = expected.filter((e) => e.hi >= nowMs).sort((a, b) => a.lo - b.lo)
  // El día del resumen es el de ahora: con la noche en marcha de madrugada, el de ayer (D52).
  const summaryDay = currentSleepDay(sessions, now)
  const summaryArc = dayArc(sessions, summaryDay, diffDays(child.data.birthDate, day), now)
  const naps = summaryArc.items.filter((i) => i.kind === 'siesta' && !i.running)
  const morning = summaryArc.night?.data.end ? summaryArc.night : null
  // Lo dormido anoche (D100): todos sus trozos, sin los despertares.
  function lastNightAsleep(m: Entry<'sleep'>) {
    const arc = nightArc(sessions, addDays(summaryDay, -1), diffDays(child.data.birthDate, day), now)
    return arc.night?.id === m.id ? arc.asleep : asleepMinutes([m.data], -Infinity, Infinity, now)
  }
  const dayInfo: WidgetSnapshot['day'] = {
    naps: naps.length,
    napMinutes: Math.round(asleepMinutes(sessions.filter((x) => naps.some((i) => i.id === x.id)).map((x) => x.data), summaryArc.start, summaryArc.end, now)),
    lastNight: morning ? { minutes: Math.round(lastNightAsleep(morning)), wakes: wakeCount(morning.data) ?? 0 } : null,
  }
  if (t.running) {
    const d = t.running.data
    const open = openWake(d)
    return { ...base, day: dayInfo, sleep: { start: new Date(d.start).getTime(), kind: d.kind, wakes: wakeCount(d) ?? 0, openWake: open ? new Date(open.start).getTime() : null }, expected: d.kind === 'noche' ? [] : upcoming }
  }
  return { ...base, day: dayInfo, awakeSince: t.awakeSince ? t.awakeSince.getTime() : null, expected: upcoming }
}

export type TapPlan =
  | { kind: 'create'; data: SleepData }
  | { kind: 'update'; entry: Entry<'sleep'>; data: SleepData }
  /** Ya estaba hecho (un toque repetido o pasado ya al cuaderno): no se dice nada. */
  | { kind: 'done' }
  /** No encaja con lo apuntado (por ejemplo, lo que apuntó el otro móvil): se avisa. */
  | { kind: 'skip'; reason: string }

/**
 * Qué cambio hace en el cuaderno un toque del widget, con la hora a la que se tocó. Es tolerante:
 * si lo apuntado ya no encaja (otro móvil apuntó antes), no inventa nada y lo dice.
 */
export function planTap(sessions: Entry<'sleep'>[], tap: WidgetTap, now = new Date()): TapPlan {
  const at = new Date(tap.at)
  const iso = at.toISOString()
  const running = sessions.find((s) => !s.data.end) ?? null
  const startedAt = (s: Entry<'sleep'>) => new Date(s.data.start).getTime()

  if (tap.action === 'sleep') {
    if (running && startedAt(running) === tap.at) return { kind: 'done' }
    if (sessions.some((s) => startedAt(s) === tap.at)) return { kind: 'done' }
    const data: SleepData = { start: iso, end: null, kind: classifySleep(at), wakes: [] }
    const conflict = sleepConflict(data, sessions, null, now)
    return conflict ? { kind: 'skip', reason: conflict } : { kind: 'create', data }
  }

  if (!running) return { kind: 'done' }
  if (startedAt(running) >= tap.at) return { kind: 'skip', reason: `El sueño en marcha empezó a las ${hm(startedAt(running))}, después de tocar el widget` }
  const open = openWake(running.data)
  const wakes = running.data.wakes ?? []

  if (tap.action === 'nightWake') {
    if (open) return { kind: 'done' }
    return { kind: 'update', entry: running, data: { ...running.data, wakes: [...wakes, { start: iso, end: null }] } }
  }
  if (tap.action === 'backToSleep') {
    if (!open) return { kind: 'done' }
    if (new Date(open.start).getTime() > tap.at) return { kind: 'done' }
    return { kind: 'update', entry: running, data: { ...running.data, wakes: wakes.map((w) => (w === open ? { ...w, end: iso } : w)) } }
  }
  // `wake` y `endNight` terminan el sueño. Si estaba despierta dentro de él, terminó al despertarse.
  const end = open ? open.start : iso
  return { kind: 'update', entry: running, data: { ...running.data, end, wakes: wakes.filter((w) => w !== open), kind: classifySleep(new Date(running.data.start), new Date(end)) } }
}

const hm = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** «se ha dormido a las 14:05», para el aviso al pasar la cola al cuaderno. */
export function describeTap(tap: WidgetTap): string {
  const t = hm(tap.at)
  switch (tap.action) {
    case 'sleep':
      return `se ha dormido a las ${t}`
    case 'wake':
      return `se ha despertado a las ${t}`
    case 'nightWake':
      return `se ha despertado a las ${t}, de noche`
    case 'backToSleep':
      return `se ha vuelto a dormir a las ${t}`
    case 'endNight':
      return `fin de la noche a las ${t}`
  }
}
