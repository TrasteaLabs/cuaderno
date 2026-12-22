import { formatAge } from './age'
import { diffDays, formatShortDate } from './dates'
import { ALLERGENS, CATALOG, foodHistories, isNoticed } from './food'
import { assess } from './growth'
import { formatMeasure, REACTION_LABEL } from './labels'
import { isRecorded, mean, statsRange } from './sleepTrends'
import { doseStates, outsidePlan, planForChild, type DoseState } from './vaccines'
import type { Entry, IsoDate } from './types'

/**
 * El resumen para el pediatra (006, H16–H18, D95): el periodo y los cinco apartados, calculados por la app con las
 * mismas funciones que sus pantallas (Crecimiento `assess`, Vacunas `doseStates`, Sueño `statsRange`, Alimentación
 * `foodHistories`), así que cada cifra coincide con la de su pantalla. No valora nada (C6): cifras, fechas, referencias
 * y lo apuntado tal cual. No lleva números de la Ficha ni fotos: no hay campos para ellos. No se guarda como registro.
 */

export interface SummaryInput {
  child: Entry<'child'>
  from: IsoDate
  to: IsoDate
  measurements: Entry<'measurement'>[]
  vaccines: Entry<'vaccine'>[]
  sleeps: Entry<'sleep'>[]
  foodTries: Entry<'food_try'>[]
  questions: Entry<'question'>[]
  now: Date
}
export interface SummaryGrowthRow {
  indicator: 'weight' | 'length' | 'head'
  date: IsoDate
  value: number
  percentile: number | null
  diff: number | null
  diffFrom: IsoDate | null
}
export interface PediatricianSummary {
  from: IsoDate
  to: IsoDate
  days: number
  growth: SummaryGrowthRow[]
  vaccines: { given: { date: IsoDate; names: string[] }[]; next: { date: IsoDate; names: string[] }[]; source: string }
  sleep: { hoursPerDay: number; napsPerDay: number; /** Null si nunca se apuntan: no se sabe si no hubo. */ wakesPerNight: number | null; days: number } | { few: true; days: number }
  foods: { date: IsoDate; name: string; allergen: string | null; reaction: string | null }[]
  doubts: { id: string; question: string }[]
  empty: boolean
}

/** Con menos días enteros de sueño apuntados, «pocos datos» (H18). */
export const MIN_SLEEP_DAYS = 3
/** Las visitas que abren el periodo por defecto (H17). */
const PERIOD_KINDS = new Set(['revision', 'consulta'])
/** Las siguientes vacunas: los grupos de fecha del calendario sin poner que se enseñan. */
const NEXT_GROUPS = 2

const ISO = /^\d{4}-\d{2}-\d{2}$/

/**
 * El inicio por defecto: la última visita pasada (antes de hoy: la de hoy es la que se prepara) de tipo revisión o
 * consulta; sin ninguna, el nacimiento.
 */
export function defaultPeriodStart(visits: Entry<'health'>[], birth: IsoDate, today: IsoDate): { from: IsoDate; visit: Entry<'health'> | null } {
  const past = visits
    .filter((v) => !v.deletedAt && v.date && v.date < today && v.date >= birth && PERIOD_KINDS.has(v.data.kind))
    .sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : (a.time ?? '').localeCompare(b.time ?? '')))
  const visit = past.at(-1) ?? null
  return visit ? { from: visit.date!, visit } : { from: birth, visit: null }
}

/** Una fecha de inicio elegida a mano, entre el nacimiento y hoy (lo que no es una fecha, el nacimiento). */
export function clampPeriodStart(date: string, birth: IsoDate, today: IsoDate): IsoDate {
  if (!ISO.test(date)) return birth
  if (date < birth) return birth
  if (date > today) return today
  return date as IsoDate
}

type Measured = SummaryGrowthRow['indicator']
const FIELD: Record<Measured, 'weightKg' | 'lengthCm' | 'headCm'> = { weight: 'weightKg', length: 'lengthCm', head: 'headCm' }

function valueOf(m: Entry<'measurement'>, ind: Measured): number | null {
  const v = m.data[FIELD[ind]]
  return typeof v === 'number' && v > 0 ? v : null
}

