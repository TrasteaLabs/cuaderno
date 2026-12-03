import { addDays, toIsoDate, toIsoTime } from './dates'
import type { Entry, IsoDate, SleepData } from './types'
import type { Store } from '../store/records'

/**
 * Noche o siesta, sin preguntar (D20). Regla sencilla y explicable:
 * - empieza entre las 19:00 y las 04:59 → noche;
 * - salvo que, ya terminado, empiece antes de las 21:00 y dure menos de una hora: es una siesta
 *   de última hora de la tarde (habitual en los primeros meses);
 * - el resto → siesta.
 * Se calcula al guardar y se recalcula al editar las horas.
 */
export function classifySleep(start: Date, end?: Date | null): SleepData['kind'] {
  const h = start.getHours() + start.getMinutes() / 60
  const nightStart = h >= 19 || h < 5
  if (!nightStart) return 'siesta'
  if (end && h >= 19 && h < 21 && end.getTime() - start.getTime() < 60 * 60000) return 'siesta'
  return 'noche'
}

export function sleepMinutes(d: SleepData, now = new Date()): number {
  const end = d.end ? new Date(d.end) : now
  return Math.max(0, (end.getTime() - new Date(d.start).getTime()) / 60000)
}

/** Los últimos sueños apuntados, del más reciente al más antiguo: entre ellos está el que siga en marcha. */
export function lastSleeps(store: Pick<Store, 'list'>, childId: string): Promise<Entry<'sleep'>[]> {
  return store.list<'sleep'>({ types: ['sleep'], childId, limit: 5 })
}

/** El sueño en marcha (sin `end`), si lo hay: el cronómetro de Hoy, el widget y la hoja «+». */
export async function runningSleep(store: Pick<Store, 'list'>, childId: string): Promise<Entry<'sleep'> | null> {
  return (await lastSleeps(store, childId)).find((s) => !s.data.end) ?? null
}

/** Fecha y hora con que se coloca un sueño en la línea temporal (cuando empezó). */
export function sleepPlacement(start: Date): { date: IsoDate; time: string } {
  return { date: toIsoDate(start), time: toIsoTime(start) }
}

/**
 * Minutos dormidos que caen dentro de un día local (de 00:00 a 24:00).
 * Una noche que empieza a las 21:00 reparte sus minutos entre los dos días.
 */
export function minutesWithinDay(d: SleepData, day: IsoDate, now = new Date()): number {
  const [y, m, dd] = day.split('-').map(Number)
  const dayStart = new Date(y, m - 1, dd).getTime()
  const dayEnd = new Date(y, m - 1, dd + 1).getTime()
  const s = new Date(d.start).getTime()
  const e = d.end ? new Date(d.end).getTime() : now.getTime()
  return Math.max(0, (Math.min(e, dayEnd) - Math.max(s, dayStart)) / 60000)
}

export interface DaySleep {
  date: IsoDate
  totalMinutes: number
  napMinutes: number
  naps: number
  nightMinutes: number
  sessions: Entry<'sleep'>[]
}

/** Media de los días registrados (no cuenta días sin registros como cero). */
export function averageOf(days: DaySleep[], pick: (d: DaySleep) => number): number | null {
  if (days.length === 0) return null
  return days.reduce((acc, d) => acc + pick(d), 0) / days.length
}

export { addDays }

/**
 * Tiempo despierta entre un sueño y el siguiente (datos de ella, no una referencia).
 * Solo cuenta huecos entre 10 min y 6 h, para no mezclar días sin registrar.
 */
