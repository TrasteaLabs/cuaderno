import { useRef, type ReactNode } from 'react'
import type { Arc } from '../../domain/sleepArc'
import { useFresh } from '../../ui/fresh'
import { textZoom, useSvgTextScale } from '../../ui/svgScale'

/**
 * El arco del sueño (S9, D30), al estilo de Napper: 270° abiertos por abajo.
 * - Día: de que se levanta (sol) a que se acuesta (luna). Siestas en arena; lo que viene (D111),
 *   sombreado: entre qué horas se dormiría si aguanta lo que suele, las mismas que dice la línea del centro.
 * - Noche: de que se acuesta a que se levanta, con la medianoche marcada y los despertares
 *   como huecos.
 * - Entero (D115): un día que ya ha terminado, de que se levantó a que se levantó al día siguiente.
 * Cada franja lleva su hora de inicio y de fin en sus extremos, cuando caben.
 */

const SWEEP = 270
/** Lo que ocupa «Medianoche», en anchos de cifra: sus letras son más anchas, con un poco de aire a los lados. */
const NOTE_CHARS = 13
const START_DEG = 225

interface Geometry {
  w: number
  h: number
  cx: number
  cy: number
  r: number
  stroke: number
}

const BIG: Geometry = { w: 352, h: 332, cx: 176, cy: 168, r: 124, stroke: 26 }
const MINI: Geometry = { w: 120, h: 112, cx: 60, cy: 58, r: 46, stroke: 13 }

