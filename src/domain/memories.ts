import { ageAt, formatAge, monthBirthday } from './age'
import { addDays, addMonths, diffDays, formatLongDate, fullMonths } from './dates'
import type { AnyEntry, Entry, IsoDate, MemoryFields, RecordType } from './types'

/**
 * Recuerdos (D32): su libro, ordenado por su edad. Un capítulo por año, una página por mes.
 * Todo es lógica pura sobre los registros: las pantallas solo la pintan.
 */

export const MEMORY_TYPES: RecordType[] = ['note', 'milestone', 'monthly', 'interview']

export type MemoryEntry = Entry<'note'> | Entry<'milestone'> | Entry<'monthly'> | Entry<'interview'>

export const isMemory = (e: AnyEntry): e is MemoryEntry => MEMORY_TYPES.includes(e.type)
export const isLetter = (e: AnyEntry): e is Entry<'note'> => e.type === 'note' && !!e.data.letter
/** Un momento: nota que no es carta. */
export const isMoment = (e: AnyEntry): e is Entry<'note'> => e.type === 'note' && !e.data.letter

/** Carta cerrada hasta su fecha (cierre simbólico: se puede abrir antes con confirmación). */
export function isSealed(e: AnyEntry, today: IsoDate): boolean {
  return isLetter(e) && !!e.data.openOn && e.data.openOn > today && !e.data.openedEarly
}

export const memoryFields = (e: AnyEntry): MemoryFields => e.data as MemoryFields

// ── Meses y capítulos ─────────────────────────────────────────────────────

/** Mes de vida en que cae una fecha (0 = su primer mes). Antes de nacer: -1. */
export function monthOf(birth: IsoDate, date: IsoDate): number {
  if (date < birth) return -1
  return fullMonths(birth, date)
}

/** Mes al que pertenece un recuerdo: la foto del mes, el suyo; lo demás, por su fecha. */
export function monthOfEntry(birth: IsoDate, e: AnyEntry): number {
  if (e.type === 'monthly') return e.data.month
  return e.date ? monthOf(birth, e.date) : -1
}

/** Días que abarca la página de un mes: del cumplemés al día antes del siguiente. */
export function monthRange(birth: IsoDate, n: number): { from: IsoDate; to: IsoDate } {
  return { from: monthBirthday(birth, n), to: addDays(monthBirthday(birth, n + 1), -1) }
}

/** «Recién nacida», «1 mes», «14 meses», «2 años», «2 años y 3 meses». */
export function monthLabel(n: number): string {
  if (n < 0) return 'Antes de nacer'
  if (n === 0) return 'Primeros días'
  if (n === 1) return '1 mes'
  if (n < 24) return `${n} meses`
  const y = Math.floor(n / 12)
  const m = n % 12
  return m ? `${y} años y ${m} ${m === 1 ? 'mes' : 'meses'}` : `${y} años`
}

const ORDINAL = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo']

/** Capítulo de un año de vida (0 = su primer año). */
export function chapterLabel(year: number): string {
  if (year < 0) return 'Antes de nacer'
  if (year < ORDINAL.length) return `Su ${ORDINAL[year]} año`
  return `De ${year} a ${year + 1} años`
}

/** Etiqueta corta para el selector de capítulos. */
export function chapterShort(year: number): string {
  if (year < 0) return 'Antes'
  if (year === 0) return 'Primer año'
  return year === 1 ? '1 año' : `${year} años`
}

/** Meses de un capítulo que ya han empezado (el primer año incluye «Recién nacida»). */
export function chapterMonths(year: number, currentMonth: number): number[] {
  const out: number[] = []
  for (let n = year * 12; n < (year + 1) * 12 && n <= currentMonth; n++) out.push(n)
  return out
}