export function awakeGaps(sessions: Entry<'sleep'>[]): number[] {
  const done = sessions.filter((s) => s.data.end).sort((a, b) => (a.data.start < b.data.start ? -1 : 1))
  const gaps: number[] = []
  for (let i = 1; i < done.length; i++) {
    const gap = (new Date(done[i].data.start).getTime() - new Date(done[i - 1].data.end!).getTime()) / 60000
    if (gap >= 10 && gap <= 360) gaps.push(gap)
  }
  return gaps
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export interface SleepSegment {
  id: string
  /** Minutos desde las 00:00 del día (0–1440), ya recortados al día. */
  from: number
  to: number
  kind: SleepData['kind']
  running: boolean
}

export interface SleepToday {
  /** Lo dormido dentro de hoy (de 00:00 a ahora), para la franja horaria. */
  segments: SleepSegment[]
  totalMinutes: number
  /** Siestas que empezaron hoy. */
  naps: number
  /** La última noche que terminó hoy (o que sigue en curso). */
  lastNight: Entry<'sleep'> | null
  /** Sueño en marcha (cronómetro), si lo hay. */
  running: Entry<'sleep'> | null
  /** Cuándo se despertó por última vez (si ahora está despierta y se sabe). */
  awakeSince: Date | null
}

/** Resumen del sueño del día para la pantalla Hoy. */
export function sleepToday(sessions: Entry<'sleep'>[], day: IsoDate, now = new Date()): SleepToday {
  const [y, m, d] = day.split('-').map(Number)
  const dayStart = new Date(y, m - 1, d).getTime()
  const dayEnd = new Date(y, m - 1, d + 1).getTime()
  const nowMs = Math.min(now.getTime(), dayEnd)
  const segments: SleepSegment[] = []
  let naps = 0
  let lastNight: Entry<'sleep'> | null = null
  let running: Entry<'sleep'> | null = null
  let lastEnd: number | null = null
  for (const s of sessions) {
    const start = new Date(s.data.start).getTime()
    const end = s.data.end ? new Date(s.data.end).getTime() : now.getTime()
    if (!s.data.end) running = s
    else if (lastEnd == null || end > lastEnd) lastEnd = end
    if (s.data.kind === 'siesta' && start >= dayStart && start < dayEnd) naps++
    // «Anoche»: la noche que empezó antes de las 06:00 de hoy (no la de esta noche).
    if (s.data.kind === 'noche' && start < dayStart + 6 * 3600_000 && end >= dayStart) {
      if (!lastNight || start > new Date(lastNight.data.start).getTime()) lastNight = s
    }
    const from = Math.max(start, dayStart)
    const to = Math.min(end, nowMs)
    if (to <= from) continue
    segments.push({ id: s.id, from: (from - dayStart) / 60000, to: (to - dayStart) / 60000, kind: s.data.kind, running: !s.data.end })
  }
  segments.sort((a, b) => a.from - b.from)
  // La cuenta de «dormida» (D100): sin los despertares y sin contar dos veces lo que se pisa.
  const total = asleepMinutes(sessions.map((s) => s.data), dayStart, nowMs, now)
  return { segments, totalMinutes: Math.round(total), naps, lastNight, running, awakeSince: running || lastEnd == null ? null : new Date(lastEnd) }
}

/**
 * Despertares de un sueño. `wakings` es el número total escrito a mano y `wakes` los que tienen
 * hora (pantalla de la noche o añadidos al editar). Pueden convivir: «3 despertares, 1 con hora».
 */
export function wakeCount(d: SleepData): number | null {
  const timed = d.wakes?.length ?? 0
  if (d.wakings != null) return Math.max(timed, d.wakings)
  return timed > 0 ? timed : null
}

/** ¿Se sabe la hora y la duración de todos sus despertares? (para el tramo más largo). */
export function allWakesTimed(d: SleepData): boolean {
  const timed = d.wakes?.length ?? 0
  if (timed === 0) return d.wakings === 0
  return d.wakings == null || timed >= d.wakings
}

/** El despertar en curso dentro de un sueño (despierta en mitad de la noche), si lo hay. */
export const openWake = (d: SleepData) => d.wakes?.find((w) => !w.end) ?? null

/**
 * Los tramos dormidos de un sueño, en milisegundos (D100): de dormirse a despertarse, sin sus despertares. Un despertar
 * sin hora de fin solo se quita si el sueño sigue en marcha (está despierta ahora); en uno ya terminado no se sabe
 * cuánto duró y no se quita.
 */
export function asleepIntervals(d: Pick<SleepData, 'start' | 'end' | 'wakes'>, now = new Date()): [number, number][] {
  const a = new Date(d.start).getTime()
  const b = d.end ? new Date(d.end).getTime() : now.getTime()
  if (!(b > a)) return []
  const wakes = (d.wakes ?? [])
    .map((w): [number, number] | null => (w.end ? [new Date(w.start).getTime(), new Date(w.end).getTime()] : d.end ? null : [new Date(w.start).getTime(), b]))
    .filter((w): w is [number, number] => !!w && w[1] > w[0])
    .sort((x, y) => x[0] - y[0])
  const out: [number, number][] = []
  let cursor = a
  for (const [ws, we] of wakes) {
    const s = Math.min(Math.max(ws, a), b)
    if (s > cursor) out.push([cursor, s])
    cursor = Math.max(cursor, Math.min(we, b))
  }
  if (b > cursor) out.push([cursor, b])
  return out
}

/**
 * La cuenta de «dormida» (D100), la misma en todas las pantallas que enseñan horas de sueño: los minutos dormidos de
 * verdad de unos sueños entre `from` y `to` (milisegundos), sin sus despertares y sin contar dos veces el mismo minuto
 * aunque dos registros se pisen. Nunca pasa de lo que dura la ventana.
 */
export function asleepMinutes(sessions: Pick<SleepData, 'start' | 'end' | 'wakes'>[], from = -Infinity, to = Infinity, now = new Date()): number {
  const parts = sessions
    .flatMap((d) => asleepIntervals(d, now))
    .map(([a, b]): [number, number] => [Math.max(a, from), Math.min(b, to)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0])
  let total = 0
  let curA = -Infinity
  let curB = -Infinity
  for (const [a, b] of parts) {
    if (a > curB) {
      if (curB > curA) total += curB - curA
      curA = a
      curB = b
    } else curB = Math.max(curB, b)
  }
  if (curB > curA) total += curB - curA
  return total / 60000
}

/** Minutos dormidos de un sueño, descontando los despertares apuntados (`asleepMinutes` de uno solo). */
export function sleptMinutes(d: SleepData, now = new Date()): number {
  return asleepMinutes([d], -Infinity, Infinity, now)
}

/** Momento del día en que empezó a estar despierta (para comparar con lo parecido). */
export type AwakeSlot = 'levantarse' | 'mediodia' | 'tarde' | 'antes-noche'
export const AWAKE_SLOT_LABEL: Record<AwakeSlot, string> = { levantarse: 'Al levantarse', mediodia: 'A mediodía', tarde: 'Por la tarde', 'antes-noche': 'Antes de la noche' }

export function awakeSlot(d: Date): AwakeSlot {
  const h = d.getHours()
  return h >= 5 && h < 9 ? 'levantarse' : h >= 9 && h < 13 ? 'mediodia' : h >= 13 && h < 17 ? 'tarde' : 'antes-noche'
}

export interface AwakeInterval {
  from: Date
  minutes: number
  slot: AwakeSlot
}

/**
 * Ratos despierta entre un sueño y el siguiente, a partir de lo apuntado. Huecos de más de 8 h
 * se descartan (casi siempre es que faltó apuntar algo); los despertares dentro de la noche no
 * cuentan como «despierta entre sueños».
 */
export function awakeIntervals(sessions: Entry<'sleep'>[]): AwakeInterval[] {
  const done = sessions.filter((s) => s.data.end).sort((a, b) => a.data.start.localeCompare(b.data.start))
  const out: AwakeInterval[] = []
  for (let i = 1; i < done.length; i++) {
    const from = new Date(done[i - 1].data.end!)
    const minutes = (new Date(done[i].data.start).getTime() - from.getTime()) / 60000
    if (minutes < 10 || minutes > 8 * 60) continue
    out.push({ from, minutes, slot: awakeSlot(from) })
  }
  return out
}

/** Datos mínimos (D19; decisión de diseño, no evidencia): desde las 8 semanas, 5 ratos o más en 4 días o más. */
export const RANGE_MIN_AGE_DAYS = 56
const RANGE_MIN_INTERVALS = 5
const RANGE_MIN_DAYS = 4

/**
 * Su rango despierta a esta hora del día en los últimos 7 días: lo que ha pasado, no un horario.
 */
export function awakeRangeNow(sessions: Entry<'sleep'>[], awakeSince: Date, ageDays: number, now = new Date()): { lo: number; hi: number; n: number; days: number } | null {
  if (ageDays < RANGE_MIN_AGE_DAYS) return null
  const since = now.getTime() - 7 * 86_400_000
  const slot = awakeSlot(awakeSince)
  const list = awakeIntervals(sessions).filter((i) => i.from.getTime() >= since && i.from.getTime() < awakeSince.getTime() && i.slot === slot)
  const days = new Set(list.map((i) => i.from.toDateString())).size
  if (list.length < RANGE_MIN_INTERVALS || days < RANGE_MIN_DAYS) return null
  const r = typicalRange(list.map((i) => i.minutes))!
  return { lo: r.lo, hi: r.hi, n: r.n, days }
}

export interface Range {
  lo: number
  hi: number
  /** Lo más habitual (mediana). */
  mid: number
  n: number
}

/**
 * Lo habitual de una serie, sin dejar que un día raro lo deforme:
 * - con 10 valores o más, del percentil 25 al 75;
 * - con 7 a 9, sin el más alto ni el más bajo;
 * - con menos, del mínimo al máximo.
 */
export function typicalRange(values: number[]): Range | null {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b)
  const n = v.length
  const mid = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2
  if (n >= 10) {
    const q = (p: number) => v[Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))]
    return { lo: q(0.25), hi: q(0.75), mid, n }
  }
  if (n >= 7) return { lo: v[1], hi: v[n - 2], mid, n }
  return { lo: v[0], hi: v[n - 1], mid, n }
}


