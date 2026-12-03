import { keep } from './text'

/**
 * Una cifra (cristal.md §4; 015, la pieza de la casa para todo número que se lee de un vistazo): cifras tabulares, la
 * redondez de las cifras (`--rond-figure`) y la unidad aparte, a la mitad del tamaño y al 70 %. El tamaño, por rol:
 * `display-l` la protagonista, `display-m` la destacada de una pantalla, `headline-s` la de una tarjeta o una fila.
 */
export type FigureSize = 'display-l' | 'display-m' | 'headline-s'

export function Figure({ value, unit, size = 'display-m' }: { value: string; unit?: string; size?: FigureSize }) {
  return (
    <span className={`figure figure--${size}`}>
      <span className="figure__value">{value}</span>
      {unit && <span className="figure__unit"> {unit}</span>}
    </span>
  )
}

/**
 * Una cifra con lo que es debajo («12 h 15 min / de sueño al día»): para poner dos o tres en fila (`.stats`). El
 * lector de pantalla la oye junta («12 h 15 min, de sueño al día»).
 */
export function Stat({ value, unit, label, size = 'headline-s' }: { value: string; unit?: string; label: string; size?: FigureSize }) {
  return (
    <div className="stat">
      {/* La cifra se parte entre «12 h» y «15 min», nunca dentro (keep). */}
      <Figure value={keep(value)} unit={unit} size={size} />
      <span className="stat__label">{label}</span>
    </div>
  )
}
