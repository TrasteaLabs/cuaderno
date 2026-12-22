import { addDays, toIsoDate, wallMs } from './dates'
import { asleepMinutes, minuteMs, wakeCount, type DaySleep } from './sleep'
import { dayArc, itemOf, morningNight, type Arc } from './sleepArc'
import { wasFed } from './sleepEdit'
import { sleepIssues, type SleepIssue } from './sleepCheck'
import type { Entry, IsoDate } from './types'
import { readSleeps } from './sleepKinds'

/**
 * Un día de sueño en detalle (D53), para «Sueño › Día», el Diario y las
 * estadísticas. El día va de que se despierta por la mañana a que se despierta a la mañana siguiente,
 * con la noche que empieza al acostarla (D52). Solo cuenta lo apuntado: no deduce nada.
 *
 * Las horas dormidas salen de una sola cuenta (D100, `asleepMinutes`): sin los despertares, sin contar dos veces lo
 * que se pisa y recortadas al día. Una noche apuntada en varios trozos es una noche: todos los registros de noche
 * entre que se acuesta y que se levanta.
 */

const MIN = 60_000
const H = 60 * MIN

export type DayRow =
  /** Se levantó por la mañana: el final de `entry`, la noche anterior. */
  | { type: 'woke'; at: number; entry: Entry<'sleep'> }
  | { type: 'nap'; entry: Entry<'sleep'>; ordinal: number; from: number; to: number | null; issue?: SleepIssue }
  | { type: 'night'; entry: Entry<'sleep'>; from: number; to: number | null; wakes: number; feeds: number; issue?: SleepIssue }
  /** Rato sin dormir entre dos cosas (o hasta ahora, si `open`); entre dos trozos de la noche (`night`), un despertar. */
  | { type: 'awake'; from: number; to: number; open: boolean; night: boolean }

export interface SleepDayDetail {
  wokeAt: number | null
  bedAt: number | null
  naps: Entry<'sleep'>[]
  /** El primer trozo de la noche de ese día (al acostarla). */
  night: Entry<'sleep'> | null
  /** Todos los trozos de esa noche, en orden (uno solo si se apuntó entera). */
  nights: Entry<'sleep'>[]
  /** De lo más reciente a lo más antiguo. */
  rows: DayRow[]
  /** Lo raro de sus sueños (D100): con alguno, el día no cuenta en las medias hasta que se corrija. */
  issues: Map<string, SleepIssue>
  totals: {
    /** Siestas más la noche de ese día (la que empieza al acostarla), dormida de verdad. */
    sleepMinutes: number
    napMinutes: number
    napCount: number
    nightMinutes: number | null
    /** Despertares de la noche: los apuntados y uno por cada hueco entre trozos. */
    nightWakes: number
    nightFeeds: number
    /** Sin dormir entre que se levantó y que se acostó (o ahora), quitadas las siestas. Null si no se sabe cuándo se levantó. */
    awakeMinutes: number | null
    /** Lo que dura ese día, de que se levantó a que se levantó al día siguiente, si se saben las dos horas. */
    dayMinutes: number | null
  }
}

const ms = (iso: string) => new Date(iso).getTime()
const endOf = (s: Entry<'sleep'>, now: number) => (s.data.end ? ms(s.data.end) : now)

/**
 * Los trozos de la noche de un día: los registros de noche desde el primero (al acostarla) hasta el que termina al
 * levantarse a la mañana siguiente. Si esa mañana aún no ha llegado, los que hayan empezado antes de las 06:00.
 */
function nightPieces(sessions: Entry<'sleep'>[], first: Entry<'sleep'> | null, date: IsoDate, now = new Date()): Entry<'sleep'>[] {
  if (!first) return []
  const bed = ms(first.data.start)
  const last = morningNight(sessions, addDays(date, 1), now.getTime())
  const limit = last && ms(last.data.start) >= bed ? ms(last.data.start) : wallMs(date, 30)
  return sessions.filter((s) => s.data.kind === 'noche' && ms(s.data.start) >= bed && ms(s.data.start) <= limit).sort((a, b) => ms(a.data.start) - ms(b.data.start))
}

