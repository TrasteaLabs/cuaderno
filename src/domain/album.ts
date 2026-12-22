import { ageAt, monthBirthday } from './age'
import { gendered } from './gender'
import { addDays, diffDays, formatLongDate, MONTHS, parseDate, theHour } from './dates'
import { chapterLabel, isLetter, isMemory, isSealed, memoryFields, monthLabel, monthOf, monthRange, yearRange } from './memories'
import { CLOSING_PHRASE, BACK_PHRASE, DAY_PHRASES, FAVORITES_TITLE, FIRSTS_TITLE, LATER_PHRASES, MONTH_PHRASES, MORE_TITLE, OPENING_PHRASES, phrase } from '../content/albumFrases'
import { DOODLE_THEMES, geometry, hashOf, innerBox, templatesFor, type DoodleKind, type Paper, type TemplateId } from './albumTemplates'
import type { AlbumData, AnyEntry, Entry, FileMeta, Geo, IsoDate } from './types'
import { dailyCover, dailyDays } from './daily'

/**
 * Álbumes (D34): un álbum de fotos por año, de temporada o de lo que elijáis, en cuadrado de 21 cm.
 * Todo es lógica pura: de las fotos y lo elegido salen las páginas. Nada se guarda ya maquetado,
 * así que cambiar la selección rehace solo lo que cambia y lo escrito a mano se conserva.
 */

// ── Las fotos ─────────────────────────────────────────────────────────────

export interface PoolPhoto {
  fileId: string
  entryId: string
  date: IsoDate
  /** Para ordenar dentro del día. */
  at: string
  kind: 'monthly' | 'milestone' | 'moment'
  /** Mes de vida (la foto del mes, el suyo). */
  month: number
  favorite: boolean
  /** Hito: su nombre. Momento: su título. */
  title?: string
  /** Pie escrito en el recuerdo. */
  caption?: string
  suggestionId?: string | null
  /** La foto del mes elegida como portada de su mes. */
  cover: boolean
  /** Su primer mes, día a día: el día de vida (1 es el día que nace). */
  day?: number
  w: number
  h: number
  people: string[]
  place?: string
  geo?: Geo | null
}

/**
 * Fotos que pueden entrar en un álbum: las de sus recuerdos (foto del mes, hitos y momentos), sin lo
 * marcado «Solo para nosotros» ni las cartas. Solo fotos: un vídeo en papel sería un fotograma pequeño.
 * Con `letters`, solo las de las cartas, para la página de cada una.
 */
export function photoPool(birth: IsoDate, entries: AnyEntry[], files: Map<string, FileMeta>, letters = false): PoolPhoto[] {
  const out: PoolPhoto[] = []
  for (const e of entries) {
    if (!isMemory(e) || !e.date || isLetter(e) !== letters || e.type === 'interview') continue
    const f = memoryFields(e)
    if (f.private) continue
    const ids = (e.data as { files?: string[] }).files ?? []
    for (const id of ids) {
      const meta = files.get(id)
      if (!meta || meta.deletedAt || !meta.mime.startsWith('image/')) continue
      const coverId = e.type === 'monthly' ? (e.data.coverFileId && ids.includes(e.data.coverFileId) ? e.data.coverFileId : ids[0]) : null
      out.push({
        fileId: id,
        entryId: e.id,
        date: e.date,
        at: `${e.time ?? '12:00'}|${meta.takenAt ?? ''}|${String(ids.indexOf(id)).padStart(3, '0')}`,
        kind: e.type === 'monthly' ? 'monthly' : e.type === 'milestone' ? 'milestone' : 'moment',
        month: e.type === 'monthly' ? e.data.month : monthOf(birth, e.date),
        favorite: !!f.favorite,
        title: titleOf(e),
        caption: f.captions?.[id] || undefined,
        suggestionId: e.type === 'milestone' ? e.data.suggestionId : undefined,
        cover: coverId === id,
        w: meta.width || 4,
        h: meta.height || 3,
        people: f.people ?? [],
        place: f.place?.trim() || undefined,
        geo: f.geo ?? null,
      })
    }
  }
  return oncePerFile(out).sort(byTime)
}

/** Una por archivo: la de un momento puesta como foto del mes está en los dos. Cuenta como la del mes, con lo que dice el momento. */
function oncePerFile(photos: PoolPhoto[]): PoolPhoto[] {
  const out = new Map<string, PoolPhoto>()
  for (const p of photos) {
    const q = out.get(p.fileId)
    if (!q) out.set(p.fileId, p)
    else if ((p.kind === 'monthly') !== (q.kind === 'monthly')) {
      const [monthly, other] = p.kind === 'monthly' ? [p, q] : [q, p]
      out.set(p.fileId, { ...other, kind: 'monthly', month: monthly.month, cover: monthly.cover, favorite: monthly.favorite || other.favorite, geo: other.geo ?? monthly.geo })
    }
  }
  return [...out.values()]
}