/** Capítulos con algo: los años vividos y, si hay cartas de antes de nacer, «Antes de nacer». */
export function chaptersOf(birth: IsoDate, today: IsoDate, entries: AnyEntry[]): number[] {
  const current = Math.max(0, Math.floor(ageAt(birth, today).months / 12))
  const years = Array.from({ length: current + 1 }, (_, i) => i)
  return entries.some((e) => e.date && e.date < birth) ? [-1, ...years] : years
}

// ── Fotos ─────────────────────────────────────────────────────────────────

/** Archivos de un recuerdo, incluidas las respuestas grabadas de una entrevista. */
export function memoryFiles(e: AnyEntry): string[] {
  const d = e.data as { files?: string[]; answers?: { audioFileId?: string | null }[] }
  const audio = (d.answers ?? []).map((a) => a.audioFileId).filter((x): x is string => !!x)
  return [...(d.files ?? []), ...audio]
}

/** Portada de un mes: la foto del mes elegida; si no, la primera favorita; si no, la primera foto. */
export function monthCover(n: number, entries: AnyEntry[]): { fileId: string; entryId: string; isMonthly: boolean } | null {
  const monthly = entries.find((e): e is Entry<'monthly'> => e.type === 'monthly' && e.data.month === n && e.data.files.length > 0)
  if (monthly) return { fileId: monthly.data.coverFileId && monthly.data.files.includes(monthly.data.coverFileId) ? monthly.data.coverFileId : monthly.data.files[0], entryId: monthly.id, isMonthly: true }
  const withFiles = entries.filter((e) => isMemory(e) && !isLetter(e) && memoryFiles(e).length > 0)
  const fav = withFiles.find((e) => memoryFields(e).favorite)
  const pick = fav ?? withFiles[0]
  return pick ? { fileId: memoryFiles(pick)[0], entryId: pick.id, isMonthly: false } : null
}

/**
 * Texto alternativo de una foto suya: su pie; si no tiene, lo que se sabe de ella.
 * Nunca vacío (D32, accesibilidad).
 */
export function altText(e: AnyEntry, fileId: string, birth: IsoDate | null): string {
  const caption = memoryFields(e).captions?.[fileId]
  if (caption) return caption
  const what = e.type === 'monthly' ? `Foto del mes, ${monthLabel(e.data.month)}` : e.type === 'daily' ? `Foto del día ${e.data.day}` : e.type === 'milestone' ? `Foto: ${e.data.title}` : e.type === 'note' && e.data.title ? `Foto: ${e.data.title}` : 'Foto'
  const when = e.date ? `${birth && e.date >= birth && e.type !== 'monthly' ? `${formatAge(birth, e.date)}, ` : ''}${formatLongDate(e.date)}` : ''
  return when ? `${what}, ${when}` : what
}

// ── Lo que vuelve ─────────────────────────────────────────────────────────

export interface PastMemory {
  entry: MemoryEntry
  yearsAgo: number
}

/** Mismo día y mes en años anteriores. El 29 de febrero vuelve el 28 en los años no bisiestos. */
export function onThisDay(entries: AnyEntry[], today: IsoDate): PastMemory[] {
  const md = today.slice(5)
  const year = Number(today.slice(0, 4))
  const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
  const out: PastMemory[] = []
  for (const e of entries) {
    if (!isMemory(e) || !e.date || Number(e.date.slice(0, 4)) >= year) continue
    if (isLetter(e) || memoryFields(e).hideFromPast) continue
    const ey = Number(e.date.slice(0, 4))
    const emd = e.date.slice(5)
    const same = emd === md || (emd === '02-29' && md === '02-28' && !isLeap(year))
    if (same) out.push({ entry: e, yearsAgo: year - ey })
  }
  // Primero lo de hace menos años y, dentro de cada año, lo marcado como favorito y con foto.
  const score = (p: PastMemory) => (memoryFields(p.entry).favorite ? 0 : 2) + (memoryFiles(p.entry).length ? 0 : 1)
  return out.sort((a, b) => a.yearsAgo - b.yearsAgo || score(a) - score(b))
}