export function sleepDayDetail(raw: Entry<'sleep'>[], date: IsoDate, ageDays: number, now = new Date()): SleepDayDetail {
  const sessions = readSleeps(raw, now)
  const nowMs = now.getTime()
  const arc = dayArc(sessions, date, ageDays, now)
  const byId = new Map(sessions.map((s) => [s.id, s]))
  const wokeAt = arc.night?.data.end ? ms(arc.night.data.end) : null
  const night = arc.evening
  const nights = nightPieces(sessions, night, date, now)
  const nightIds = new Set(nights.map((n) => n.id))
  // Las siestas: lo del arco del día que no es un trozo de la noche (D100: un trozo de noche no es una siesta).
  const naps = [...new Set(arc.items.map((i) => i.id))]
    .map((id) => byId.get(id)!)
    .filter((s) => s && !nightIds.has(s.id))
    .sort((a, b) => ms(a.data.start) - ms(b.data.start))
  const bedAt = night ? ms(night.data.start) : null
  const lastPiece = nights[nights.length - 1] ?? null
  // Lo raro, mirado solo entre los sueños de cerca (D100).
  const near = sessions.filter((x) => ms(x.data.start) >= wallMs(date, -36) && ms(x.data.start) < wallMs(date, 54))
  const all = sleepIssues(near, now)
  const issues = new Map([...naps, ...nights].filter((x) => all.has(x.id)).map((x) => [x.id, all.get(x.id)!]))
  const issueOf = (x: Entry<'sleep'>) => (issues.has(x.id) ? { issue: issues.get(x.id)! } : {})

  // De lo más antiguo a lo más reciente, con los ratos despierta entre medias.
  const asc: DayRow[] = []
  let cursor = wokeAt
  if (wokeAt != null) asc.push({ type: 'woke', at: wokeAt, entry: arc.night! })
  naps.forEach((n, i) => {
    const from = ms(n.data.start)
    const to = n.data.end ? ms(n.data.end) : null
    if (cursor != null && from - cursor >= MIN) asc.push({ type: 'awake', from: cursor, to: from, open: false, night: false })
    asc.push({ type: 'nap', entry: n, ordinal: i + 1, from, to, ...issueOf(n) })
    cursor = to
  })
  if (nights.length) {
    for (const piece of nights) {
      const from = ms(piece.data.start)
      if (cursor != null && from - cursor >= MIN) asc.push({ type: 'awake', from: cursor, to: from, open: false, night: piece !== nights[0] })
      const wakes = piece.data.wakes ?? []
      const to = piece.data.end ? ms(piece.data.end) : null
      asc.push({ type: 'night', entry: piece, from, to, wakes: wakeCount(piece.data) ?? 0, feeds: wakes.filter(wasFed).length, ...issueOf(piece) })
      cursor = to
    }
  } else if (cursor != null && nowMs - cursor >= MIN && nowMs < wallMs(date, 30) && !naps.some((n) => !n.data.end)) {
    // Hoy, despierta ahora mismo.
    asc.push({ type: 'awake', from: cursor, to: nowMs, open: true, night: false })
  }

  // La ventana del día: de que se levantó (o las 04:00, el suelo del arco) a que se levantó al día siguiente.
  const dayStart = wokeAt ?? wallMs(date, 4)
  const dayEnd = lastPiece ? endOf(lastPiece, nowMs) : Math.max(dayStart, Math.min(nowMs, wallMs(date, 30)))
  const data = (list: Entry<'sleep'>[]) => list.map((s) => s.data)
  const napMinutes = asleepMinutes(data(naps), dayStart, bedAt ?? dayEnd, now)
  const nightMinutes = nights.length ? asleepMinutes(data(nights), bedAt!, dayEnd, now) : null
  const sleepTotal = asleepMinutes(data([...naps, ...nights]), dayStart, dayEnd, now)
  const windowEnd = bedAt ?? Math.min(nowMs, wallMs(date, 24))
  const napsInWindow = wokeAt == null ? 0 : asleepMinutes(data(naps), wokeAt, windowEnd, now)
  const allWakes = nights.flatMap((n) => n.data.wakes ?? [])
  return {
    wokeAt,
    bedAt,
    naps,
    night,
    nights,
    rows: asc.reverse(),
    issues,
    totals: {
      sleepMinutes: Math.round(sleepTotal),
      napMinutes: Math.round(napMinutes),
      napCount: naps.length,
      nightMinutes: nightMinutes == null ? null : Math.round(nightMinutes),
      nightWakes: nights.reduce((n, x) => n + (wakeCount(x.data) ?? 0), 0) + Math.max(0, nights.length - 1),
      nightFeeds: allWakes.filter(wasFed).length,
      awakeMinutes: wokeAt == null ? null : Math.max(0, Math.round((minuteMs(windowEnd) - minuteMs(wokeAt)) / MIN - napsInWindow)),
      dayMinutes: wokeAt != null && lastPiece?.data.end ? (minuteMs(ms(lastPiece.data.end)) - minuteMs(wokeAt)) / MIN : null,
    },
  }
}

