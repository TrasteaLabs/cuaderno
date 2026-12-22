import { useId, useRef, type ReactNode } from 'react'
import { textZoom, useSvgTextScale } from '../../../ui/svgScale'

/**
 * Gráficas de Tendencias (D54), al estilo de Napper y con la estética de noche (D52): líneas
 * suaves con brillo, barras redondeadas, un donut y filas por día. SVG sin librerías: todo sale de
 * los tokens de noche.
 *
 * Cristal 1.4 §4 (encargo 011): dos colores, cada uno con su significado (noche, `night`; de día, `nap`); lo que va
 * por orden (la primera siesta, la segunda…) en tonos del mismo color y con su nombre al lado. La media, también como
 * línea en la gráfica. La letra, a su tamaño real aunque el dibujo se estire (`useSvgTextScale`).
 */

const W = 320

/** Lo que ocupa la letra de los ejes, que crece con la del sistema (028): con `k` 1, 176 de alto; con 2, la letra doble cabe. */
function geometry(k = textZoom()) {
  const PAD = { l: 6 + 38 * k, r: 8, t: 4 + 6 * k, b: 8 + 26 * k }
  /** Los puntos, metidos hacia dentro: la fecha de abajo, centrada en ellos, no pisa el eje ni se sale. */
  const inset = 16 * k
  return {
    k,
    PAD,
    H: PAD.t + PAD.b + 132 + 24 * (k - 1),
    /** Con la letra grande no caben todas las fechas: se escribe una de cada tantas. */
    every: (gap: number) => Math.max(1, Math.ceil((30 * k) / gap - 0.01)),
    /** Lo que se aparta la gráfica a la derecha para los nombres de sus líneas. */
    namesR: 10 + 24 * k,
    /** Lo que se separan, como poco, dos nombres al final de sus líneas. */
    nameGap: 14 * k,
    xAt: (i: number, n: number, right = PAD.r) => PAD.l + (n === 1 ? (W - PAD.l - right) / 2 : inset + (i * (W - PAD.l - right - 2 * inset)) / (n - 1)),
  }
}
type Geometry = ReturnType<typeof geometry>

export type Tone = 'night' | 'nap' | 'nap2' | 'nap3' | 'nap4'
/** El tono de cada siesta (o rato despierta) por orden: primera, segunda, tercera, cuarta… Del mismo color. */
export const ORDINAL_TONES: Tone[] = ['nap', 'nap2', 'nap3', 'nap4']
/** Su nombre corto, al lado de su línea. */
export const ORDINAL_NAMES = ['1.ª', '2.ª', '3.ª', '4.ª']

export interface Axis {
  /** Etiqueta corta de cada punto: «lun.», y debajo «12/10». */
  labels: [string, string][]
}

/** Pasos «redondos» para el eje: 5, 10, 15, 30 min, 1, 2 h… (en minutos) o unidades. */
function niceStep(range: number, unit: 'min' | 'n') {
  const steps = unit === 'min' ? [5, 10, 15, 20, 30, 60, 120, 180, 240] : [1, 2, 5, 10]
  return steps.find((s) => range / s <= 4) ?? steps[steps.length - 1]
}

function scale(values: number[], unit: 'min' | 'n', zero: boolean) {
  let lo = zero ? 0 : Math.min(...values)
  let hi = Math.max(...values)
  if (hi === lo) {
    hi += unit === 'min' ? 15 : 1
    if (!zero) lo -= unit === 'min' ? 15 : 0
  }
  const step = niceStep(hi - lo, unit)
  lo = Math.floor(lo / step) * step
  hi = Math.ceil(hi / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v)
  return { lo, hi, ticks }
}

/** Curva suave que pasa por todos los puntos (Catmull-Rom), cortada donde falta un dato. */
function smooth(pts: ([number, number] | null)[]) {
  const runs: [number, number][][] = []
  let cur: [number, number][] = []
  for (const p of pts) {
    if (p) cur.push(p)
    else if (cur.length) {
      runs.push(cur)
      cur = []
    }
  }
  if (cur.length) runs.push(cur)
  return runs.map((r) => {
    if (r.length === 1) return { d: '', single: r[0] }
    let d = `M${r[0][0].toFixed(1)} ${r[0][1].toFixed(1)}`
    for (let i = 0; i < r.length - 1; i++) {
      const p0 = r[i - 1] ?? r[i]
      const p1 = r[i]
      const p2 = r[i + 1]
      const p3 = r[i + 2] ?? p2
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
    }
    return { d, single: null }
  })
}