export type Highlight =
  | { kind: 'monthly'; month: number; date: IsoDate }
  | { kind: 'past'; memory: PastMemory; more: number }
  | { kind: 'latest'; entry: MemoryEntry }

/**
 * El único destacado de la pestaña: la foto del mes si hoy (o hace ≤ 3 días) cumple meses y falta;
 * si no, «Tal día como hoy»; si no, el último recuerdo con foto. Sin favoritos (D44).
 */
export function highlightOf(birth: IsoDate, today: IsoDate, entries: AnyEntry[]): Highlight | null {
  const age = ageAt(birth, today)
  if (age.days >= 0 && age.months >= 1 && age.daysIntoMonth <= 3 && !entries.some((e) => e.type === 'monthly' && e.data.month === age.months)) {
    return { kind: 'monthly', month: age.months, date: monthBirthday(birth, age.months) }
  }
  const past = onThisDay(entries, today)
  if (past.length) return { kind: 'past', memory: past[0], more: past.length - 1 }
  const shown = entries
    .filter((e): e is MemoryEntry => isMemory(e) && !isLetter(e) && !!e.date && e.date <= today && memoryFiles(e).length > 0)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt.localeCompare(a.createdAt))
  return shown[0] ? { kind: 'latest', entry: shown[0] } : null
}

/** «Hace 1 año», «Hace 3 años». */
export const yearsAgoLabel = (n: number) => `Hace ${n} ${n === 1 ? 'año' : 'años'}`

// ── Cumpleaños: carta y entrevista ────────────────────────────────────────

/** Desde qué edad se propone la entrevista de cumpleaños. */
export const INTERVIEW_FROM_AGE = 3

/** Próximo cumpleaños (o el de hoy) y cuántos días faltan. */
export function nextBirthday(birth: IsoDate, today: IsoDate): { age: number; date: IsoDate; days: number } {
  const a = ageAt(birth, today)
  const thisOne = addMonths(birth, a.years * 12)
  if (a.years >= 1 && thisOne === today) return { age: a.years, date: today, days: 0 }
  const date = addMonths(birth, (a.years + 1) * 12)
  return { age: a.years + 1, date, days: diffDays(today, date) }
}

/**
 * La carta de su cumpleaños: se propone desde 14 días antes hasta 7 después si no hay ya una carta
 * escrita en ese margen.
 */
export function birthdayLetterDue(birth: IsoDate, today: IsoDate, letters: Entry<'note'>[]): { age: number; date: IsoDate } | null {
  if (today < birth) return null
  const a = ageAt(birth, today)
  const candidates = [a.years, a.years + 1].filter((n) => n >= 1)
  for (const n of candidates) {
    const date = addMonths(birth, n * 12)
    const d = diffDays(today, date)
    if (d > 14 || d < -7) continue
    const written = letters.some((l) => l.date && diffDays(date, l.date) >= -30 && diffDays(date, l.date) <= 30)
    if (!written) return { age: n, date }
  }
  return null
}

/** Entrevista pendiente: desde su cumpleaños (a partir de los 3) hasta 60 días después, si no está hecha. */
export function interviewDue(birth: IsoDate, today: IsoDate, interviews: Entry<'interview'>[]): { age: number; date: IsoDate } | null {
  if (today < birth) return null
  const a = ageAt(birth, today)
  if (a.years < INTERVIEW_FROM_AGE) return null
  const date = addMonths(birth, a.years * 12)
  if (diffDays(date, today) > 60) return null
  return interviews.some((i) => i.data.age === a.years) ? null : { age: a.years, date }
}

// ── Personas ──────────────────────────────────────────────────────────────

/** Personas ya usadas, de la más frecuente a la menos (para elegirlas con un toque). */
export function knownPeople(entries: AnyEntry[]): string[] {
  const count = new Map<string, number>()
  for (const e of entries) for (const p of memoryFields(e).people ?? []) count.set(p, (count.get(p) ?? 0) + 1)
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([p]) => p)
}

