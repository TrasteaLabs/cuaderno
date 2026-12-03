import type { ReactNode } from 'react'
import { Icon } from './icons/Icon'
import { MONTHS, parseDate } from '../domain/dates'
import type { IsoDate } from '../domain/types'
import { SwipeRow, type SwipeAction } from './SwipeRow'

const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/**
 * Una línea de agenda, la pieza de la casa para todo lo que tiene un día (015: Hoy, el expediente, Pendiente, las citas de un
 * contacto): el día en el margen con su mes debajo y, a la derecha, el título y el detalle. Hoy, en vez del mes, «hoy»
 * y el punto cálido (`--dot`); lo que ya tocaba (`late`), el día en melocotón; sin fecha (algo por hacer), solo el
 * punto. El lector de pantalla oye la fecha entera («Hoy, 7 de noviembre»), no «7 hoy». Con `onOpen`, un botón que
 * pasa el elemento tocado para que lo que abra nazca de él (P5); con `swipe`, se desliza para hacerlo sin abrirlo
 * (SU-09). Quien la usa la pone en una lista agrupada (`.group`).
 */
export function AgendaRow({
  date,
  today,
  late = false,
  title,
  detail,
  onOpen,
  swipe,
  popup = false,
  mark,
}: {
  date: IsoDate | null
  today: boolean
  late?: boolean
  title: string
  detail?: string
  onOpen?: (from: Element) => void
  swipe?: { left?: SwipeAction; right?: SwipeAction }
  /** Abre una hoja en el sitio (`aria-haspopup`), no otra pantalla. */
  popup?: boolean
  /** Sin fecha, lo que va en el margen en vez del punto (el candado de lo que espera a otro trámite). */
  mark?: ReactNode
}) {
  const d = date ? parseDate(date) : null
  const spoken = d ? `${today ? 'Hoy, ' : ''}${d.getDate()} de ${MONTHS[d.getMonth()]},` : ''
  const body = (
    <>
      {d ? (
        <span className={`agenda-row__date ${today ? 'is-today' : late ? 'is-late' : ''}`} aria-hidden="true">
          <span className="agenda-row__day">{d.getDate()}</span>
          <span className="agenda-row__month">{today ? 'hoy' : MONTH_SHORT[d.getMonth()]}</span>
          {today && <span className="agenda-row__dot" aria-hidden="true" />}
        </span>
      ) : (
        <span className="agenda-row__date is-undated" aria-hidden="true">
          {mark ?? <span className="agenda-row__dot" />}
        </span>
      )}
      {spoken && <span className="visually-hidden">{spoken}</span>}
      <span className="agenda-row__main">
        <span className="agenda-row__title">{title}</span>
        {detail && <span className="agenda-row__detail">{detail}</span>}
      </span>
    </>
  )
  const row = onOpen ? (
    <button type="button" className="agenda-row" onClick={(e) => onOpen(e.currentTarget)} aria-haspopup={popup ? 'dialog' : undefined}>
      {body}
      <Icon name="chevron_right" size="md" className="agenda-row__go" />
    </button>
  ) : (
    <div className="agenda-row">{body}</div>
  )
  return <li>{swipe ? <SwipeRow {...swipe}>{row}</SwipeRow> : row}</li>
}