/**
 * La media del periodo como línea de referencia, con su nombre encima a la derecha. En las líneas, la raya va debajo
 * de los datos (`only="line"`) y el nombre encima, con halo (`only="name"`), para que ningún dato lo tape.
 */
function AvgLine({ g: { PAD }, at, right = PAD.r, only }: { g: Geometry; at: number; right?: number; only?: 'line' | 'name' }) {
  return (
    <g className="tchart__avg">
      {only !== 'name' && <line x1={PAD.l} x2={W - right} y1={at} y2={at} />}
      {only !== 'line' && (
        <text x={W - right} y={at - 5}>
          Promedio
        </text>
      )}
    </g>
  )
}

function Frame({ g: { H, PAD, k, xAt, every }, axis, ticks, y, fmt, children, label, right = PAD.r }: { g: Geometry; axis: Axis; ticks: number[]; y: (v: number) => number; fmt: (v: number) => string; children: ReactNode; label: string; right?: number }) {
  const n = axis.labels.length
  const x = (i: number) => xAt(i, n, right)
  const step = n > 1 ? every(x(1) - x(0)) : 1
  const svg = useRef<SVGSVGElement>(null)
  useSvgTextScale(svg)
  return (
    <svg ref={svg} className="tchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - right} y1={y(t)} y2={y(t)} className="tchart__grid" />
          <text x={PAD.l - 6} y={y(t)} className="tchart__y">
            {fmt(t)}
          </text>
        </g>
      ))}
      {axis.labels.map(([a, b], i) => i % step === 0 && (
        <text key={i} x={x(i)} y={H - PAD.b + 2 + 12 * k} className="tchart__x">
          <tspan x={x(i)}>{a}</tspan>
          <tspan x={x(i)} dy={12 * k}>
            {b}
          </tspan>
        </text>
      ))}
      {children}
    </svg>
  )
}

/**
 * Una o varias líneas por día (o semana), suaves y con brillo. `avg`, la media del periodo, va como línea de
 * referencia. Con varias, cada una lleva su nombre (`name`) al final, en vez de una leyenda aparte.
 */
export function LineChart({ axis, series, unit = 'min', fmt, label, zero = false, avg }: { axis: Axis; series: { tone: Tone; values: (number | null)[]; name?: string }[]; unit?: 'min' | 'n'; fmt: (v: number) => string; label: string; zero?: boolean; avg?: number | null }) {
  const gid = useId().replace(/:/g, '')
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null))
  if (!all.length) return <Empty />
  const { lo, hi, ticks } = scale(avg != null ? [...all, avg] : all, unit, zero)
  const g = geometry()
  const { H, PAD, xAt } = g
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b)
  const n = axis.labels.length
  const named = series.some((s) => s.name)
  const right = named ? g.namesR : PAD.r
  // El nombre de cada línea, a la altura de su último punto; si dos se pisan, se separan hacia abajo.
  const names = series
    .map((s) => {
      const last = s.values.findLastIndex((v) => v != null)
      return s.name && last >= 0 ? { name: s.name, tone: s.tone, y: y(s.values[last]!) } : null
    })
    .filter((v): v is { name: string; tone: Tone; y: number } => !!v)
    .sort((a, b) => a.y - b.y)
  for (let i = 1; i < names.length; i++) if (names[i].y - names[i - 1].y < g.nameGap) names[i].y = names[i - 1].y + g.nameGap
  // Si al separarlos el último se sale por debajo del dibujo, se suben todos desde abajo.
  for (let i = names.length - 1, max = H - PAD.b; i >= 0; i--, max -= g.nameGap) names[i].y = Math.min(names[i].y, max)
  return (
    <Frame g={g} axis={axis} ticks={ticks} y={y} fmt={fmt} label={label} right={right}>
      <defs>
        {series.map((s) => (
          <linearGradient key={s.tone} id={`${gid}-${s.tone}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" className={`tchart__stop is-${s.tone}`} stopOpacity="0.28" />
            <stop offset="1" className={`tchart__stop is-${s.tone}`} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {/* Debajo de las líneas, y solo con dos puntos o más: con uno, la media es el propio punto y lo taparía. */}
      {avg != null && all.length > 1 && <AvgLine g={g} at={y(avg)} right={right} only="line" />}
      {series.map((s) => {
        const pts = s.values.map((v, i) => (v == null ? null : ([xAt(i, n, right), y(v)] as [number, number])))
        const runs = smooth(pts)
        return (
          <g key={s.tone}>
            {series.length === 1 &&
              runs.map((r, k) => r.d && <path key={`a${k}`} d={`${r.d} L${r.d.split(' ').slice(-2)[0]} ${H - PAD.b} L${r.d.slice(1).split(' ')[0]} ${H - PAD.b} Z`} fill={`url(#${gid}-${s.tone})`} className="tchart__area" />)}
            {runs.map((r, k) => r.d && <path key={k} d={r.d} className={`tchart__line is-${s.tone}`} />)}
            {pts.map((p, i) => p && <circle key={i} cx={p[0]} cy={p[1]} r={3} className={`tchart__dot is-${s.tone}`} />)}
          </g>
        )
      })}
      {names.map((l) => (
        <text key={l.name} x={W - right + 8} y={l.y} className={`tchart__name is-${l.tone}`}>
          {l.name}
        </text>
      ))}
      {avg != null && all.length > 1 && <AvgLine g={g} at={y(avg)} right={right} only="name" />}
    </Frame>
  )
}