/**
 * Las fotos de «Su primer mes, día a día» (U3-05, P-04): la de cada día, para su página propia en
 * el álbum de su primer año y en el de recién nacida. No entran en el resto de páginas: son 30
 * caras casi iguales y solo cuentan algo juntas.
 */
export function dailyPool(entries: Entry<'daily'>[], files: Map<string, FileMeta>): PoolPhoto[] {
  const out: PoolPhoto[] = []
  for (const [day, e] of dailyDays(entries)) {
    const f = memoryFields(e)
    if (f.private || !e.date) continue
    const id = dailyCover(e)
    const meta = id ? files.get(id) : undefined
    if (!id || !meta || meta.deletedAt || !meta.mime.startsWith('image/')) continue
    out.push({ fileId: id, entryId: e.id, date: e.date, at: `${e.time ?? '12:00'}|${meta.takenAt ?? ''}|000`, kind: 'moment', month: 0, favorite: false, cover: false, day, w: meta.width || 3, h: meta.height || 4, people: [], geo: null })
  }
  return out.sort((a, b) => a.day! - b.day!)
}

function titleOf(e: AnyEntry): string | undefined {
  if (e.type === 'milestone') return e.data.title
  if (e.type === 'note') return e.data.title || undefined
  return undefined
}

const byTime = (a: PoolPhoto, b: PoolPhoto) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at)

const inRange = (p: PoolPhoto, from: IsoDate, to: IsoDate) => p.date >= from && p.date <= to

// ── Secciones: por mes de vida, por semana o por día ──────────────────────

export type Grouping = 'month' | 'week' | 'day'

export interface Section {
  key: string
  title: string
  /** Mes de vida (solo al agrupar por meses). */
  month?: number
  photos: PoolPhoto[]
}

const FEM_ORDINAL = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima']

/** La sección de las fotos de antes de nacer (una ecografía), al agrupar por meses o por semanas. */
const BEFORE = 'before'

/** «5 de agosto»: corto, para que quepa en el título de la página. */
function dayTitle(date: IsoDate): string {
  const d = parseDate(date)
  return `${d.getDate()} de ${MONTHS[d.getMonth()]}`
}

export function sectionsOf(birth: IsoDate, photos: PoolPhoto[], grouping: Grouping): Section[] {
  const map = new Map<string, Section>()
  for (const p of photos) {
    let key: string
    let title: string
    let month: number | undefined
    if (grouping !== 'day' && p.month < 0) {
      key = BEFORE
      title = monthLabel(-1)
    } else if (grouping === 'month') {
      month = p.month
      key = `m${month}`
      title = monthLabel(month)
    } else if (grouping === 'week') {
      const w = Math.max(0, Math.floor(diffDays(birth, p.date) / 7))
      key = `w${w}`
      title = w < FEM_ORDINAL.length ? `Su ${FEM_ORDINAL[w]} semana` : `Semana ${w + 1}`
    } else {
      key = `d${p.date}`
      title = dayTitle(p.date)
    }
    if (!map.has(key)) map.set(key, { key, title, month, photos: [] })
    map.get(key)!.photos.push(p)
  }
  const order = (s: Section) => (s.key === BEFORE ? '' : s.month != null ? String(s.month).padStart(4, '0') : s.photos[0].date)
  return [...map.values()].sort((a, b) => order(a).localeCompare(order(b)))
}

// ── Selección automática ──────────────────────────────────────────────────

/** Prioridad de una foto: la del mes, la de un hito, un favorito, el resto. */
function priority(p: PoolPhoto): number {
  if (p.kind === 'monthly') return p.cover ? 0 : 1
  if (p.kind === 'milestone') return 2
  if (p.favorite) return 3
  return 9
}

/** Ráfaga: fotos del mismo recuerdo con menos de 3 s entre sí. Se queda la primera. */
function isBurstOf(a: PoolPhoto, b: PoolPhoto): boolean {
  if (a.entryId !== b.entryId) return false
  const ta = a.at.split('|')[1]
  const tb = b.at.split('|')[1]
  if (!ta || !tb) return false
  return Math.abs(Date.parse(ta) - Date.parse(tb)) < 3000
}

/** Reparte `n` elementos de una lista a lo largo de ella (para completar con fotos de todo el mes). */
function spread<T>(list: T[], n: number): T[] {
  if (n >= list.length) return list
  return Array.from({ length: n }, (_, i) => list[Math.floor(((i + 0.5) * list.length) / n)])
}

/**
 * Las fotos que elige la app para una sección: las importantes primero (hasta `max`) y, si quedan
 * menos de `min`, se completa con otras repartidas por fechas. La primera es la grande.
 */