const hm = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * Lo que no puede ser al guardar un sueño (S9): horas que aún no han llegado, dos cronómetros en
 * marcha o dos sueños a la vez. Devuelve el motivo, o null si cuadra. Un minuto de margen.
 */
export function sleepConflict(s: Pick<SleepData, 'start' | 'end'>, others: Entry<'sleep'>[], selfId: string | null, now = new Date()): string | null {
  const start = new Date(s.start).getTime()
  const end = s.end ? new Date(s.end).getTime() : null
  const nowMs = now.getTime() + 60_000
  if (start > nowMs) return `Todavía no son las ${hm(start)}: revisa a qué hora se durmió`
  if (end != null && end > nowMs) return `Todavía no son las ${hm(end)}: revisa a qué hora se despertó`
  const rest = others.filter((o) => o.id !== selfId)
  const running = rest.find((o) => !o.data.end)
  if (end == null && running) return `Ya hay un sueño en marcha desde las ${hm(new Date(running.data.start).getTime())}: termínalo o cambia su hora`
  const to = end ?? now.getTime()
  for (const o of rest) {
    const a = new Date(o.data.start).getTime()
    const b = o.data.end ? new Date(o.data.end).getTime() : now.getTime()
    if (start < b - 60_000 && to > a + 60_000) {
      const what = o.data.kind === 'noche' ? 'la noche' : 'la siesta'
      return `Se solapa con ${what} de ${hm(a)} a ${o.data.end ? hm(b) : 'ahora'}: revisa las horas`
    }
  }
  return null
}
