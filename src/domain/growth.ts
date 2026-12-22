import whoGirls from '../content/who-girls.json'
import whoBoys from '../content/who-boys.json'
import { diffDays } from './dates'
import type { ChildData, IsoDate } from './types'

/**
 * Curvas de crecimiento de la OMS (patrones 2006) con el método LMS.
 * Calcula puntuación z y percentil de una medida. Es información de referencia, no una valoración:
 * la interpretación corresponde al pediatra.
 *
 * Hay una tabla por sexo (niñas y niños, 016). Sin sexo (`null`: no lo saben o no lo dicen) no hay curva: todo lo
 * que depende de ella da `null` o vacío, y las pantallas enseñan las medidas sin percentiles. No se mezclan las dos.
 */

export type Sex = ChildData['sex']

export type Indicator = 'weight' | 'length' | 'head' | 'bmi'
type Row = [number, number, number, number]

/** La fuente de la tabla de ese sexo; sin sexo, la de los patrones sin más. */
export function whoSource(sex: Sex | undefined): { title: string; url: string; retrievedAt: string } {
  if (sex === 'f') return whoGirls.source
  if (sex === 'm') return whoBoys.source
  return { ...whoGirls.source, title: 'OMS · Patrones de crecimiento infantil (2006)' }
}

export const INDICATORS: Record<Indicator, { label: string; unit: string; decimals: number }> = {
  weight: { label: 'Peso', unit: 'kg', decimals: 2 },
  length: { label: 'Longitud', unit: 'cm', decimals: 1 },
  head: { label: 'Perímetro craneal', unit: 'cm', decimals: 1 },
  bmi: { label: 'IMC', unit: 'kg/m²', decimals: 1 },
}

type Tables = Record<Indicator, Row[]>
const TABLES: Record<'f' | 'm', Tables> = { f: whoGirls as unknown as Tables, m: whoBoys as unknown as Tables }

/** Edad máxima cubierta por las tablas (meses). */
export const MAX_MONTHS = 60

/** Días de un mes de la OMS: el año de 365,25 días, entre doce. */
export const DAYS_PER_MONTH = 30.4375

/**
 * LMS para una edad en días, de las tablas diarias de la OMS (028). El contenido guarda solo los días que hacen falta para
 * que la recta entre dos filas no se separe de la tabla más de 0,05 puntos de percentil (`scripts/who/build_daily.py`).
 * Entre el día 730 y el 731 la OMS pasa de la longitud tumbada a la talla de pie: son dos filas seguidas.
 */
export function lmsAt(indicator: Indicator, ageDays: number, sex: Sex | undefined): { L: number; M: number; S: number } | null {
  if (ageDays < 0 || ageDays > MAX_MONTHS * DAYS_PER_MONTH || (sex !== 'f' && sex !== 'm')) return null
  const rows = TABLES[sex][indicator]
  // La primera fila de ese día o posterior; pasada la última (el 1826), la última.
  const i = rows.findIndex((r) => r[0] >= ageDays)
  if (i <= 0) return toLms(rows[i === 0 ? 0 : rows.length - 1])
  const [d0, L0, M0, S0] = rows[i - 1]
  const [d1, L1, M1, S1] = rows[i]
  const f = (ageDays - d0) / (d1 - d0)
  return { L: L0 + (L1 - L0) * f, M: M0 + (M1 - M0) * f, S: S0 + (S1 - S0) * f }
}

const toLms = ([, L, M, S]: Row) => ({ L, M, S })

/** Valor de la curva para una puntuación z dada. */
export function valueAtZ(lms: { L: number; M: number; S: number }, z: number): number {
  const { L, M, S } = lms
  if (Math.abs(L) < 1e-9) return M * Math.exp(S * z)
  return M * Math.pow(1 + L * S * z, 1 / L)
}

/**
 * Puntuación z. En peso e IMC la OMS corrige las colas más allá de ±3 DE
 * (en longitud y perímetro craneal, no).
 */
