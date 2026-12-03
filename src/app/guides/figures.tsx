import type { ReactElement } from 'react'
import type { FigureId, TileIcon } from '../../content/guides/model'

/**
 * Ilustraciones de las guías (D29). Cada una dibuja algo que ya dice el texto verificado de su
 * apartado (las cifras incluidas): si cambia el texto, se revisa el dibujo. Colores de los tokens,
 * así que funcionan en claro y en oscuro. El texto que importa va siempre también en HTML.
 */

const line = { fill: 'none', stroke: 'var(--ink-2)', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
const thin = { ...line, strokeWidth: 1.6 }
const no = { fill: 'none', stroke: 'var(--danger)', strokeWidth: 2.4, strokeLinecap: 'round' as const }
const food = { fill: 'var(--c-food-soft)', stroke: 'var(--c-food)', strokeWidth: 1.6 }
// El tamaño, en CSS (`.gfig__svg text`: --fs-label-m a su tamaño real, 011).
const label = { fill: 'var(--ink-2)', fontWeight: 600, fontFamily: 'var(--font-ui)' }
const strong = { fill: 'var(--ink)', fontWeight: 700, fontFamily: 'var(--font-ui)' }

function Pin({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={12} fill="var(--accent)" />
      <text x={x} y={y + 4} textAnchor="middle" fill="var(--accent-ink)" fontSize={12} fontWeight={800} fontFamily="var(--font-ui)">
        {n}
      </text>
    </g>
  )
}

/** Vista desde arriba: el bebé boca arriba sobre la sábana ajustable; fuera, lo blando y el gorro, tachados. */
function Cuna() {
  return (
    <svg viewBox="0 0 318 250" className="gfig__svg" role="img" aria-label="Vista desde arriba de una cuna con el bebé boca arriba sobre una sábana ajustable y nada más dentro. Fuera, una almohada, un peluche y un gorro tachados.">
      <rect x="78" y="12" width="164" height="226" rx="12" {...line} />
      <path d="M78 40h164M78 210h164" {...thin} />
      <rect x="88" y="22" width="144" height="206" rx="7" fill="var(--paper)" stroke="var(--guide-line)" strokeWidth={1.5} />
      <path d="M133 102c-10-8-16-22-14-36M187 102c10-8 16-22 14-36" {...line} />
      <rect x="132" y="96" width="56" height="78" rx="24" fill="var(--c-sleep-soft)" {...{ stroke: 'var(--ink-2)', strokeWidth: 2.2 }} />
      <rect x="136" y="160" width="20" height="44" rx="10" fill="var(--c-sleep-soft)" stroke="var(--ink-2)" strokeWidth={2.2} />
      <rect x="164" y="160" width="20" height="44" rx="10" fill="var(--c-sleep-soft)" stroke="var(--ink-2)" strokeWidth={2.2} />
      <circle cx="160" cy="70" r="24" fill="var(--c-memory-soft)" stroke="var(--ink-2)" strokeWidth={2.2} />
      <path d="M150 68q3 3 6 0M164 68q3 3 6 0M155 79q5 3 10 0" {...thin} />
      <rect x="12" y="60" width="46" height="28" rx="12" {...line} />
      <path d="M8 96L62 52" {...no} />
      <circle cx="35" cy="140" r="11" {...line} />
      <circle cx="27" cy="128" r="5" {...line} />
      <circle cx="43" cy="128" r="5" {...line} />
      <rect x="24" y="150" width="22" height="22" rx="9" {...line} />
      <path d="M10 178L60 120" {...no} />
      <path d="M266 92q0-22 20-22t20 22zM262 92h48" {...line} />
      <path d="M260 104L312 62" {...no} />
      <Pin x={210} y={64} n={1} />
      <Pin x={104} y={214} n={2} />
      <Pin x={35} y={200} n={3} />
      <Pin x={286} y={128} n={4} />
    </svg>
  )
}

/** Escala de 14 a 24 °C con los dos rangos (NHS 16–20, AAP 20–22). */
function Temperatura() {
  const x = (t: number) => 14 + ((t - 14) / 10) * 290
  return (
    <svg viewBox="0 0 318 118" className="gfig__svg" role="img" aria-label="Escala de 14 a 24 grados. El NHS da de 16 a 20 grados; la AAP, de 20 a 22.">
      <rect x="14" y="10" width="290" height="96" rx="10" fill="var(--paper)" />
      <rect x={x(16)} y="22" width={x(20) - x(16)} height="24" rx="12" fill="var(--c-sleep-soft)" stroke="var(--c-sleep)" strokeWidth={1.5} />
      <text x={x(16) + 10} y="38" {...strong} fill="var(--c-sleep)">
        NHS · 16–20 °C
      </text>
      <rect x={x(20)} y="56" width={x(22) - x(20)} height="24" rx="12" fill="var(--c-food-soft)" stroke="var(--c-food)" strokeWidth={1.5} />
      <text x={x(20) - 8} y="72" {...strong} fill="var(--c-food)" textAnchor="end">
        AAP · 20–22 °C
      </text>
      <path d="M14 92h290" stroke="var(--line-strong)" strokeWidth={1} />
      {[14, 16, 18, 20, 22, 24].map((t) => (
        <text key={t} x={t === 24 ? 296 : x(t) + (t === 14 ? 6 : 0)} y="104" {...label} textAnchor="middle">
          {t === 24 ? '24 °C' : t}
        </text>
      ))}
    </svg>
  )
}

/** De la leche a la mesa: solo leche hasta unos 6 meses; nunca antes de los 4; empezar hacia los 6, sin pasar de las 26 semanas. */
function Empezar() {
  const x = (m: number) => 14 + ((m - 3) / 4) * 290
  return (
    <svg viewBox="0 0 318 150" className="gfig__svg" role="img" aria-label="Línea de 3 a 7 meses. Hasta unos 6 meses, solo leche; nunca otros alimentos antes de los 4 meses (17 semanas). Hacia los 6 meses se empieza, sin pasar de las 26 semanas; después, leche y alimentos.">
      <rect x="14" y="58" width={x(6) - 14} height="18" rx="9" fill="var(--paper-sunk)" />
      <rect x={x(6)} y="58" width={304 - x(6)} height="18" rx="9" fill="var(--accent-soft)" />
      {/* Pegado a la raya de los 4 meses por la izquierda: a 12 (011) ya no cabía empezando en el borde. */}
      <text x={x(4) - 6} y="71" {...label} textAnchor="end">
        Solo leche
      </text>
      <text x={x(6) + 14} y="71" {...label} fill="var(--accent-text)">
        + alimentos
      </text>
      <path d={`M${x(4)} 50v34`} stroke="var(--danger)" strokeWidth={2.4} strokeLinecap="round" />
      <text x={x(4)} y="22" {...strong} textAnchor="middle">
        Nunca antes
      </text>
      <text x={x(4)} y="38" {...label} textAnchor="middle">
        4 meses (17 sem.)
      </text>
      <circle cx={x(6)} cy="67" r="10" fill="var(--accent)" stroke="var(--surface)" strokeWidth={3} />
      <text x={x(6)} y="22" {...strong} textAnchor="middle">
        Empezar
      </text>
      <text x={x(6)} y="38" {...label} textAnchor="middle">
        hacia los 6 meses
      </text>
      <text x={x(6)} y="102" {...label} textAnchor="middle">
        no más tarde de
      </text>
      <text x={x(6)} y="117" {...label} textAnchor="middle">
        las 26 semanas
      </text>
      {[3, 4, 5, 6, 7].map((m) => (
        <text key={m} x={m === 3 ? 22 : m === 7 ? 296 : x(m)} y="140" {...label} textAnchor="middle">
          {m} m
        </text>
      ))}
    </svg>
  )
}

function Bowl({ x, children }: { x: number; children?: ReactElement | ReactElement[] }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M0 34h68q0 30-34 30T0 34z" {...line} />
      <path d="M6 38h56" stroke="var(--chart-nap)" strokeWidth={6} strokeLinecap="round" />
      {children}
    </g>
  )
}