/** La última medida del periodo de cada indicador, con su percentil y la diferencia con la del inicio (diseño §17). */
function growthRows(input: SummaryInput): SummaryGrowthRow[] {
  const birth = input.child.data.birthDate
  const sorted = input.measurements.filter((m) => !m.deletedAt && m.date && m.date >= birth && m.date <= input.to).sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : 0))
  const rows: SummaryGrowthRow[] = []
  for (const ind of ['weight', 'length', 'head'] as const) {
    const withValue = sorted.filter((m) => valueOf(m, ind) != null)
    const inPeriod = withValue.filter((m) => m.date! >= input.from)
    const last = inPeriod.at(-1)
    if (!last) continue
    // La base: la última en o antes del inicio; sin ella, la primera del periodo.
    const base = withValue.filter((m) => m.date! <= input.from).at(-1) ?? inPeriod[0]
    const value = valueOf(last, ind)!
    const same = base === last
    rows.push({
      indicator: ind,
      date: last.date!,
      value,
      percentile: assess(ind, birth, last.date!, value, input.child.data.sex)?.percentile ?? null,
      diff: same ? null : value - valueOf(base, ind)!,
      diffFrom: same ? null : base.date!,
    })
  }
  return rows
}

function byDate(states: DoseState[], dateOf: (s: DoseState) => IsoDate): { date: IsoDate; names: string[] }[] {
  const map = new Map<IsoDate, string[]>()
  for (const s of states) {
    const d = dateOf(s)
    const names = map.get(d) ?? []
    if (!names.includes(s.dose.name)) names.push(s.dose.name)
    map.set(d, names)
  }
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, names]) => ({ date, names }))
}

/** Puestas en el periodo y las siguientes de su calendario (el de su comunidad, D104), con `doseStates` como en Vacunas. */
function vaccineRows(input: SummaryInput): PediatricianSummary['vaccines'] {
  const plan = planForChild(input.child)
  const given = input.vaccines.filter((v) => !v.deletedAt)
  const states = doseStates(plan, input.child.data.birthDate, input.to, given)
  const put = states.filter((s) => s.status === 'puesta' && s.given?.date && s.given.date >= input.from && s.given.date <= input.to)
  const putRows = byDate(put, (s) => s.given!.date!)
  // Lo puesto que su calendario no tiene para él (otra comunidad, otra cohorte; como «Fuera de este calendario» en
  // Vacunas) y lo apuntado sin dosis (una privada), con su nombre.
  const inPeriod = (v: Entry<'vaccine'>) => !!v.date && v.date >= input.from && v.date <= input.to
  const extra = [
    ...outsidePlan(plan, input.child.data.birthDate, given).filter((o) => inPeriod(o.given)).map((o) => ({ date: o.given.date!, name: o.name })),
    ...given.filter((v) => inPeriod(v) && v.data.doseIds.length === 0).map((v) => ({ date: v.date!, name: v.data.name?.trim() ?? '' })),
  ]
  for (const { date, name } of extra) {
    if (!name) continue
    const row = putRows.find((r) => r.date === date)
    if (row) row.names.push(name)
    else putRows.push({ date, names: [name] })
  }
  putRows.sort((a, b) => (a.date < b.date ? -1 : 1))
  const open = states.filter((s) => s.status !== 'puesta' && !s.dose.seasonal && !s.dose.optional)
  return { given: putRows, next: byDate(open, (s) => s.dueDate).slice(0, NEXT_GROUPS), source: plan.title }
}

/** Las medias del sueño con `statsRange`, solo con los días enteros apuntados (los que cuentan en Sueño). */
function sleepRow(input: SummaryInput): PediatricianSummary['sleep'] {
  const days = statsRange(input.sleeps.filter((s) => !s.deletedAt), input.from, input.to, input.child.data.birthDate, input.now)
  const counted = days.filter((d) => d.totalSleep != null).length
  if (counted < MIN_SLEEP_DAYS) return { few: true, days: counted }
  return {
    hoursPerDay: mean(days.map((d) => d.totalSleep))! / 60,
    napsPerDay: mean(days.map((d) => d.napCount)) ?? 0,
    wakesPerNight: isRecorded(days, 'wakes') ? mean(days.map((d) => d.nightWakes)) : null,
    days: counted,
  }
}

const allergenOf = (foodId: string): string | null => {
  const food = CATALOG.find((f) => f.id === foodId)
  const names = (food?.allergens ?? []).map((a) => ALLERGENS.find((x) => x.id === a)?.name.split(' (')[0] ?? a)
  return names.length ? names.join(', ') : null
}

