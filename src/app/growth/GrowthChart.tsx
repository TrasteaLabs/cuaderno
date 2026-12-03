import { useEffect, useMemo, useRef, useState } from 'react'
import { CURVE_PERCENTILES, curve, INDICATORS, formatPercentile, type Indicator, type Sex } from '../../domain/growth'
import { formatShortDate } from '../../domain/dates'
import { useFresh } from '../../ui/fresh'

export interface GrowthPoint {
  id: string
  months: number
  value: number
  date: string
  percentile: number | null
}

const H = 300
const PAD = { top: 14, right: 40, bottom: 34, left: 40 }
const X_RANGES = [3, 6, 12, 24, 36, 60]

function niceStep(span: number, target = 5): number {
  const raw = span / target
  const mag = 10 ** Math.floor(Math.log10(raw))
  const n = raw / mag
  return (n >= 5 ? 5 : n >= 2 ? 2 : 1) * mag
}

/**
 * Curva de crecimiento: bandas de percentiles OMS (referencia, tono neutro) y sus medidas
 * (la única serie con color). Tocar un punto muestra su detalle. Sin sexo (016) no hay curvas: solo sus medidas.
 */
export function GrowthChart({ indicator, sex, points, onSelect }: { indicator: Indicator; sex: Sex | undefined; points: GrowthPoint[]; onSelect?: (id: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const maxAge = Math.max(0, ...points.map((p) => p.months))
  const xMax = X_RANGES.find((r) => r >= maxAge + 0.5) ?? 60

  const curves = useMemo(() => CURVE_PERCENTILES.map((c) => ({ ...c, pts: curve(indicator, sex, c.z, 0, xMax, 80) })), [indicator, sex, xMax])
  const withCurves = curves.every((c) => c.pts.length > 0)

  const allValues = [...curves.flatMap((c) => c.pts.map((p) => p.value)), ...points.map((p) => p.value)]
  // Con una sola medida y sin curvas no hay rango: se le da uno alrededor de ella.
  const yStep = niceStep(Math.max(...allValues) - Math.min(...allValues) || Math.max(...allValues) * 0.2 || 1)
  const yMin = Math.floor(Math.min(...allValues) / yStep) * yStep
  const yMax = Math.ceil(Math.max(...allValues) / yStep) * yStep

  const iw = width - PAD.left - PAD.right
  const ih = H - PAD.top - PAD.bottom
  const x = (m: number) => PAD.left + (m / xMax) * iw
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * ih
  const path = (pts: { months: number; value: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.months).toFixed(1)},${y(p.value).toFixed(1)}`).join('')
  const band = (lo: { months: number; value: number }[], hi: { months: number; value: number }[]) => `${path(hi)}L${[...lo].reverse().map((p) => `${x(p.months).toFixed(1)},${y(p.value).toFixed(1)}`).join('L')}Z`

  const xStep = xMax <= 3 ? 1 : xMax <= 12 ? 2 : xMax <= 24 ? 3 : xMax <= 36 ? 6 : 12
  const xTicks = Array.from({ length: Math.floor(xMax / xStep) + 1 }, (_, i) => i * xStep)
  const yTicks: number[] = []
  for (let v = yMin; v <= yMax + 1e-9; v += yStep) yTicks.push(Number(v.toFixed(6)))

  // Etiquetas de percentil al final (datos: a 12, Cristal 1.4 §4; 011), separadas al menos 13 px.
  const ends = !withCurves ? [] : curves.map((c) => ({ label: `P${c.p}`, y: y(c.pts[c.pts.length - 1].value) }))
  for (let i = ends.length - 2; i >= 0; i--) if (ends[i].y - ends[i + 1].y < 13) ends[i].y = ends[i + 1].y + 13

  const sorted = [...points].sort((a, b) => a.months - b.months)
  // La medida recién apuntada (D64): su línea se alarga desde la anterior y el punto aparece al llegar.
  const keyOf = (p: GrowthPoint) => `${p.id}|${p.date}`
  const fresh = useFresh(sorted.map(keyOf))
  const grow = sorted.length > 1 && fresh.has(keyOf(sorted[sorted.length - 1]))
  const sel = active != null ? sorted[active] : null
  const unit = INDICATORS[indicator].unit
  const fmt = (v: number) => v.toLocaleString('es-ES', { maximumFractionDigits: INDICATORS[indicator].decimals })

  function nearest(clientX: number) {
    const rect = wrap.current?.getBoundingClientRect()
    if (!rect || !sorted.length) return null
    const px = clientX - rect.left
    let best = 0
    for (let i = 1; i < sorted.length; i++) if (Math.abs(x(sorted[i].months) - px) < Math.abs(x(sorted[best].months) - px)) best = i
    return Math.abs(x(sorted[best].months) - px) < 40 ? best : null
  }

  return (
    <div className="growth-chart" ref={wrap} data-gesture>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={withCurves ? `${INDICATORS[indicator].label}: ${points.length} medidas sobre las curvas de la OMS` : `${INDICATORS[indicator].label}: ${points.length} medidas`}
        onPointerDown={(e) => setActive(nearest(e.clientX))}
        onPointerMove={(e) => e.buttons && setActive(nearest(e.clientX))}
      >
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className="gc-grid" />
            <text x={PAD.left - 6} y={y(v) + 4} className="gc-tick" textAnchor="end">
              {fmt(v)}
            </text>
          </g>
        ))}
        {xTicks.map((m) => (
          <text key={m} x={x(m)} y={H - PAD.bottom + 16} className="gc-tick" textAnchor="middle">
            {m}
          </text>
        ))}
        <text x={PAD.left + iw / 2} y={H - 4} className="gc-axis" textAnchor="middle">
          edad en meses
        </text>
        <text x={8} y={PAD.top - 2} className="gc-axis">
          {unit}
        </text>

        {withCurves && (
          <>
            <path d={band(curves[0].pts, curves[4].pts)} className="gc-band-outer" />
            <path d={band(curves[1].pts, curves[3].pts)} className="gc-band-inner" />
            <path d={path(curves[2].pts)} className="gc-median" />
          </>
        )}
        {ends.map((e) => (
          <text key={e.label} x={width - PAD.right + 5} y={e.y + 4} className="gc-tick gc-tick--data">
            {e.label}
          </text>
        ))}

        {sorted.length > 1 && <path d={path(grow ? sorted.slice(0, -1) : sorted)} className="gc-line" />}
        {grow && <path d={path(sorted.slice(-2))} className="gc-line draw-in" pathLength={1} />}
        {sel && <line x1={x(sel.months)} x2={x(sel.months)} y1={PAD.top} y2={H - PAD.bottom} className="gc-cross" />}
        {sorted.map((p, i) => (
          <circle key={p.id} cx={x(p.months)} cy={y(p.value)} r={i === active ? 6 : 4.5} className={`gc-dot ${fresh.has(keyOf(p)) ? 'gc-dot--fresh' : ''}`} />
        ))}
      </svg>
      {sel && (
        <button className="gc-tip" onClick={() => onSelect?.(sel.id)} style={{ left: Math.min(Math.max(x(sel.months) - 80, 4), width - 164) }}>
          <strong>
            {fmt(sel.value)} {unit}
          </strong>
          <span>
            {formatShortDate(sel.date)}
            {sel.percentile != null && ` · ${formatPercentile(sel.percentile)}`}
          </span>
        </button>
      )}
    </div>
  )
}