/** Triturado fino → chafado → con grumos. */
function Texturas() {
  return (
    <svg viewBox="0 0 318 96" className="gfig__svg" role="img" aria-label="Tres cuencos: triturado fino, chafado con tenedor y con grumos.">
      <Bowl x={14} />
      <path d="M90 48h18M102 42l6 6-6 6" {...thin} />
      <Bowl x={125}>
        <path d="M17 30l6 8M29 30l6 8M41 30l6 8" {...thin} />
      </Bowl>
      <path d="M201 48h18M213 42l6 6-6 6" {...thin} />
      <Bowl x={236}>
        <circle cx="16" cy="36" r="5" {...food} />
        <circle cx="32" cy="33" r="6" {...food} />
        <circle cx="49" cy="37" r="5" {...food} />
      </Bowl>
      <text x="48" y="86" {...label} fill="var(--ink)" textAnchor="middle">
        Triturado fino
      </text>
      <text x="159" y="86" {...label} fill="var(--ink)" textAnchor="middle">
        Chafado
      </text>
      <text x="270" y="86" {...label} fill="var(--ink)" textAnchor="middle">
        Con grumos
      </text>
    </svg>
  )
}

/** 15 veces; de la 10.ª a la 15.ª, destacadas. */
function Veces() {
  return (
    <div className="gfig__dots" role="img" aria-label="Quince círculos; del décimo al decimoquinto, destacados: puede necesitar entre 10 y 15 veces.">
      <div className="gfig__dots-row">
        {Array.from({ length: 15 }, (_, i) => (
          <span key={i} className={i >= 9 ? 'is-on' : undefined} />
        ))}
      </div>
      <div className="gfig__dots-scale" aria-hidden>
        <span>1.ª vez</span>
        <span className="is-on">10.ª a 15.ª</span>
      </div>
    </div>
  )
}