export function pickSection(photos: PoolPhoto[], max: number, min: number): PoolPhoto[] {
  const chosen: PoolPhoto[] = []
  const ranked = [...photos].sort((a, b) => priority(a) - priority(b) || byTime(a, b))
  for (const p of ranked) {
    if (priority(p) === 9 || chosen.length >= max) break
    if (chosen.some((c) => isBurstOf(c, p))) continue
    chosen.push(p)
  }
  if (chosen.length < min) {
    const rest = photos.filter((p) => !chosen.includes(p) && !chosen.some((c) => isBurstOf(c, p)))
    chosen.push(...spread(rest, Math.min(min, max) - chosen.length))
  }
  // La grande primero; el resto, por orden de fecha.
  const [hero, ...others] = chosen
  return hero ? [hero, ...others.sort(byTime)] : []
}

// ── Recomendados ──────────────────────────────────────────────────────────

export type AlbumKind = 'year' | 'newborn' | 'summer' | 'xmas' | 'birthday' | 'may' | 'people' | 'trip' | 'custom'

export interface Recommendation {
  key: string
  kind: AlbumKind
  title: string
  from: IsoDate
  to: IsoDate
  grouping: Grouping
  /** Fotos que tiene el periodo. */
  count: number
  /** El álbum de este año, aún sin acabar. */
  current?: boolean
  /** Para los de una persona. */
  person?: string
  place?: string
  /** Primera foto destacada (miniatura de la lista). */
  thumb?: string
}

/** Mínimo de fotos para proponer un álbum que no es el del año. */
const MIN_PHOTOS = 8
const MIN_SHORT = 6
const ORDINAL = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo']

export function kindOf(key: string | null | undefined): AlbumKind {
  const k = (key ?? '').split(':')[0]
  return (['year', 'newborn', 'summer', 'xmas', 'birthday', 'may', 'people', 'trip'] as string[]).includes(k) ? (k as AlbumKind) : 'custom'
}

function thumbOf(photos: PoolPhoto[]): string | undefined {
  // La última favorita: así cada álbum tiene una miniatura distinta (y la más reciente del periodo).
  const rev = [...photos].reverse()
  return (rev.find((p) => p.favorite) ?? rev.find((p) => p.kind === 'monthly') ?? rev[0])?.fileId
}

/**
 * Álbumes que la app propone: uno por cada año de vida (siempre), y los de temporada y especiales
 * cuando tienen fotos suficientes.
 */
export function recommendations(birth: IsoDate, today: IsoDate, pool: PoolPhoto[], sex?: 'f' | 'm' | null): Recommendation[] {
  if (today < birth) return []
  const out: Recommendation[] = []
  const add = (r: Omit<Recommendation, 'count' | 'thumb'>, min: number) => {
    const ps = pool.filter((p) => inRange(p, r.from, r.to))
    if (ps.length >= min) out.push({ ...r, count: ps.length, thumb: thumbOf(ps) })
  }
  const years = ageAt(birth, today).years
  for (let y = years; y >= 0; y--) {
    const r = yearRange(birth, y)
    add({ key: `year:${y}`, kind: 'year', title: chapterLabel(y), from: r.from, to: r.to, grouping: 'month', current: today <= r.to }, y === years ? 0 : 1)
  }
  add({ key: 'newborn', kind: 'newborn', title: gendered('Recién {nacida|nacido|nacido}', sex), from: birth, to: addDays(birth, 39), grouping: 'week' }, MIN_PHOTOS)
  const firstYear = parseDate(birth).getFullYear()
  const lastYear = parseDate(today).getFullYear()
  let summers = 0
  let xmases = 0
  for (let y = firstYear; y <= lastYear; y++) {
    const s = { from: maxDate(birth, `${y}-06-21`), to: `${y}-09-22` }
    if (s.from <= s.to && s.from <= today) {
      const n = pool.filter((p) => inRange(p, s.from, s.to)).length
      if (n >= MIN_PHOTOS) add({ key: `summer:${y}`, kind: 'summer', title: summers++ === 0 ? 'Su primer verano' : `Verano de ${y}`, ...s, grouping: 'month' }, MIN_PHOTOS)
    }
    const x = { from: maxDate(birth, `${y}-12-20`), to: `${y + 1}-01-07` }
    if (x.from <= x.to && x.from <= today) {
      const n = pool.filter((p) => inRange(p, x.from, x.to)).length
      if (n >= MIN_PHOTOS) add({ key: `xmas:${y}`, kind: 'xmas', title: xmases++ === 0 ? 'Sus primeras Navidades' : `Navidad de ${y}`, ...x, grouping: 'day' }, MIN_PHOTOS)
    }
  }
  for (let n = 1; n <= years; n++) {
    const day = monthBirthday(birth, n * 12)
    add({ key: `birthday:${n}`, kind: 'birthday', title: n <= ORDINAL.length ? `Su ${ORDINAL[n - 1]} cumpleaños` : `Sus ${n} años`, from: addDays(day, -3), to: addDays(day, 3), grouping: 'day' }, MIN_SHORT)
  }
  for (const t of detectTrips(pool)) {
    add({ key: `trip:${t.from}`, kind: 'trip', title: t.place ? `Viaje a ${t.place}` : 'Un viaje', from: t.from, to: t.to, grouping: 'day', place: t.place }, MIN_SHORT)
  }
  const people = new Map<string, number>()
  for (const p of pool) for (const name of p.people) people.set(name, (people.get(name) ?? 0) + 1)
  for (const [name, n] of [...people.entries()].sort((a, b) => b[1] - a[1])) {
    if (n < MIN_PHOTOS) continue
    const ps = pool.filter((p) => p.people.includes(name))
    out.push({ key: `people:${name}`, kind: 'people', title: `Con ${name}`, from: ps[0].date, to: ps[ps.length - 1].date, grouping: 'month', person: name, count: ps.length, thumb: thumbOf(ps) })
  }
  return out
}

