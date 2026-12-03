import { Icon } from './icons/Icon'
import type { ReactNode } from 'react'
import type { Category } from '../domain/kinds'
import type { FileMeta } from '../domain/types'
import { Photo } from './photos'

/** Las filas de las listas agrupadas (N5): una sola pieza para Apuntar, el expediente, Ajustes y Recuerdos. Sus estilos, en rows.css. */

export interface RowProps {
  icon?: ReactNode
  /** Con categoría, el icono va en la pastilla de su color (`cat-icon`); sin ella, en `row__icon`. */
  cat?: Category
  title: ReactNode
  sub?: ReactNode
  onClick?: () => void
  disabled?: boolean
  /** La flecha a la derecha; sale salvo que se diga lo contrario (en la hoja «+» no lleva) o que la fila esté deshabilitada. */
  chevron?: boolean
  tone?: 'danger'
  /** Algo a la derecha, antes de la flecha (la curva en miniatura de Crecimiento). */
  aside?: ReactNode
  /** Una fila que es un interruptor (el sueño en la hoja «+»): `aria-pressed`. */
  pressed?: boolean
}

function RowButton({ icon, cat, title, sub, onClick, disabled, chevron = true, tone, aside, pressed, hub }: RowProps & { hub?: boolean }) {
  const className = ['row', hub && 'hub__row', cat && `cat-${cat}`, tone && `row--${tone}`].filter(Boolean).join(' ')
  const body = (
    <>
      {icon && <span className={cat ? 'cat-icon' : 'row__icon'}>{icon}</span>}
      <span className="row__main">
        <span className="row__title">{title}</span>
        {sub && <span className="row__sub">{sub}</span>}
      </span>
      {aside}
    </>
  )
  return (
    <li>
      {onClick ? (
        <button className={className} onClick={() => onClick()} disabled={disabled} aria-pressed={pressed}>
          {body}
          {chevron && !disabled && <Icon name="chevron_right" size="md" className="row__chevron" />}
        </button>
      ) : (
        <div className={className}>{body}</div>
      )}
    </li>
  )
}

/** Una fila de lista agrupada: `<li><button class="row …">`; sin `onClick`, un dato que no se abre (sin botón ni flecha). */
export function Row(props: RowProps) {
  return <RowButton {...props} />
}

/** La fila de un índice (el expediente): más alta (68 px) y con el estado en una línea con puntos suspensivos (en el expediente, entero). */
export function HubRow(props: RowProps) {
  return <RowButton {...props} hub />
}

/** La de Recuerdos y «Tal día como hoy», con miniatura cuadrada a la izquierda (o un icono, si no hay foto). */
export function ThumbRow({
  file,
  icon,
  title,
  sub,
  onClick,
  alt,
}: {
  file?: FileMeta | null
  icon?: ReactNode
  title: string
  sub?: string
  onClick: () => void
  alt?: string
}) {
  return (
    <li>
      <button className="grow" onClick={() => onClick()}>
        {file ? <Photo file={file} className="grow__thumb" alt={alt} /> : <span className="grow__icon">{icon}</span>}
        <span className="grow__main">
          <span className="grow__title">{title}</span>
          {sub && <span className="grow__sub">{sub}</span>}
        </span>
      </button>
    </li>
  )
}

/**
 * Mientras llegan los datos de una pantalla (014): la forma de sus filas, quieta, en vez de una pantalla vacía que se
 * llena de golpe a mitad de la entrada. `rows` grupos de filas; cada grupo, una lista agrupada.
 */
export function RowsSkeleton({ groups = [3] }: { groups?: number[] }) {
  return (
    <div className="rows-skeleton" role="status" aria-busy="true" aria-label="Llegando">
      {groups.map((n, g) => (
        <div key={g} className="rows-skeleton__group" aria-hidden="true">
          <span className="skeleton rows-skeleton__kicker" />
          <ul className="list group">
            {Array.from({ length: n }, (_, i) => (
              <li key={i} className="rows-skeleton__row">
                <span className="skeleton rows-skeleton__title" />
                <span className="skeleton rows-skeleton__sub" />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

/**
 * Una ficha de datos (015): lo que se consulta de pie en un mostrador (su NUHSA, la póliza, el grupo sanguíneo). Una
 * lista agrupada de pares: la etiqueta pequeña encima y el valor debajo, con su acción a la derecha (copiar, llamar).
 * Quien la usa pone `<Fact>` dentro.
 */
export function FactList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <dl className="facts group" aria-label={label}>
      {children}
    </dl>
  )
}

export function Fact({ label, value, note, action, mono = false, quiet = false }: { label: ReactNode; value: ReactNode; note?: ReactNode; action?: ReactNode; mono?: boolean; quiet?: boolean }) {
  return (
    <div className="fact">
      <dt className="fact__label">
        {label}
        {note}
      </dt>
      <dd className="fact__value">
        <span className={[mono && 'mono fact__number', quiet && 'faint'].filter(Boolean).join(' ') || undefined}>{value}</span>
        {action}
      </dd>
    </div>
  )
}