export function zScore(indicator: Indicator, ageDays: number, value: number, sex: Sex | undefined): number | null {
  const lms = lmsAt(indicator, ageDays, sex)
  if (!lms || !(value > 0)) return null
  const { L, M, S } = lms
  const z = Math.abs(L) < 1e-9 ? Math.log(value / M) / S : (Math.pow(value / M, L) - 1) / (L * S)
  if (indicator === 'length' || indicator === 'head' || Math.abs(z) <= 3) return z
  if (z > 3) {
    const sd3 = valueAtZ(lms, 3)
    const sd23 = sd3 - valueAtZ(lms, 2)
    return 3 + (value - sd3) / sd23
  }
  const sd3 = valueAtZ(lms, -3)
  const sd23 = valueAtZ(lms, -2) - sd3
  return -3 + (value - sd3) / sd23
}

/** Función de distribución normal estándar (Abramowitz-Stegun 7.1.26, error < 1,5e-7). */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2)
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2)
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2
}

/** Percentil (0–100) a partir de la puntuación z. */
export function percentileFromZ(z: number): number {
  return normalCdf(z) * 100
}

/** «P45», «<P1», «>P99»: siempre con la P mayúscula, como en las curvas y en las hojas de las revisiones. */
export function formatPercentile(p: number): string {
  if (p < 1) return '<P1'
  if (p > 99) return '>P99'
  return `P${Math.round(p)}`
}

export interface Assessment {
  z: number
  percentile: number
}

export function assess(indicator: Indicator, birth: IsoDate, date: IsoDate, value: number, sex: Sex | undefined): Assessment | null {
  const z = zScore(indicator, diffDays(birth, date), value, sex)
  return z == null ? null : { z, percentile: percentileFromZ(z) }
}

export interface GrowthSpan {
  first: { date: IsoDate; value: number }
  last: { date: IsoDate; value: number }
  /** El último menos el primero, en la unidad de la medida. */
  change: number
  /** Si la primera medida es del día que nació. */
  atBirth: boolean
  /** El percentil más bajo y el más alto de todas las medidas (de `assess`), o `null` si ninguna tiene curva. */
  percentiles: { min: string; max: string } | null
}

/**
 * De la primera medida a la última de un indicador (005, arreglos tras H31): la diferencia y el rango de percentiles,
 * para que el asistente no haga la cuenta (H14). Con menos de dos medidas, `null`.
 */
export function growthSpan(indicator: Indicator, birth: IsoDate, points: { date: IsoDate; value: number }[], sex: Sex | undefined): GrowthSpan | null {
  if (points.length < 2) return null
  const sorted = [...points].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const ps = sorted.map((p) => assess(indicator, birth, p.date, p.value, sex)?.percentile).filter((p): p is number => p != null)
  return {
    first: { date: first.date, value: first.value },
    last: { date: last.date, value: last.value },
    change: last.value - first.value,
    atBirth: first.date === birth,
    percentiles: ps.length ? { min: formatPercentile(Math.min(...ps)), max: formatPercentile(Math.max(...ps)) } : null,
  }
}

export function bmi(weightKg: number, lengthCm: number): number {
  const m = lengthCm / 100
  return weightKg / (m * m)
}

/** Percentiles que se dibujan como bandas en las gráficas (z de cada uno). */
export const CURVE_PERCENTILES = [
  { p: 3, z: -1.880794 },
  { p: 15, z: -1.036433 },
  { p: 50, z: 0 },
  { p: 85, z: 1.036433 },
  { p: 97, z: 1.880794 },
]

/** Puntos de una curva de percentil entre dos edades (en meses), para dibujar. */
export function curve(indicator: Indicator, sex: Sex | undefined, z: number, fromMonths: number, toMonths: number, steps = 60): { months: number; value: number }[] {
  const out: { months: number; value: number }[] = []
  for (let i = 0; i <= steps; i++) {
    const months = fromMonths + ((toMonths - fromMonths) * i) / steps
    const lms = lmsAt(indicator, months * DAYS_PER_MONTH, sex)
    if (lms) out.push({ months, value: valueAtZ(lms, z) })
  }
  return out
}