const maxDate = (a: IsoDate, b: IsoDate) => (a > b ? a : b)

/** Fotos de un recomendado (los de una persona, solo donde sale esa persona). */
export function poolFor(pool: PoolPhoto[], album: Pick<AlbumData, 'from' | 'to' | 'recommended'>): PoolPhoto[] {
  const key = album.recommended ?? ''
  const person = key.startsWith('people:') ? key.slice(7) : null
  return pool.filter((p) => inRange(p, album.from, album.to) && (!person || p.people.includes(person)))
}

// ── Viajes ────────────────────────────────────────────────────────────────

/** Distancia en km entre dos puntos. */
function distanceKm(a: Geo, b: Geo): number {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Casa: la zona (celdas de unos 10 km) donde se han hecho más recuerdos. */
function homeOf(pool: PoolPhoto[]): Geo | null {
  const cells = new Map<string, { n: number; lat: number; lon: number; entries: Set<string> }>()
  for (const p of pool) {
    if (!p.geo) continue
    const k = `${Math.round(p.geo.lat * 10)}:${Math.round(p.geo.lon * 10)}`
    const c = cells.get(k) ?? { n: 0, lat: 0, lon: 0, entries: new Set<string>() }
    if (!c.entries.has(p.entryId)) {
      c.entries.add(p.entryId)
      c.n++
      c.lat += p.geo.lat
      c.lon += p.geo.lon
    }
    cells.set(k, c)
  }
  const best = [...cells.values()].sort((a, b) => b.n - a.n)[0]
  return best ? { lat: best.lat / best.n, lon: best.lon / best.n } : null
}

/** A partir de qué distancia de casa se considera que estáis fuera. */
const AWAY_KM = 40

/**
 * Viajes: días seguidos (con huecos de hasta 2 días) con fotos lejos de casa. Sin ubicación, vale el
 * «Dónde» si no es el de siempre. El nombre del viaje es el «Dónde» más repetido (la app no tiene
 * internet para convertir coordenadas en nombres).
 */
export function detectTrips(pool: PoolPhoto[]): { from: IsoDate; to: IsoDate; place?: string; count: number }[] {
  const home = homeOf(pool)
  // El «Dónde» de siempre: el que más recuerdos tiene (no fotos: un viaje tiene muchas en pocos días).
  const placeCount = new Map<string, Set<string>>()
  for (const p of pool) if (p.place) placeCount.set(norm(p.place), (placeCount.get(norm(p.place)) ?? new Set()).add(p.entryId))
  const usualPlace = [...placeCount.entries()].sort((a, b) => b[1].size - a[1].size)[0]?.[0] ?? null
  const state = (p: PoolPhoto): 'away' | 'home' | 'unknown' => {
    if (p.geo && home) return distanceKm(p.geo, home) > AWAY_KM ? 'away' : 'home'
    if (p.place) return norm(p.place) === usualPlace || /^casa\b/.test(norm(p.place)) ? 'home' : 'away'
    return 'unknown'
  }
  const trips: { from: IsoDate; to: IsoDate; photos: PoolPhoto[] }[] = []
  let cur: { from: IsoDate; to: IsoDate; photos: PoolPhoto[] } | null = null
  for (const p of pool) {
    const s = state(p)
    if (s === 'away') {
      if (cur && diffDays(cur.to, p.date) <= 2) {
        cur.to = p.date
        cur.photos.push(p)
      } else {
        if (cur) trips.push(cur)
        cur = { from: p.date, to: p.date, photos: [p] }
      }
    } else if (s === 'home' && cur && p.date > cur.to) {
      trips.push(cur)
      cur = null
    }
  }
  if (cur) trips.push(cur)
  return trips
    .filter((t) => t.photos.length >= MIN_SHORT)
    .map((t) => {
      const names = new Map<string, { n: number; label: string }>()
      for (const p of t.photos) if (p.place) names.set(norm(p.place), { n: (names.get(norm(p.place))?.n ?? 0) + 1, label: p.place })
      const place = [...names.values()].sort((a, b) => b.n - a.n)[0]?.label
      return { from: t.from, to: t.to, place, count: t.photos.length }
    })
}

const norm = (s: string) => s.trim().toLowerCase()

// ── Un álbum nuevo ────────────────────────────────────────────────────────

/** Fotos por mes en el álbum del año: lo que cabe en 2 páginas. */
export const YEAR_CAP = 8
const PER_PAGE = 4

export function newAlbum(pool: PoolPhoto[], r: Pick<Recommendation, 'key' | 'kind' | 'title' | 'from' | 'to' | 'grouping'>, birth: IsoDate): AlbumData {
  const base: AlbumData = {
    title: r.title,
    from: r.from,
    to: r.to,
    include: { monthly: true, milestones: true, letters: false, notes: true },
    format: 'square21',
    recommended: r.kind === 'custom' ? null : r.key,
    grouping: r.grouping,
    selection: [],
    measures: false,
    letters: false,
  }
  base.selection = autoSelection(birth, poolFor(pool, base), r.grouping, r.kind)
  return base
}

/** Selección inicial de un recomendado. */
export function autoSelection(birth: IsoDate, photos: PoolPhoto[], grouping: Grouping, kind: AlbumKind): string[] {
  const out: string[] = []
  for (const s of sectionsOf(birth, photos, grouping)) {
    // Por meses: lo importante (hasta 2 páginas) y al menos 3. Un día de viaje: una página llena.
    const [max, min] = grouping === 'month' ? [YEAR_CAP, 3] : kind === 'trip' || kind === 'birthday' ? [PER_PAGE, PER_PAGE] : [PER_PAGE, 2]
    out.push(...pickSection(s.photos, max, min).map((p) => p.fileId))
  }
  return out
}

/** Álbum a la medida de unas fotos elegidas: por días si abarcan poco más de un mes; si no, por meses. */
export function customAlbum(pool: PoolPhoto[], fileIds: string[], title: string): AlbumData {
  const chosen = pool.filter((p) => fileIds.includes(p.fileId))
  const from = chosen[0]?.date ?? ''
  const to = chosen[chosen.length - 1]?.date ?? ''
  return {
    title,
    from,
    to,
    include: { monthly: true, milestones: true, letters: false, notes: true },
    format: 'square21',
    recommended: null,
    grouping: from && diffDays(from, to) <= 45 ? 'day' : 'month',
    selection: chosen.map((p) => p.fileId),
    measures: false,
    letters: false,
  }
}

// ── Páginas ───────────────────────────────────────────────────────────────

interface FirstItem {
  title: string
  age: string
  suggestionId?: string | null
}

export interface AlbumPage {
  key: string
  template: TemplateId
  /** Otras composiciones posibles para esta página. */
  alternatives: TemplateId[]
  paper: Paper
  photos: PoolPhoto[]
  /** Nombre de la página en la lista («3 meses», «Portada»). */
  label: string
  title?: string
  text?: string
  sub?: string
  /** Lo que la app sugiere, para «Volver a la sugerencia». */
  suggested: { title?: string; text?: string; sub?: string }
  /** Etiqueta escrita a mano: peso y longitud del mes. */
  tag?: string
  /** Pie de cada foto (por id). */
  captions: Record<string, string>
  doodles: { kind: DoodleKind; x: number; y: number; s: number; color: 'sage' | 'gold' | 'peach' }[]
  firsts?: FirstItem[]
  /** Su primer mes, día a día: el día de cada foto. */
  days?: number[]
  letter?: Entry<'note'>
  /** Se puede quitar (la portada, la contraportada y el cierre no). */
  removable: boolean
  /** Hay texto editable. */
  editable: { title?: boolean; text?: boolean; sub?: boolean }
}

export interface AlbumInput {
  /** Su nombre: va en grande en la portada. */
  name: string
  birth: IsoDate
  birthTime?: string | null
  sex?: 'f' | 'm' | null
  today: IsoDate
  album: AlbumData
  pool: PoolPhoto[]
  /** Hitos y cartas (para «Sus primeras veces» y las cartas). */
  entries: AnyEntry[]
  measures: Entry<'measurement'>[]
  /** Las fotos de su primer mes, día a día (`dailyPool`). */
  dailies?: PoolPhoto[]
  /** Las de las cartas (`photoPool` con `letters`): solo salen en la página de su carta. */
  letterPhotos?: PoolPhoto[]
}

export interface AlbumLayout {
  pages: AlbumPage[]
  hidden: AlbumPage[]
  /** Fotos que no caben en su mes (van a «Más momentos»). */
  overflow: number
  photoCount: number
}

/** Su primer mes, día a día: desde cuántas fotos tiene su página. */
const DAILY_MIN = 6
const DAILY_TITLE = 'Su primer mes, día a día'

const PAPER_RHYTHM: Paper[] = ['paper', 'sage', 'paper', 'peach', 'paper', 'sand']

/** Monta el álbum: portada, apertura, sus meses (o días), primeras veces, más momentos, cartas y cierre. */
export function layoutAlbum(input: AlbumInput): AlbumLayout {
  const { album, birth, sex } = input
  const kind = kindOf(album.recommended)
  const grouping: Grouping = album.grouping ?? 'month'
  const texts = album.texts ?? {}
  const prefs = album.photo ?? {}
  const byId = new Map(input.pool.map((p) => [p.fileId, p]))
  // Sin repetidas: un álbum guardado antes puede llevar dos veces la foto del mes.
  const selected = [...new Set(album.selection)].map((id) => byId.get(id)).filter((p): p is PoolPhoto => !!p)
  const theme = DOODLE_THEMES[kind] ?? DOODLE_THEMES.default
  const all: AlbumPage[] = []

  const captionsOf = (photos: PoolPhoto[]) => {
    const out: Record<string, string> = {}
    for (const p of photos) {
      const c = prefs[p.fileId]?.caption ?? (p.kind === 'milestone' ? p.title : p.caption)
      if (c) out[p.fileId] = c
    }
    return out
  }
  const doodlesFor = (key: string, t: TemplateId, aspects: number[]) =>
    geometry(t, aspects).doodles.map((d, i) => {
      const h = hashOf(`${key}:${i}`)
      return { ...d, kind: theme[h % theme.length], color: (['sage', 'gold', 'peach'] as const)[(h >> 4) % 3] }
    })
  const resolve = (key: string, suggested: AlbumPage['suggested']) => ({
    title: texts[`${key}:title`] ?? suggested.title,
    text: texts[`${key}:text`] ?? suggested.text,
    sub: texts[`${key}:sub`] ?? suggested.sub,
    suggested,
  })
  const page = (p: Omit<AlbumPage, 'title' | 'text' | 'sub' | 'suggested' | 'doodles' | 'captions'> & { suggested: AlbumPage['suggested'] }): AlbumPage => ({
    ...p,
    ...resolve(p.key, p.suggested),
    captions: captionsOf(p.photos),
    doodles: doodlesFor(p.key, p.template, p.photos.map((x) => x.w / x.h)),
  })

  // Portada: la foto elegida o una favorita apaisada; si se prefiere, ilustrada.
  const coverPhoto = album.coverStyle === 'illustrated' ? null : (album.coverFileId && byId.get(album.coverFileId)) || pickCover(selected)
  all.push(
    page({
      key: 'cover',
      template: 'cover',
      alternatives: [],
      paper: 'sage',
      photos: coverPhoto ? [coverPhoto] : [],
      label: 'Portada',
      suggested: { title: input.name, sub: album.title },
      removable: false,
      editable: { title: true, sub: true },
    }),
  )

  const openingKey = kind === 'year' ? (album.recommended === 'year:0' ? 'year0' : 'year') : kind
  all.push(
    page({
      key: 'opening',
      template: 'opening',
      alternatives: [],
      paper: 'paper',
      photos: [],
      label: 'Apertura',
      suggested: { text: phrase(OPENING_PHRASES[openingKey] ?? OPENING_PHRASES.custom, sex), sub: album.recommended === 'year:0' ? `Llegaste el ${formatLongDate(birth)}${input.birthTime ? `, a ${theHour(input.birthTime)}` : ''}` : rangeLabel(album.from, album.to) },
      removable: true,
      editable: { text: true, sub: true },
    }),
  )

  // Sus meses (o semanas, o días).
  const sections = sectionsOf(birth, selected, grouping)
  const overflow: PoolPhoto[] = []
  sections.forEach((s, si) => {
    let photos = s.photos
    if (kind === 'year' && photos.length > YEAR_CAP) {
      overflow.push(...photos.slice(YEAR_CAP))
      photos = photos.slice(0, YEAR_CAP)
    }
    const chunks = chunk(photos, PER_PAGE)
    chunks.forEach((ps, ci) => {
      const key = ci === 0 ? s.key : `${s.key}.${ci + 1}`
      const alternatives = templatesFor(ps.length)
      const chosen = album.variants?.[key]
      const variety = alternatives[(si + ci) % 2 === 1 && ps.length > 1 ? 1 : 0]
      const template = chosen && alternatives.includes(chosen as TemplateId) ? (chosen as TemplateId) : variety
      const monthly = s.month != null ? input.entries.find((e): e is Entry<'monthly'> => e.type === 'monthly' && e.data.month === s.month && !memoryFields(e).private) : undefined
      const own = monthly?.data.text?.trim()
      const suggestedText = ci > 0 ? undefined : own && own.length <= 120 ? own : sectionPhrase(s, si, sex)
      all.push(
        page({
          key,
          template,
          alternatives,
          paper: template === 'four' ? 'sage' : PAPER_RHYTHM[(si + ci) % PAPER_RHYTHM.length],
          photos: assign(template, ps),
          label: ci === 0 ? s.title : `${s.title} (${ci + 1})`,
          suggested: { title: s.title, text: suggestedText },
          tag: ci === 0 && album.measures && s.month != null ? measureTag(input.measures, birth, s.month) : undefined,
          removable: true,
          editable: { title: true, text: ci === 0 },
        }),
      )
    })
  })

  // Su primer mes, día a día (P-04): en el álbum de su primer año y en el de recién nacida, detrás
  // de su primer mes (o de la apertura, si su primer mes no tiene fotos elegidas).
  const dailies = (input.dailies ?? []).filter((p) => inRange(p, album.from, album.to))
  if ((kind === 'year' || kind === 'newborn') && dailies.length >= DAILY_MIN) {
    const daily = page({
      key: 'daily',
      template: 'daily',
      alternatives: [],
      paper: 'sand',
      photos: dailies,
      days: dailies.map((p) => p.day!),
      label: DAILY_TITLE,
      suggested: { title: DAILY_TITLE },
      removable: true,
      editable: { title: true },
    })
    const lastFirstMonth = kind === 'year' ? all.map((p) => p.key.split('.')[0]).lastIndexOf('m0') : -1
    all.splice(lastFirstMonth >= 0 ? lastFirstMonth + 1 : kind === 'year' ? 2 : all.length, 0, daily)
  }

  // Lo que fue aprendiendo (D56; antes «Sus primeras veces»): los hitos del periodo, con su edad.
  const milestones = input.entries
    .filter((e): e is Entry<'milestone'> => e.type === 'milestone' && !!e.date && e.date >= album.from && e.date <= album.to && !memoryFields(e).private)
    .sort((a, b) => a.date!.localeCompare(b.date!))
  if (milestones.length >= 3 && grouping === 'month') {
    const photo = input.pool.find((p) => p.kind === 'milestone' && inRange(p, album.from, album.to)) ?? selected.find((p) => p.favorite) ?? selected[0]
    all.push(
      page({
        key: 'firsts',
        template: 'firsts',
        alternatives: [],
        paper: 'sage',
        photos: photo ? [photo] : [],
        label: FIRSTS_TITLE,
        suggested: { title: FIRSTS_TITLE },
        firsts: milestones.slice(0, 7).map((m) => ({ title: m.data.title, age: ageWhen(birth, m.date!), suggestionId: m.data.suggestionId })),
        removable: true,
        editable: { title: true },
      }),
    )
  }

  // Lo que no cabe en su mes.
  chunk(overflow, 3).forEach((ps, i) => {
    const key = i === 0 ? 'more' : `more.${i + 1}`
    const title = ps.every((p) => p.favorite) ? FAVORITES_TITLE : MORE_TITLE
    all.push(page({ key, template: 'more', alternatives: [], paper: i % 2 ? 'peach' : 'paper', photos: ps, label: title, suggested: { title }, removable: true, editable: { title: true } }))
  })

  // Cartas abiertas.
  if (album.letters) {
    const letterPhotos = new Map((input.letterPhotos ?? []).map((p) => [p.fileId, p]))
    const letters = input.entries
      .filter((e): e is Entry<'note'> => isLetter(e) && !!e.date && e.date >= album.from && e.date <= album.to && !isSealed(e, input.today) && !memoryFields(e).private)
      .sort((a, b) => a.date!.localeCompare(b.date!))
    for (const l of letters) {
      const ph = l.data.files.map((id) => letterPhotos.get(id)).find(Boolean)
      all.push(page({ key: `l:${l.id}`, template: 'letter', alternatives: [], paper: 'sage', photos: ph ? [ph] : [], label: l.data.title || 'Carta', suggested: {}, letter: l, removable: true, editable: {} }))
    }
  }

  const hiddenKeys = new Set(album.hidden ?? [])
  const pages = all.filter((p) => !p.removable || !hiddenKeys.has(p.key))
  const hidden = all.filter((p) => p.removable && hiddenKeys.has(p.key))

  // Contraportada y, si hace falta, una página de cierre: las imprentas piden un número par.
  const back = album.backFileId === null ? null : (album.backFileId && byId.get(album.backFileId)) || pickBack(selected, coverPhoto)
  const backPage = page({ key: 'back', template: 'back', alternatives: [], paper: 'sage', photos: back ? [back] : [], label: 'Contraportada', suggested: { text: BACK_PHRASE }, removable: false, editable: { text: true } })
  if ((pages.length + 1) % 2 === 1) pages.push(page({ key: 'closing', template: 'closing', alternatives: [], paper: 'peach', photos: [], label: 'Cierre', suggested: { text: CLOSING_PHRASE }, removable: false, editable: { text: true } }))
  pages.push(backPage)

  return { pages, hidden, overflow: overflow.length, photoCount: selected.length }
}

function chunk<T>(list: T[], size: number): T[][] {
  if (!list.length) return []
  const n = Math.ceil(list.length / size)
  const base = Math.floor(list.length / n)
  let extra = list.length % n
  const out: T[][] = []
  let i = 0
  for (let k = 0; k < n; k++) {
    const len = base + (extra-- > 0 ? 1 : 0)
    out.push(list.slice(i, i + len))
    i += len
  }
  return out
}

/** La grande va al hueco grande; el resto, cada una al hueco que mejor encaja con su forma. */
export function assign(t: TemplateId, photos: PoolPhoto[]): PoolPhoto[] {
  if (photos.length <= 1) return photos
  const slots = geometry(t, photos.map((p) => p.w / p.h)).slots
  const [hero, ...rest] = photos
  const freeSlots = slots.slice(1, photos.length).map((s, i) => ({ i: i + 1, a: innerBox(s).w / innerBox(s).h }))
  const bySlot = [...freeSlots].sort((a, b) => b.a - a.a)
  const byPhoto = [...rest].sort((a, b) => b.w / b.h - a.w / a.h)
  const out: PoolPhoto[] = [hero]
  bySlot.forEach((s, k) => (out[s.i] = byPhoto[k]))
  return out
}

function pickCover(selected: PoolPhoto[]): PoolPhoto | null {
  const wide = (p: PoolPhoto) => p.w / p.h >= 0.95
  const rev = [...selected].reverse()
  return rev.find((p) => p.favorite && wide(p)) ?? rev.find((p) => p.favorite) ?? rev.find((p) => p.kind === 'monthly') ?? selected[0] ?? null
}

function pickBack(selected: PoolPhoto[], cover: PoolPhoto | null): PoolPhoto | null {
  const candidates = [...selected].reverse().filter((p) => p !== cover)
  return candidates.find((p) => p.favorite && p.w >= p.h) ?? candidates.find((p) => p.w > p.h) ?? null
}

function sectionPhrase(s: Section, index: number, sex: 'f' | 'm' | null | undefined): string {
  if (s.month != null) return phrase(s.month < MONTH_PHRASES.length ? MONTH_PHRASES[s.month] : LATER_PHRASES[(s.month - MONTH_PHRASES.length) % LATER_PHRASES.length], sex)
  return phrase(DAY_PHRASES[index % DAY_PHRASES.length], sex)
}

/** «6,2 kg · 62 cm»: la última medida de ese mes. */
export function measureTag(measures: Entry<'measurement'>[], birth: IsoDate, month: number): string | undefined {
  const r = monthRange(birth, month)
  const m = measures.filter((x) => x.date && x.date >= r.from && x.date <= r.to && (x.data.weightKg != null || x.data.lengthCm != null)).sort((a, b) => a.date!.localeCompare(b.date!)).pop()
  if (!m) return undefined
  const parts: string[] = []
  if (m.data.weightKg != null) parts.push(`${m.data.weightKg.toFixed(1).replace('.', ',')} kg`)
  if (m.data.lengthCm != null) parts.push(`${String(Math.round(m.data.lengthCm * 10) / 10).replace('.', ',')} cm`)
  return parts.join(' · ')
}

/** «A las 6 semanas», «A los 4 meses», «A los 2 años y 3 meses». */
export function ageWhen(birth: IsoDate, date: IsoDate): string {
  const a = ageAt(birth, date)
  if (a.days < 0) return ''
  if (a.days < 14) return a.days === 1 ? 'Con 1 día' : `Con ${a.days} días`
  if (a.months < 2) return `A las ${a.weeks} semanas`
  if (a.months < 24) return `A los ${a.months} meses`
  const r = a.months % 12
  return r ? `A los ${a.years} años y ${r} ${r === 1 ? 'mes' : 'meses'}` : `A los ${a.years} años`
}

/** «Del 21 de junio al 22 de septiembre de 2027». */
export function rangeLabel(from: IsoDate, to: IsoDate): string {
  if (!from || !to) return ''
  const a = parseDate(from)
  const b = parseDate(to)
  if (from === to) return formatLongDate(from)
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return `Del ${a.getDate()} al ${formatLongDate(to)}`
  if (a.getFullYear() === b.getFullYear()) return `Del ${a.getDate()} de ${MONTHS[a.getMonth()]} al ${formatLongDate(to)}`
  return `Del ${formatLongDate(from)} al ${formatLongDate(to)}`
}

/** Al cambiar las fotos elegidas: se conservan el orden de las que siguen y se añaden las nuevas. */
export function mergeSelection(prev: string[], next: Set<string>): string[] {
  const kept = prev.filter((id) => next.has(id))
  const added = [...next].filter((id) => !prev.includes(id))
  return [...kept, ...added]
}

/** Cambia una foto por otra en el mismo sitio. */
export function replaceInSelection(selection: string[], from: string, to: string): string[] {
  if (selection.includes(to)) return selection.map((id) => (id === from ? to : id === to ? from : id))
  return selection.map((id) => (id === from ? to : id))
}
