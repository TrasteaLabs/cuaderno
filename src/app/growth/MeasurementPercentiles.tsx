import { useChild } from '../child'
import { assess, formatPercentile, INDICATORS, bmi, type Indicator } from '../../domain/growth'
import type { Entry } from '../../domain/types'

/** Percentiles OMS de una medida, en lenguaje neutro (referencia, no valoración). */
export function MeasurementPercentiles({ m }: { m: Entry<'measurement'> }) {
  const child = useChild()
  if (!m.date) return null
  const values: [Indicator, number | null | undefined][] = [
    ['weight', m.data.weightKg],
    ['length', m.data.lengthCm],
    ['head', m.data.headCm],
  ]
  if (m.data.weightKg && m.data.lengthCm) values.push(['bmi', bmi(m.data.weightKg, m.data.lengthCm)])
  const rows = values
    .filter(([, v]) => v != null)
    .map(([ind, v]) => ({ ind, v: v!, a: assess(ind, child.data.birthDate, m.date!, v!, child.data.sex) }))
    .filter((r) => r.a)
  if (!rows.length) return null
  return (
    <div className="pctl">
      {rows.map((r) => (
        <div key={r.ind} className="pctl__row">
          <span className="pctl__label">{INDICATORS[r.ind].label}</span>
          <span className="pctl__bar" aria-hidden>
            <span className="pctl__dot" style={{ left: `${Math.min(99, Math.max(1, r.a!.percentile))}%` }} />
          </span>
          <span className="pctl__value">{formatPercentile(r.a!.percentile)}</span>
        </div>
      ))}
      <p className="pctl__note">Referencia de población (OMS), no una valoración: la interpreta vuestro pediatra.</p>
    </div>
  )
}