/** Los alimentos probados por primera vez en el periodo (`foodHistories`), con la reacción de esa vez tal como se apuntó. */
function foodRows(input: SummaryInput): PediatricianSummary['foods'] {
  const tries = input.foodTries.filter((t) => !t.deletedAt && t.date)
  return [...foodHistories(tries).values()]
    .filter((h) => h.first && h.first >= input.from && h.first <= input.to)
    .map((h) => {
      const first = h.tries[0]
      // La reacción de la primera vez, salvo que más tarde se notara algo: entonces, la primera en que se notó (una reacción
      // apuntada siempre llega al pediatra, como la marca la pantalla de Alimentación). Si la primera vez no se anotó
      // nada, la primera que se anotó.
      const noticed = h.tries.find((t) => isNoticed(t.data.reaction) || t.data.reaction === 'diagnosticada')
      const noted = (isNoticed(first.data.reaction) || first.data.reaction === 'diagnosticada' ? first : noticed) ?? (first.data.reaction ? first : h.tries.find((t) => t.data.reaction)) ?? first
      const label = noted.data.reaction ? REACTION_LABEL[noted.data.reaction] : null
      const text = noted.data.text?.trim()
      return { date: h.first!, name: h.foodName, allergen: allergenOf(first.data.foodId ?? ''), reaction: label && text ? `${label}: ${text}` : (label ?? (text || null)) }
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name, 'es')))
}

export const MEASURE_NAME: Record<Measured, string> = { weight: 'Peso', length: 'Longitud', head: 'Perímetro craneal' }
export const DECIMALS: Record<Measured, number> = { weight: 2, length: 1, head: 1 }
export const UNIT: Record<Measured, string> = { weight: 'kg', length: 'cm', head: 'cm' }
/** La última línea del texto que se comparte (diseño §20). */
export const SUMMARY_SIGNATURE = 'Hecho con Cuaderno desde el móvil de la familia.'
/** La marca del párrafo de la IA en lo que se enseña y se comparte (diseño §19). */
export const DRAFT_MARK = 'Redactado por IA y revisado por nosotros'

/** Lo escrito por la familia en una sola línea (una duda con saltos no parte el texto). */
const oneLine = (t: string) => t.replace(/\s+/g, ' ').trim()
export const fixed = (v: number, d: number) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
const upTo = (v: number, d: number) => v.toLocaleString('es-ES', { maximumFractionDigits: d })
export const percentileText = (p: number) => (p < 1 ? 'por debajo del percentil 1' : p > 99 ? 'por encima del percentil 99' : `percentil ${Math.round(p)}`)
function hoursText(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  const h = Math.floor(m / 60)
  const r = m % 60
  return h === 0 ? `${r} min` : r === 0 ? `${h} h` : `${h} h ${r} min`
}

/** Las fechas del resumen: sin año si son del año del final del periodo (`d`), con él si no, y la larga (`full`). */
export function summaryDays(to: IsoDate): { d: (iso: IsoDate) => string; full: (iso: IsoDate) => string } {
  const year = to.slice(0, 4)
  const full = (iso: IsoDate) => formatShortDate(iso).replace(/ (\d{4})$/, ' de $1')
  const d = (iso: IsoDate) => (iso.slice(0, 4) === year ? formatShortDate(iso).replace(/ \d{4}$/, '') : full(iso))
  return { d, full }
}

/**
 * El texto plano que se comparte (006 P7, H20; el panel de la maqueta `pediatra.html`): el nombre y la edad, el periodo,
 * el párrafo de la IA si lo hay (con su marca) y los cinco apartados con sus cifras y referencias, sin valorar y acabado
 * en `SUMMARY_SIGNATURE`. Solo lee el resumen y el nombre, la fecha de nacimiento y la edad: ni números de la Ficha
 * (no hay campos para ellos) ni fotos ni nombres de fichero. Las fechas van sin año si son del año del final del periodo.
 * Un apartado vacío dice que no hay nada, salvo las dudas, que sin ninguna marcada no salen. No se guarda.
 */
