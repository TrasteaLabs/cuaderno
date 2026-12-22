import { formatAge } from '../../domain/age'
import { diffDays, formatCompactDate, formatLongDate } from '../../domain/dates'
import { assess, formatPercentile, growthSpan, INDICATORS, whoSource, type Indicator } from '../../domain/growth'
import type { Entry } from '../../domain/types'
import type { Tool } from '.'
import { DATE_OR_AGE, EMPTY, formatNumber, targetDay, UNBORN } from './args'

/**
 * `growth`: sus medidas con el percentil de la OMS (`assess`) y la diferencia con la medida anterior, todo ya
 * calculado (H14). Con un día o una edad, la medida de ese día o la más cercana, diciendo de cuándo es. Siempre, de la
 * primera medida (la del nacimiento, si la hay) a la última: la diferencia y el rango de percentiles (`growthSpan`),
 * para que el modelo no haga cuentas (arreglos tras H31, pregunta 2). Las fechas, también como en la app.
 */

type Measured = Exclude<Indicator, 'bmi'>
const FIELD: Record<Measured, 'weightKg' | 'lengthCm' | 'headCm'> = { weight: 'weightKg', length: 'lengthCm', head: 'headCm' }
const NOTEBOOK = { kind: 'notebook' } as const
const STATUS = 'Mirando sus medidas'
/** Con los gramos que se apuntaron: «7,485 kg», no «7,49». */
const number = (ind: Indicator, v: number) => formatNumber(v, ind === 'weight' ? 3 : INDICATORS[ind].decimals)

/** Sin día ni edad, las últimas: con los años no cabrían en el tope de un resultado (y lo reciente es lo que importa). */
export const LAST_MEASUREMENTS = 8

interface GrowthArgs {
  indicator?: Measured
  date?: string
  ageDays?: number
  ageMonths?: number
}

const round1 = (n: number) => Math.round(n * 10) / 10

function valueOf(e: Entry<'measurement'>, ind: Measured): number | null {
  const v = e.data[FIELD[ind]]
  return typeof v === 'number' && v > 0 ? v : null
}

export const growthTool: Tool = {
  def: {
    name: 'growth',
    description:
      'Sus medidas (peso, longitud, perímetro craneal) con su percentil de la OMS y la diferencia con la anterior, ya calculados. Con un día o una edad, da la medida de ese día o la más cercana y su fecha. Siempre trae sinceFirst: lo que ha cambiado desde la primera medida (la del nacimiento, si atBirth) y entre qué percentiles ha estado. Copia las cifras tal cual.',
    parameters: {
      type: 'object',
      properties: {
        indicator: { type: 'string', enum: ['weight', 'length', 'head'], description: 'Solo esta medida: weight (peso), length (longitud), head (perímetro craneal)' },
        ...DATE_OR_AGE,
      },
    },
  },
  async run(raw, { store, child }) {
    const args = raw as GrowthArgs
    if (child.data.born === false) return { content: UNBORN, origin: NOTEBOOK, status: STATUS }
    const birth = child.data.birthDate
    const sex = child.data.sex
    const day = targetDay(args as Record<string, unknown>, birth)
    const indicators: Measured[] = args.indicator ? [args.indicator] : ['weight', 'length', 'head']
    const all = (await store.list<'measurement'>({ types: ['measurement'], childId: child.id, order: 'asc' })).filter((m) => m.date && indicators.some((i) => valueOf(m, i) != null))
    if (!all.length) return { content: EMPTY, origin: null, status: STATUS }

    const describe = (m: Entry<'measurement'>, exact?: boolean) => {
      const out: Record<string, unknown> = { id: m.id, date: m.date, dateLabel: formatLongDate(m.date!), age: formatAge(birth, m.date!) }
      if (exact !== undefined) out.exact = exact
      for (const ind of indicators) {
        const v = valueOf(m, ind)
        if (v == null) continue
        const { unit } = INDICATORS[ind]
        const a = assess(ind, birth, m.date!, v, sex)
        const prev = [...all].reverse().find((p) => p.date! < m.date! && valueOf(p, ind) != null)
        const item: Record<string, unknown> = { value: `${number(ind, v)} ${unit}` }
        if (a) Object.assign(item, { percentile: round1(a.percentile), percentileLabel: formatPercentile(a.percentile) })
        if (prev) {
          const d = v - valueOf(prev, ind)!
          item.change = `${d >= 0 ? '+' : '−'}${number(ind, Math.abs(d))} ${unit} desde el ${formatCompactDate(prev.date!, new Date(`${m.date}T12:00:00`))}`
        }
        out[ind] = item
      }
      return out
    }

    // De la primera medida de todas a la última, de cada indicador pedido.
    const sinceFirst: Record<string, unknown> = {}
    for (const ind of indicators) {
      const points = all.flatMap((m) => {
        const v = valueOf(m, ind)
        return v == null ? [] : [{ date: m.date!, value: v }]
      })
      const span = growthSpan(ind, birth, points, sex)
      if (!span) continue
      const { unit } = INDICATORS[ind]
      const value = (v: number) => `${number(ind, v)} ${unit}`
      sinceFirst[ind] = {
        from: { date: span.first.date, dateLabel: formatLongDate(span.first.date), value: value(span.first.value) },
        to: { date: span.last.date, dateLabel: formatLongDate(span.last.date), value: value(span.last.value) },
        atBirth: span.atBirth,
        change: `${span.change >= 0 ? '+' : '−'}${value(Math.abs(span.change))}`,
        ...(span.percentiles ? { percentileRange: `entre ${span.percentiles.min} y ${span.percentiles.max}` } : {}),
      }
    }
    // Sin sexo (016) no hay curva con la que comparar: se dice, para que no invente un percentil.
    const reference = sex === 'f' || sex === 'm' ? { percentiles: whoSource(sex) } : { percentiles: null, note: 'Sin percentiles: en su Ficha no pone si es niña o niño, y las curvas de la OMS van por sexo.' }
    if (!day) {
      const last = all.slice(-LAST_MEASUREMENTS)
      const older = all.length - last.length
      return {
        content: { measurements: last.map((m) => describe(m)), sinceFirst, ...(older ? { note: `Las ${last.length} últimas; hay ${older} más antiguas (pide un día o una edad)` } : {}), reference },
        origin: NOTEBOOK,
        status: STATUS,
      }
    }
    const best = Math.min(...all.map((m) => Math.abs(diffDays(day, m.date!))))
    const closest = all.filter((m) => Math.abs(diffDays(day, m.date!)) === best)
    const exact = best === 0
    return {
      content: {
        day,
        measurements: closest.map((m) => describe(m, exact)),
        ...(exact ? {} : { note: `No hay medida de ese día: esta es la más cercana (${closest.map((m) => formatLongDate(m.date!)).join(', ')})` }),
        sinceFirst,
        reference,
      },
      origin: NOTEBOOK,
      status: STATUS,
    }
  },
}