/** Barras por día (o semana). */
export function BarChart({ axis, values, tone = 'night', fmt, label, unit = 'n', avg }: { axis: Axis; values: (number | null)[]; tone?: Tone; fmt: (v: number) => string; label: string; unit?: 'min' | 'n'; avg?: number | null }) {
  const all = values.filter((v): v is number => v != null)
  if (!all.length) return <Empty />
  const { lo, hi, ticks } = scale(avg != null ? [...all, avg] : all, unit, true)
  const g = geometry()
  const { H, PAD, xAt } = g
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b)
  const n = axis.labels.length
  const bw = Math.min(22, ((W - PAD.l - PAD.r) / n) * 0.55)
  return (
    <Frame g={g} axis={axis} ticks={ticks} y={y} fmt={fmt} label={label}>
      {values.map((v, i) =>
        v == null ? null : <rect key={i} x={xAt(i, n) - bw / 2} y={y(v)} width={bw} height={Math.max(0, y(lo) - y(v))} rx={Math.min(6, bw / 2)} className={`tchart__bar is-${tone}`} />,
      )}
      {/* Por encima de las barras, para leerla; con una sola, la media es la propia barra. */}
      {avg != null && all.length > 1 && <AvgLine g={g} at={y(avg)} />}
    </Frame>
  )
}