export function summaryText(s: PediatricianSummary, child: Entry<'child'>, opts: { visitTitle?: string; draft?: string } = {}): string {
  const { d, full } = summaryDays(s.to)
  const since = `desde el ${d(s.from)}`
  const name = child.data.name?.trim() || 'Su resumen'
  const lines: string[] = [
    `${name} · ${formatAge(child.data.birthDate, s.to)} (nació el ${full(child.data.birthDate)})`,
    `Para el pediatra${opts.visitTitle?.trim() ? ` (${oneLine(opts.visitTitle)})` : ''} · ${since} hasta el ${full(s.to)}`,
  ]
  // El párrafo es de la familia tras editarlo: sin líneas en blanco, que partirían el texto en apartados (`ShowCover`).
  const draft = opts.draft?.replace(/\s*\n\s*/g, '\n').trim()
  if (draft) lines.push('', draft, `(${DRAFT_MARK})`)

  lines.push('', 'Medidas')
  if (!s.growth.length) lines.push(`No hay medidas apuntadas ${since}.`)
  for (const g of s.growth) {
    const unit = UNIT[g.indicator]
    const ref = [d(g.date), g.percentile != null ? percentileText(g.percentile) : null].filter(Boolean).join(' · ')
    const diff = g.diff != null && g.diffFrom ? `; ${g.diff >= 0 ? '+' : '−'}${formatMeasure(g.indicator, Math.abs(g.diff))} ${unit} desde el ${d(g.diffFrom)} (${formatMeasure(g.indicator, g.value - g.diff)} ${unit})` : ''
    lines.push(`- ${MEASURE_NAME[g.indicator]}: ${formatMeasure(g.indicator, g.value)} ${unit} (${ref})${diff}`)
  }
  if (s.growth.some((g) => g.percentile != null)) lines.push('  Percentiles de la OMS.')

  lines.push('', 'Vacunas')
  if (!s.vaccines.given.length) lines.push(`Ninguna puesta ${since}.`)
  for (const v of s.vaccines.given) lines.push(`- ${v.names.join(', ')}: ${d(v.date)}`)
  for (const v of s.vaccines.next) lines.push(`- Siguientes: ${v.names.join(', ')}, ${v.date <= s.to ? `sin apuntar desde el ${d(v.date)}` : `a partir del ${d(v.date)}`}`)
  if (s.vaccines.next.length) lines.push(`  ${/[.!?]$/.test(s.vaccines.source) ? s.vaccines.source : `${s.vaccines.source}.`}`)

  const sl = s.sleep
  if ('few' in sl) {
    lines.push('', 'Sueño')
    lines.push(sl.days === 0 ? `No hay sueño apuntado ${since}.` : `Pocos datos: solo ${sl.days} ${sl.days === 1 ? 'día' : 'días'} con el sueño apuntado ${since} (hacen falta ${MIN_SLEEP_DAYS}).`)
  } else {
    lines.push('', `Sueño, de media (${sl.days} días apuntados)`)
    lines.push(`- ${hoursText(sl.hoursPerDay * 60)} de sueño al día`, `- ${upTo(sl.napsPerDay, 1)} ${upTo(sl.napsPerDay, 1) === '1' ? 'siesta' : 'siestas'} al día`)
    if (sl.wakesPerNight != null) lines.push(`- ${upTo(sl.wakesPerNight, 1)} ${upTo(sl.wakesPerNight, 1) === '1' ? 'despertar' : 'despertares'} por noche`)
  }

  lines.push('', 'Alimentos nuevos')
  if (!s.foods.length) lines.push(`Ningún alimento nuevo apuntado ${since}.`)
  for (const f of s.foods) lines.push(`- ${f.name}: ${d(f.date)}${f.allergen ? ` · alérgeno: ${f.allergen.toLowerCase()}` : ''}${f.reaction ? `. ${f.reaction}` : ''}`)

  if (s.doubts.length) {
    lines.push('', 'Dudas')
    for (const q of s.doubts) lines.push(`- ${oneLine(q.question)}`)
  }
  lines.push('', SUMMARY_SIGNATURE)
  return lines.join('\n')
}

export function buildSummary(input: SummaryInput): PediatricianSummary {
  const growth = growthRows(input)
  const vaccines = vaccineRows(input)
  const sleep = sleepRow(input)
  const foods = foodRows(input)
  const doubts = input.questions.filter((q) => !q.deletedAt && q.data.forPediatrician === true).map((q) => ({ id: q.id, question: String(q.data.question ?? '') }))
  const empty = !growth.length && !vaccines.given.length && sleep.days === 0 && !foods.length && !doubts.length
  return { from: input.from, to: input.to, days: Math.max(0, diffDays(input.from, input.to)), growth, vaccines, sleep, foods, doubts, empty }
}