/**
 * Los sitios de otros recuerdos (D49), de los más repetidos a los menos; sin distinguir mayúsculas.
 * Las escuelas guardadas (`schools`) van primero aunque no se hayan usado: allí pasan las incidencias.
 */
export function knownPlaces(entries: AnyEntry[], schools: string[] = []): string[] {
  const count = new Map<string, { name: string; n: number }>()
  for (const e of entries) {
    const name = memoryFields(e).place?.trim()
    if (!name) continue
    const key = name.toLocaleLowerCase('es')
    const c = count.get(key)
    count.set(key, { name: c?.name ?? name, n: (c?.n ?? 0) + 1 })
  }
  const first = [...new Map(schools.map((s) => [s.toLocaleLowerCase('es'), s])).values()]
  const rest = [...count.entries()].filter(([key]) => !first.some((s) => s.toLocaleLowerCase('es') === key)).map(([, c]) => c)
  return [...first, ...rest.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'es')).map((c) => c.name)]
}

// ── Años ──────────────────────────────────────────────────────────────────

/** Fechas de un año de vida (el álbum de cada año, D34). */
export function yearRange(birth: IsoDate, year: number): { from: IsoDate; to: IsoDate } {
  return { from: monthBirthday(birth, year * 12), to: addDays(monthBirthday(birth, (year + 1) * 12), -1) }
}

/** Cuántos recuerdos enseña «Mirar juntas» cada vez (U2-08). */
export const TOGETHER_COUNT = 10

/** Generador pseudoaleatorio con semilla (mulberry32): la misma semilla da siempre la misma selección. */
function seeded(text: string): () => number {
  let h = 1779033703 ^ text.length
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 3432918353)
  let a = (h << 13) | (h >>> 19)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface TogetherItem {
  id: string
  date: IsoDate
  favorite: boolean
}

/**
 * La selección de «Mirar juntas» para un día (U2-08): unos pocos recuerdos, los mismos durante todo
 * el día y de épocas distintas.
 * - Su vida se parte en tantos tramos como recuerdos se enseñan; de cada tramo sale uno.
 * - Cada tramo tiene su orden barajado fijo y cada día avanza un puesto: no se repite nada en una
 *   semana si el tramo tiene al menos 7.
 * - `round` es «Otras 10»: cada ronda salta una semana de puestos, así no repite lo de ese día.
 * - La primera ronda incluye uno de tal día como hoy (mismo día del mes, antes), si lo hay.
 * Se devuelven en orden de fecha, como se cuenta una historia.
 */
export function togetherPicks<T extends TogetherItem>(items: T[], today: IsoDate, round = 0, count = TOGETHER_COUNT): T[] {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  if (sorted.length <= count) return sorted
  const day = diffDays('2000-01-01', today)
  const chosen: T[] = []
  for (let s = 0; s < count; s++) {
    const part = sorted.slice(Math.floor((s * sorted.length) / count), Math.floor(((s + 1) * sorted.length) / count))
    const deck = [...part]
    const rand = seeded(part[0].id)
    for (let k = deck.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1))
      ;[deck[k], deck[j]] = [deck[j], deck[k]]
    }
    chosen.push(deck[(day + 7 * round) % deck.length])
  }
  if (round === 0) {
    const sameDay = sorted.filter((i) => i.date < today && i.date.slice(8) === today.slice(8) && !chosen.includes(i))
    // Lo de tal día como hoy entra en su tramo; los favoritos, primero.
    if (sameDay.length) {
      const favs = sameDay.filter((i) => i.favorite)
      const pick = favs.length ? favs[day % favs.length] : sameDay[day % sameDay.length]
      const s = Math.min(count - 1, Math.floor((sorted.indexOf(pick) * count) / sorted.length))
      chosen[s] = pick
    }
  }
  return sorted.filter((i) => chosen.includes(i))
}