/** Barras apiladas por grupo (1, 2, 3 siestas al día): cada trozo, una siesta o un rato despierta por orden. */
export function StackedBars({ groups, fmt, label }: { groups: { label: [string, string]; parts: number[] }[]; fmt: (v: number) => string; label: string }) {
  const svg = useRef<SVGSVGElement>(null)
  useSvgTextScale(svg)
  if (!groups.length) return <Empty />
  const totals = groups.map((g) => g.parts.reduce((a, b) => a + b, 0))
  const { lo, hi, ticks } = scale(totals, 'min', true)
  const { H, PAD, k: zoom, every } = geometry()
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b)
  const n = groups.length
  const step = every((W - PAD.l - PAD.r) / n)
  const gx = (i: number) => PAD.l + ((i + 0.5) * (W - PAD.l - PAD.r)) / n
  return (
    <svg ref={svg} className="tchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="tchart__grid" />
          <text x={PAD.l - 6} y={y(t)} className="tchart__y">
            {fmt(t)}
          </text>
        </g>
      ))}
      {groups.map((g, i) => {
        let acc = 0
        return (
          <g key={i}>
            {g.parts.map((p, k) => {
              const top = y(acc + p)
              const r = <rect key={k} x={gx(i) - 18} y={top} width={36} height={Math.max(0, y(acc) - top - 2)} rx={5} className={`tchart__bar is-${ORDINAL_TONES[k % ORDINAL_TONES.length]}`} />
              acc += p
              return r
            })}
            {i % step === 0 && (
              <text x={gx(i)} y={H - PAD.b + 2 + 12 * zoom} className="tchart__x">
                <tspan x={gx(i)}>{g.label[0]}</tspan>
                <tspan x={gx(i)} dy={12 * zoom}>
                  {g.label[1]}
                </tspan>
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** Donut de dos partes (noche y día), con la cifra en el centro. */
export function Donut({ parts, center, sub, label }: { parts: { tone: Tone; value: number }[]; center: string; sub: string; label: string }) {
  const svg = useRef<SVGSVGElement>(null)
  useSvgTextScale(svg)
  const total = parts.reduce((a, b) => a + b.value, 0)
  if (!total) return <Empty />
  const R = 62
  const zoom = textZoom()
  const C = 2 * Math.PI * R
  // Cada parte empieza donde acaba la anterior.
  const arcs: { tone: Tone; len: number; off: number }[] = []
  let off = 0
  for (const p of parts) {
    const len = (p.value / total) * C
    arcs.push({ tone: p.tone, len, off })
    off += len
  }
  return (
    <svg ref={svg} className="tdonut" viewBox="0 0 160 160" role="img" aria-label={label}>
      <circle cx="80" cy="80" r={R} className="tdonut__track" />
      {arcs.map((a) => (
        <circle key={a.tone} cx="80" cy="80" r={R} className={`tdonut__part is-${a.tone}`} strokeDasharray={`${Math.max(0, a.len - 6)} ${C}`} strokeDashoffset={-a.off} transform="rotate(-90 80 80)" />
      ))}
      <text x="80" y={88 - 12 * zoom} className="tdonut__big">
        {center}
      </text>
      <text x="80" y={88 + 10 * zoom} className="tdonut__sub">
        {sub}
      </text>
    </svg>
  )
}

/**
 * Filas por día con lo que pasó a lo largo del día (Napper: «Patrón de sueño de día», «Períodos de
 * vigilia»). Cada trozo, por orden; los puntos, despertarse y acostarse.
 */
export function DayRows({ rows, from, to, ticks, tickFmt, label }: { rows: { label: string; segs: { from: number; to: number; tone: Tone }[]; dots: { at: number; tone: Tone }[] }[]; from: number; to: number; ticks: number[]; tickFmt: (v: number) => string; label: string }) {
  const svg = useRef<SVGSVGElement>(null)
  useSvgTextScale(svg)
  if (!rows.length) return <Empty />
  const zoom = textZoom()
  const L = 8 + 40 * zoom
  const RW = W - L - 8
  const rowH = 4 + 14 * zoom
  const top = 8 + 14 * zoom
  const h = top + rows.length * rowH + 4
  const x = (v: number) => L + ((Math.min(Math.max(v, from), to) - from) / (to - from)) * RW
  const step = ticks.length > 1 ? geometry(zoom).every(x(ticks[1]) - x(ticks[0])) : 1
  return (
    <svg ref={svg} className="tchart" viewBox={`0 0 ${W} ${h}`} role="img" aria-label={label}>
      {ticks.map((t, i) => (
        <g key={t}>
          {i % step === 0 && (
            <text x={x(t)} y={10 * zoom} className="tchart__x">
              {tickFmt(t)}
            </text>
          )}
          <line x1={x(t)} x2={x(t)} y1={top - 4} y2={h - 4} className="tchart__grid" />
        </g>
      ))}
      {rows.map((r, i) => {
        const cy = top + i * rowH + rowH / 2
        return (
          <g key={r.label}>
            <text x={L - 8} y={cy} className="tchart__y">
              {r.label}
            </text>
            {r.segs.map((s, k) => (
              <rect key={k} x={x(s.from)} y={cy - 4} width={Math.max(3, x(s.to) - x(s.from))} height={8} rx={4} className={`tchart__bar is-${s.tone}`} />
            ))}
            {r.dots.map((d, k) => (
              <circle key={`d${k}`} cx={x(d.at)} cy={cy} r={3.5} className={`tchart__dot is-${d.tone}`} />
            ))}
          </g>
        )
      })}
    </svg>
  )
}

export function Legend({ items }: { items: { tone: Tone; text: string }[] }) {
  return (
    <ul className="tlegend">
      {items.map((i) => (
        <li key={i.text}>
          <span className={`tlegend__dot is-${i.tone}`} aria-hidden /> {i.text}
        </li>
      ))}
    </ul>
  )
}

function Empty() {
  return <p className="tchart__empty">Aún no hay ningún día completo.</p>
}
