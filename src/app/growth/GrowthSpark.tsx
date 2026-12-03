import { CURVE_PERCENTILES, curve, MAX_MONTHS, type Indicator, type Sex } from '../../domain/growth'
import type { GrowthPoint } from './GrowthChart'

// 72 y no 96 (015): con 96, a 375 px las medidas de al lado se partían en tres líneas.
const W = 72
const H = 40
/** Que el punto de la última medida no se corte en el borde. */
const PAD = 3
/** Los mismos tramos de edad que la gráfica grande: la curvita es esa gráfica en pequeño. */
const X_RANGES = [3, 6, 12, 24, 36, 60]

/**
 * La curva en miniatura (72 × 40) de la fila de Crecimiento: la banda P3–P97 de la OMS en gris suave y sus
 * medidas encima (la línea y la última, en punto), sin ejes ni textos. Decorativa: `aria-hidden`; los
 * números están en el texto de la fila y en la gráfica grande. Pasados los 5 años, donde acaban las curvas de
 * la OMS, no se pinta: su última medida caería fuera. Sin sexo (016), sin banda: solo sus medidas. Estilos en expediente.css.
 */
export function GrowthSpark({ indicator, sex, points }: { indicator: Indicator; sex: Sex | undefined; points: GrowthPoint[] }) {
  const sorted = [...points].sort((a, b) => a.months - b.months)
  if ((sorted.at(-1)?.months ?? 0) > MAX_MONTHS) return null
  const xMax = X_RANGES.find((r) => r >= (sorted.at(-1)?.months ?? 0) + 0.5) ?? 60
  // Dos curvas de 25 puntos: no hace falta guardarlas entre pintadas.
  const [lo, hi] = [CURVE_PERCENTILES[0], CURVE_PERCENTILES[CURVE_PERCENTILES.length - 1]].map((c) => curve(indicator, sex, c.z, 0, xMax, 24))

  const values = [...lo, ...hi, ...sorted].map((p) => p.value)
  // Una sola medida y sin banda: sin rango, el punto va en medio.
  const yMin = Math.min(...values) - (lo.length ? 0 : 1)
  const yMax = Math.max(...values) + (lo.length ? 0 : 1)
  const x = (m: number) => PAD + (m / xMax) * (W - 2 * PAD)
  const y = (v: number) => PAD + (1 - (v - yMin) / (yMax - yMin)) * (H - 2 * PAD)
  const at = (p: { months: number; value: number }) => `${x(p.months).toFixed(1)},${y(p.value).toFixed(1)}`
  const band = `M${hi.map(at).join('L')}L${[...lo].reverse().map(at).join('L')}Z`
  const last = sorted.at(-1)

  return (
    <svg className="growth-spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      {lo.length > 0 && <path d={band} className="growth-spark__band" />}
      {sorted.length > 1 && <path d={`M${sorted.map(at).join('L')}`} className="growth-spark__line" />}
      {last && <circle cx={x(last.months)} cy={y(last.value)} r={2.6} className="growth-spark__dot" />}
    </svg>
  )
}