const clock = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function SleepArc({
  arc,
  now,
  size = 'big',
  label,
  children,
  onItem,
}: {
  arc: Arc
  now: Date
  size?: 'big' | 'mini'
  /** Su nombre, si se tocan sus franjas. Sin él es un dibujo: lo que enseña está escrito al lado. */
  label?: string
  children?: ReactNode
  /** Tocar una siesta o una noche del arco (AN-02): se abre para corregirla en el sitio. */
  onItem?: (id: string) => void
}) {
  const g = size === 'big' ? BIG : MINI
  // Una siesta o una noche recién apuntada se traza de su inicio a su fin (D64); lo que ya estaba, no.
  const fresh = useFresh(arc.items.map((i) => i.id), `${arc.mode}|${arc.start}`)
  // Las horas, a su tamaño real aunque el arco se estire con la pantalla (011).
  const svg = useRef<SVGSVGElement>(null)
  useSvgTextScale(svg)
  const drawn = (i: Arc['items'][number]) => (!i.running && fresh.has(i.id) ? ' draw-in' : '')
  const span = Math.max(1, arc.end - arc.start)
  const ang = (t: number) => START_DEG + (Math.min(Math.max(t, arc.start), arc.end) - arc.start) / span * SWEEP
  const pt = (t: number, r = g.r) => {
    const a = (ang(t) * Math.PI) / 180
    return [g.cx + r * Math.sin(a), g.cy - r * Math.cos(a)] as const
  }
  const f = (n: number) => n.toFixed(1)
  const path = (a: number, b: number, r = g.r) => {
    const [x1, y1] = pt(a, r)
    const [x2, y2] = pt(b, r)
    return `M${f(x1)} ${f(y1)} A${r} ${r} 0 ${ang(b) - ang(a) > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}`
  }
  // Extremos redondeados: se recorta medio grosor por cada lado para que la duración sea exacta.
  const capMs = ((g.stroke / 2 / g.r) * (180 / Math.PI)) / SWEEP * span
  const pill = (a: number, b: number) => (b - a > 2 * capMs + span / 400 ? path(a + capMs, b - capMs) : path((a + b) / 2 - span / 800, (a + b) / 2 + span / 800))
  // Los despertares parten la franja en trozos, cada uno con sus extremos redondeados.
  const pieces = (i: Arc['items'][number]) => {
    const out: [number, number][] = []
    let cur = i.from
    for (const w of [...i.gaps].sort((x, y) => x.from - y.from)) {
      if (w.from > cur) out.push([cur, w.from])
      cur = Math.max(cur, w.to, w.from + span / 300)
    }
    if (i.to > cur) out.push([cur, i.to])
    return out
  }
  const big = size === 'big'
  const next = arc.proposal
  const nowMs = now.getTime()
  const showNow = nowMs > arc.start && nowMs < arc.end
  const labelR = g.r + 30
  const midnight = arc.mode === 'dia' ? null : new Date(arc.start).setHours(24, 0, 0, 0)
  const startIcon = arc.mode === 'noche' ? 'moon' : 'sun'
  const endIcon = arc.mode === 'dia' ? 'moon' : 'sun'
  const endText = arc.endKnown ? clock(arc.end) : arc.usualBed ? `${clock(arc.usualBed.lo)}–${clock(arc.usualBed.hi)}` : arc.usualWake ? `${clock(arc.usualWake.lo)}–${clock(arc.usualWake.hi)}` : arc.mode === 'entero' ? 'Sin apuntar' : null
  const pid = `arc-hatch-${size}-${arc.mode}`
  const labels = big ? placeLabels() : []

  /**
   * Horas en los extremos de cada franja, siguiendo la curva, como en Napper: el inicio antes de
   * la franja y el fin después. Si una hora pisaría a otra, al sol o a la luna, no se pone.
   */
  function placeLabels() {
    // Lo que ocupa una letra, con la del sistema al tamaño que tenga (029): si no caben, salen menos horas, no unas sobre otras.
    const charW = 7 * textZoom()
    const toH = (px: number) => ((px / labelR) * (180 / Math.PI) / SWEEP) * span
    const pad = toH(4)
    const taken: [number, number][] = [
      [arc.start - span, arc.start + toH(24)],
      [arc.end - toH(24), arc.end + span],
    ]
    // Cada hora prueba sus lados en orden: primero dentro de su franja (como los despertares de la
    // noche), si la franja da para sus dos horas; si no, fuera. Así las siestas cortas y seguidas
    // no se quitan las horas unas a otras.
    type Want = { t: number; text: string; sides: (-1 | 1)[]; inside?: boolean; ghost?: boolean; note?: boolean }
    const want: Want[] = []
    const fits = (from: number, to: number) => to - from >= 2 * toH(5 * charW) + 3 * pad
    for (const i of arc.items) {
      const inside = fits(i.from, i.to)
      if (arc.mode === 'dia' || i.from > arc.start + 60_000) want.push({ t: i.from, text: clock(i.from), sides: inside ? [1, -1] : [-1, 1], inside })
      if (!i.running && (arc.mode === 'dia' || i.to < arc.end - 60_000)) want.push({ t: i.to, text: clock(i.to), sides: inside ? [-1, 1] : [1, -1], inside })
      for (const w of i.gaps) {
        want.push({ t: w.from, text: clock(w.from), sides: [-1, 1] })
        const open = i.running && w.to >= nowMs - 60_000
        if (!open) want.push({ t: w.to, text: clock(w.to), sides: [1, -1] })
      }
    }
    // Las que caben dentro de su franja no le quitan sitio a nadie: van primero.
    want.sort((a, b) => Number(!!b.inside) - Number(!!a.inside))
    // Si lo que viene es la noche, sus horas ya van en el extremo del arco.
    if (next?.kind === 'siesta') want.push({ t: next.lo, text: clock(next.lo), sides: [-1], ghost: true }, { t: Math.min(next.hi, arc.end), text: clock(next.hi), sides: [1], ghost: true })
    // «Medianoche», centrada en su línea y solo si no pisa ninguna hora.
    if (midnight && midnight > arc.start && midnight < arc.end) want.push({ t: midnight + toH(NOTE_CHARS * charW) / 2 + pad, text: 'Medianoche', sides: [-1], note: true })
    const out: { t: number; side: -1 | 1; text: string; ghost?: boolean; note?: boolean; x: number; y: number; rot: number }[] = []
    for (const l of want) {
      const w = toH((l.note ? NOTE_CHARS : l.text.length) * charW)
      const spot = l.sides.map((side) => ({ side, a: side < 0 ? l.t - pad - w : l.t + pad })).find(({ a }) => !taken.some(([p, q]) => a < q && a + w > p))
      if (!spot) continue
      const { side, a } = spot
      const b = a + w
      taken.push([a, b])
      const mid = (a + b) / 2
      const deg = START_DEG + ((mid - arc.start) / span) * SWEEP
      const rad = (deg * Math.PI) / 180
      // Tangente a la curva, sin quedar nunca boca abajo.
      let rot = ((deg + 180) % 360) - 180
      if (rot > 90) rot -= 180
      if (rot < -90) rot += 180
      out.push({ t: l.t, text: l.text, ghost: l.ghost, note: l.note, side, x: g.cx + labelR * Math.sin(rad), y: g.cy - labelR * Math.cos(rad), rot })
    }
    return out
  }

  return (
    <div className={`arc arc--${size}`}>
      <svg ref={svg} viewBox={`0 0 ${g.w} ${g.h}`} role={label ? 'group' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        {/* El halo de luz detrás del arco (D52). */}
        {big && <path d={path(arc.start, arc.end)} className="arc__halo" strokeWidth={g.stroke * 2.6} />}
        <defs>
          <pattern id={pid} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="2.4" height="6" className="arc__hatch" />
          </pattern>
        </defs>
        <path d={path(arc.start, arc.end)} className="arc__track" strokeWidth={g.stroke} />
        {next && (
          <g>
            <path d={pill(next.lo, Math.min(next.hi, arc.end))} className="arc__ghost" strokeWidth={g.stroke} />
            <path d={pill(next.lo, Math.min(next.hi, arc.end))} stroke={`url(#${pid})`} strokeWidth={g.stroke} strokeLinecap="round" fill="none" />
          </g>
        )}
        {arc.usualWake && <path d={pill(arc.usualWake.lo, arc.end)} stroke={`url(#${pid})`} className="arc__ghost-night" strokeWidth={g.stroke} strokeLinecap="round" fill="none" />}
        {/* Lo que está en curso late todo a la vez (AN-01): va junto en un grupo que no se vuelve a
            crear, con una sola animación, aunque un despertar lo parta en trozos nuevos. */}
        {[false, true].map((live) => (
          <g key={String(live)} className={live ? 'arc__pulse' : undefined}>
            {arc.items
              .filter((i) => i.running === live)
              .map((i) => (
                <g
                  key={i.id + i.from}
                  className={onItem ? 'arc__item' : undefined}
                  role={onItem ? 'button' : undefined}
                  tabIndex={onItem ? 0 : undefined}
                  aria-label={onItem ? `${i.kind === 'noche' ? 'Noche' : 'Siesta'} de ${clock(i.from)} a ${i.running ? 'ahora' : clock(i.to)}. Cambiarla` : undefined}
                  onClick={onItem ? () => onItem(i.id) : undefined}
                  onKeyDown={onItem ? (e) => (e.key === 'Enter' || e.key === ' ') && onItem(i.id) : undefined}
                >
                  {pieces(i).map(([a, b]) => (
                    <g key={a}>
                      <path d={pill(a, b)} className={`arc__seg is-${i.kind}${drawn(i)}`} strokeWidth={g.stroke} pathLength={drawn(i) ? 1 : undefined} />
                      {/* Tubo de neón (D52): el borde brillante y el interior más apagado, como en Napper. */}
                      {big && <path d={pill(a, b)} className={`arc__core is-${i.kind}${drawn(i)}`} strokeWidth={g.stroke - 5} pathLength={drawn(i) ? 1 : undefined} />}
                    </g>
                  ))}
                </g>
              ))}
          </g>
        ))}
        {midnight && midnight > arc.start && midnight < arc.end && big && (
          <>
            <line x1={f(pt(midnight, g.r - 20)[0])} y1={f(pt(midnight, g.r - 20)[1])} x2={f(pt(midnight, g.r + 20)[0])} y2={f(pt(midnight, g.r + 20)[1])} className="arc__midnight" />
          </>
        )}
        {labels.map((l) => (
          <text key={`${l.t}-${l.side}`} aria-hidden x={f(l.x)} y={f(l.y)} transform={`rotate(${f(l.rot)} ${f(l.x)} ${f(l.y)})`} className={l.note ? 'arc__note' : `arc__time ${l.ghost ? 'is-ghost' : ''}`}>
            {l.text}
          </text>
        ))}
        {showNow && <circle cx={f(pt(nowMs)[0])} cy={f(pt(nowMs)[1])} r={big ? 6 : 4} className="arc__now" />}
        <Marker at={pt(arc.start)} icon={startIcon} known={arc.startKnown} big={big} />
        <Marker at={pt(arc.end)} icon={endIcon} known={arc.endKnown} big={big} />
        {big && (
          <text aria-hidden x={f(pt(arc.start)[0])} y={f(pt(arc.start)[1] + 38)} className={`arc__end is-${startIcon}`}>
            {arc.startKnown ? clock(arc.start) : 'Sin apuntar'}
          </text>
        )}
        {big && endText && (
          <text aria-hidden x={f(pt(arc.end)[0])} y={f(pt(arc.end)[1] + 38)} className={`arc__end is-${endIcon}`}>
            {endText}
          </text>
        )}
      </svg>
      {children && <div className="arc__center">{children}</div>}
    </div>
  )
}

function Marker({ at, icon, known, big }: { at: readonly [number, number]; icon: 'sun' | 'moon'; known: boolean; big: boolean }) {
  const [x, y] = at
  if (!big) return <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={3.5} className={`arc__dot is-${icon} ${known ? '' : 'is-usual'}`} />
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className={`arc__marker is-${icon} ${known ? '' : 'is-usual'}`}>
      <circle r="17" className="arc__marker-ring" />
      {icon === 'sun' ? (
        <>
          <circle r="4" className="arc__marker-fill" />
          <path d="M0 -10V-7.4M0 7.4V10M-10 0H-7.4M7.4 0H10M-7 -7L-5.3 -5.3M5.3 5.3L7 7M-7 7L-5.3 5.3M5.3 -5.3L7 -7" className="arc__marker-rays" />
        </>
      ) : (
        <path d="M2.6 -7.6A7.8 7.8 0 1 0 7.6 3.2A6 6 0 0 1 2.6 -7.6Z" className="arc__marker-fill" />
      )}
    </g>
  )
}