/**
 * El arco de un día que ya ha terminado (D115): entero, de que se levantó a que se levantó al día siguiente, con las
 * siestas y la noche. Los extremos que no se saben, a las 06:00.
 */
export function wholeArc(d: SleepDayDetail, date: IsoDate, now = new Date()): Arc {
  const nowMs = now.getTime()
  const sleeps = [...d.naps, ...d.nights]
  const last = d.nights[d.nights.length - 1]
  const starts = sleeps.map((s) => ms(s.data.start))
  const ends = sleeps.map((s) => endOf(s, nowMs))
  const start = d.wokeAt ?? Math.min(wallMs(date, 6), ...starts)
  const end = last ? endOf(last, nowMs) : Math.max(wallMs(date, 30), ...ends)
  return {
    mode: 'entero',
    start,
    end,
    startKnown: d.wokeAt != null,
    endKnown: !!last?.data.end,
    items: sleeps.map((s) => itemOf(s, start, end, nowMs)).filter((i) => i.to > i.from).sort((a, b) => a.from - b.from),
    asleep: d.totals.sleepMinutes,
    proposal: null,
    usualWake: null,
    usualBed: null,
    night: null,
    evening: d.night,
  }
}

/**
 * El sueño de cada día para el Diario (fila «Sueño 12 h»): el mismo día y la misma cuenta que en Sueño (D100), para
 * que la fila y la pantalla que abre digan lo mismo. Un sueño que no cae en ningún día (horas raras) va al día en que
 * empezó, contando desde las 07:00, para que ninguno desaparezca del Diario. Solo días con algún registro.
 */
export function sleepDays(all: Entry<'sleep'>[], now = new Date()): DaySleep[] {
  const sessions = readSleeps(all, now)
  const byDate = new Map<IsoDate, Entry<'sleep'>[]>()
  const candidates = new Set<IsoDate>()
  for (const s of sessions) {
    const start = new Date(s.data.start)
    const key = toIsoDate(start)
    byDate.set(key, [...(byDate.get(key) ?? []), s])
    candidates.add(key)
    // Una noche que empieza de madrugada (o un trozo suyo por la mañana, D111) puede ser la de la víspera.
    if (s.data.kind === 'noche' && start.getHours() < 12) candidates.add(addDays(key, -1))
  }
  const assigned = new Set<string>()
  const out = new Map<IsoDate, DaySleep>()
  for (const date of [...candidates].sort()) {
    const local = [...(byDate.get(addDays(date, -1)) ?? []), ...(byDate.get(date) ?? []), ...(byDate.get(addDays(date, 1)) ?? [])]
    const d = sleepDayDetail(local, date, 0, now)
    const own = [...d.naps, ...d.nights].filter((s) => !assigned.has(s.id))
    if (!own.length) continue
    for (const s of own) assigned.add(s.id)
    out.set(date, { date, totalMinutes: d.totals.sleepMinutes, napMinutes: d.totals.napMinutes, naps: d.totals.napCount, nightMinutes: d.totals.nightMinutes ?? 0, sessions: own })
  }
  for (const s of sessions) {
    if (assigned.has(s.id)) continue
    const key = toIsoDate(new Date(new Date(s.data.start).getTime() - 7 * H))
    const day = out.get(key) ?? { date: key, totalMinutes: 0, napMinutes: 0, naps: 0, nightMinutes: 0, sessions: [] }
    const mins = Math.round(asleepMinutes([s.data], -Infinity, Infinity, now))
    day.totalMinutes = Math.round(asleepMinutes([...day.sessions, s].map((x) => x.data), -Infinity, Infinity, now))
    if (s.data.kind === 'siesta') {
      day.napMinutes += mins
      day.naps++
    } else day.nightMinutes += mins
    day.sessions = [...day.sessions, s]
    out.set(key, day)
  }
  return [...out.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
}

const ORDINALS = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima']
export const napName = (n: number) => (ORDINALS[n - 1] ? `${ORDINALS[n - 1]} siesta` : `Siesta ${n}`)
