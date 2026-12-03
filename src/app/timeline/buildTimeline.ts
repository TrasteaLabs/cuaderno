import { TYPE_CATEGORY, type Category } from '../../domain/kinds'
import { sleepDays } from '../../domain/sleepDay'
import type { AnyEntry, Entry, IsoDate } from '../../domain/types'
import { moduleOf } from '../types/registry'

/** Elemento de la línea temporal: un registro o un resumen derivado (sueño del día, nacimiento). */
export type TimelineItem =
  /** `same`: los de su tipo y su día que van en su fila (`timeline.day` del módulo), él el primero; solo si son dos o más. */
  | { kind: 'entry'; key: string; date: IsoDate; time: string | null; entry: AnyEntry; children: AnyEntry[]; same?: AnyEntry[] }
  | { kind: 'sleep-day'; key: string; date: IsoDate; time: null; totalMinutes: number; naps: number; nightMinutes: number; ids: string[] }
  | { kind: 'birth'; key: string; date: IsoDate; time: string | null; child: Entry<'child'> }

export interface TimelineDay {
  date: IsoDate
  items: TimelineItem[]
}

export interface TimelineMonth {
  key: string // YYYY-MM
  days: TimelineDay[]
}

export function categoryOfItem(item: TimelineItem): Category {
  if (item.kind === 'sleep-day') return 'sleep'
  if (item.kind === 'birth') return 'memory'
  return TYPE_CATEGORY[item.entry.type]
}

/**
 * Construye la línea temporal agrupada por mes y día, de lo más reciente a lo más antiguo.
 * - Los registros con padre (medidas o vacunas de una revisión) van dentro del padre.
 * - El sueño se resume en una línea por día.
 * - Los de un tipo con `timeline.day` (las palabras) van en una fila por día.
 */
export function buildTimeline(entries: AnyEntry[], sleep: Entry<'sleep'>[], child: Entry<'child'> | null, filter: Category | null): TimelineMonth[] {
  const byParent = new Map<string, AnyEntry[]>()
  const top: AnyEntry[] = []
  for (const e of entries) {
    if (e.parentId) {
      const list = byParent.get(e.parentId) ?? []
      list.push(e)
      byParent.set(e.parentId, list)
    } else top.push(e)
  }
  const topIds = new Set(top.map((e) => e.id))
  // Hijos cuyo padre no está cargado (o se borró): se muestran sueltos.
  for (const [parentId, kids] of byParent) if (!topIds.has(parentId)) top.push(...kids)

  const items: TimelineItem[] = []
  for (const e of top) {
    if (!e.date || e.type === 'sleep') continue
    // Las medidas al nacer ya se muestran en «Nace …».
    if (child && e.type === 'measurement' && isBirthMeasurement(e, child)) continue
    const children = byParent.get(e.id) ?? []
    const cats = new Set([TYPE_CATEGORY[e.type], ...children.map((c) => TYPE_CATEGORY[c.type])])
    if (filter && !cats.has(filter)) continue
    items.push({ kind: 'entry', key: e.id, date: e.date, time: e.time, entry: e, children })
  }
  if (!filter || filter === 'sleep') {
    for (const d of sleepDays(sleep)) {
      items.push({ kind: 'sleep-day', key: `sleep-${d.date}`, date: d.date, time: null, totalMinutes: d.totalMinutes, naps: d.naps, nightMinutes: d.nightMinutes, ids: d.sessions.map((s) => s.id) })
    }
  }
  if (child && child.data.born !== false && (!filter || filter === 'memory') && child.data.birthDate) {
    items.push({ kind: 'birth', key: 'birth', date: child.data.birthDate, time: child.data.birthTime ?? null, child })
  }

  items.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : (b.time ?? '') < (a.time ?? '') ? -1 : 1))

  // Una fila por día para los tipos que lo piden: la primera de su día lleva las demás.
  const folded: TimelineItem[] = []
  const firstOfDay = new Map<string, Extract<TimelineItem, { kind: 'entry' }>>()
  for (const item of items) {
    if (item.kind === 'entry' && !item.children.length && moduleOf(item.entry.type).timeline?.day) {
      const k = `${item.entry.type} ${item.date}`
      const first = firstOfDay.get(k)
      if (first) {
        first.same = [...(first.same ?? [first.entry]), item.entry]
        continue
      }
      firstOfDay.set(k, item)
    }
    folded.push(item)
  }

  const months: TimelineMonth[] = []
  for (const item of folded) {
    const mk = item.date.slice(0, 7)
    let month = months[months.length - 1]
    if (!month || month.key !== mk) {
      month = { key: mk, days: [] }
      months.push(month)
    }
    let day = month.days[month.days.length - 1]
    if (!day || day.date !== item.date) {
      day = { date: item.date, items: [] }
      month.days.push(day)
    }
    day.items.push(item)
  }
  return months
}

export function isBirthMeasurement(e: AnyEntry, child: Entry<'child'>): boolean {
  // Con el niño (017): dos gemelos nacen el mismo día y cada uno tiene su medida al nacer.
  return e.type === 'measurement' && e.childId === child.id && !e.parentId && e.date === child.data.birthDate && e.data.note === 'Al nacer'
}