export const FIGURES: Record<FigureId, () => ReactElement> = {
  cuna: Cuna,
  temperatura: Temperatura,
  empezar: Empezar,
  texturas: Texturas,
  veces: Veces,
}

/** Iconos de las tiras de señales y de «lo que no se añade». */
export const TILE_ICONS: Record<TileIcon, ReactElement> = {
  sentada: (
    <>
      <circle cx="20" cy="9" r="6" {...line} />
      <path d="M20 15v13M12 21l8 3 8-3M14 34h12M20 28l-6 6M20 28l6 6" {...line} />
    </>
  ),
  interes: (
    <>
      <path d="M4 20c4-7 9-10 16-10s12 3 16 10c-4 7-9 10-16 10S8 27 4 20z" {...line} />
      <circle cx="20" cy="20" r="5" {...line} />
    </>
  ),
  coge: (
    <>
      <rect x="22" y="6" width="7" height="14" rx="3" transform="rotate(25 25 13)" {...food} />
      <path d="M8 30c0-6 2-10 6-12l4-2 3 2-3 4h6c3 0 4 2 4 4s-2 4-5 4H8z" fill="var(--paper-sunk)" stroke="var(--ink-2)" strokeWidth={2.2} strokeLinejoin="round" />
    </>
  ),
  traga: <path d="M8 12q12 10 24 0M20 18v16M14 28l6 6 6-6" {...line} />,
  sal: (
    <>
      <path d="M13 14h14l-1.5 20h-11z" {...line} />
      <path d="M15 8h10M17 14V8M23 14V8" {...thin} />
    </>
  ),
  azucar: (
    <>
      <rect x="10" y="12" width="20" height="18" rx="3" {...line} />
      <path d="M10 21h20M20 12v18" {...thin} />
    </>
  ),
  miel: (
    <>
      <path d="M11 15h18v12a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z" fill="var(--c-food-soft)" stroke="var(--ink-2)" strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M14 9h12v6H14z" {...line} />
    </>
  ),
  edulcorantes: (
    <>
      <circle cx="13" cy="20" r="4" {...line} />
      <circle cx="25" cy="15" r="4" {...line} />
      <circle cx="24" cy="27" r="4" {...line} />
    </>
  ),
}

export const TILE_CROSS = <path d="M6 36L34 4" {...no} />
