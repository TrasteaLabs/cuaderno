import type { ReactNode } from 'react'
import type { Category } from '../../domain/kinds'
import { Icon } from '../../ui/icons/Icon'

/**
 * Un apartado de «Para el pediatra» (006 P6, diseno.md §17): su título (un `h2`, con un añadido suave si lo lleva:
 * «Sueño · de media»), su contenido (una lista agrupada en cristal o las losetas del sueño) o, si no hay nada, la frase
 * que lo dice en una caja en cristal, y debajo la línea de su referencia (la fuente). Sin valorar nada: solo lo que le
 * pasa la pantalla, que lo saca de `src/domain/pediatrician.ts`.
 */
export function SummarySection({ title, aside, empty, source, children }: { title: string; aside?: string; empty?: string | null; source?: ReactNode; children?: ReactNode }) {
  return (
    <section className="ped-section">
      <h2 className="ped-section__title">
        {title}
        {aside && <span className="ped-section__aside"> {aside}</span>}
      </h2>
      {empty ? <p className="ped-empty glass">{empty}</p> : children}
      {!empty && source && <p className="ped-source">{source}</p>}
    </section>
  )
}

/** Una lista agrupada de un apartado, con su nombre para el lector de pantalla. */
export function SummaryList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className="list group ped-group" aria-label={label}>
      {children}
    </ul>
  )
}

/** Una fila de dato: titular y una o dos líneas debajo; si se abre, como botón con su flecha. */
export function SummaryRow({ icon, cat, title, lines, onClick }: { icon: ReactNode; cat: Category; title: string; lines: string[]; onClick?: () => void }) {
  const body = (
    <>
      <span className="cat-icon">{icon}</span>
      <span className="row__main">
        <span className="row__title">{title}</span>
        {lines.map((l, i) => (
          <span key={i} className="row__sub">
            {l}
          </span>
        ))}
      </span>
    </>
  )
  return (
    <li>
      {onClick ? (
        <button type="button" className={`row cat-${cat}`} onClick={onClick}>
          {body}
          <Icon name="chevron_right" size="md" className="row__chevron" />
        </button>
      ) : (
        <div className={`row cat-${cat}`}>{body}</div>
      )}
    </li>
  )
}
