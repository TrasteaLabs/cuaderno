import { TYPE_CATEGORY, TYPE_LABEL } from '../../domain/kinds'
import type { ProposalRow as Row, ProposalType } from '../../domain/spoken'
import { Checkbox } from '../../ui/Checkbox'
import { Icon } from '../../ui/icons/Icon'
import type { IconName } from '../../ui/icons/names'

/** El icono de cada tipo, el del Diario (diseno.md del 006, «Pantallas»). */
export const PROPOSAL_ICON: Record<ProposalType, IconName> = {
  sleep: 'bedtime',
  food_try: 'restaurant',
  measurement: 'straighten',
  word: 'chat',
  milestone: 'star',
  note: 'edit_note',
}

/** El nombre de la fila para el lector de pantalla y las casillas: «Sueño: Siesta · 2 h». */
export const rowName = (r: Row) => `${TYPE_LABEL[r.type]}: ${r.title}`

/**
 * Una fila de la tarjeta de apuntar (006 P3–P4; diseno.md §2–§4 y §6): la casilla delante, el icono de su tipo, el
 * titular y su línea de datos con el día y la hora completos, y debajo lo que no cuadra (en `--danger`, con `error`: no
 * solo color) o lo que puso la app sin que se dijera. Tocar la casilla marca o desmarca; el resto de la fila no hace nada
 * (no hay una acción escondida). Detrás, «Corregir» (lápiz): abre el formulario de siempre relleno; si se guarda allí, la
 * fila queda «Guardado desde su formulario», sin casilla y sin «Corregir». Lo que tiene arreglo en su formulario (el
 * alimento que no está) lleva además su botón de texto, «Elegirlo o crearlo», que abre el mismo formulario.
 */
export function ProposalRow({ row, saved, disabled, onToggle, onCorrect }: { row: Row; saved?: boolean; disabled?: boolean; onToggle(): void; onCorrect?(): void }) {
  const off = !row.checked || saved
  return (
    <li className="chat-prow" data-off={off || undefined} data-saved={saved || undefined} data-key={row.key}>
      {saved ? (
        <span className="chat-prow__lead chat-prow__done-mark" aria-hidden="true">
          <Icon name="check_circle" size="md" />
        </span>
      ) : row.problem ? (
        // Lo que no cuadra no se puede marcar: en su sitio, el mismo hueco, sin casilla que engañe.
        <span className="chat-prow__lead" aria-hidden="true" />
      ) : (
        <Checkbox checked={row.checked} label={`Apuntar ${rowName(row)}`} disabled={disabled} onChange={onToggle} />
      )}
      <span className={`cat-icon cat-${TYPE_CATEGORY[row.type]} chat-prow__icon`}>
        <Icon name={PROPOSAL_ICON[row.type]} size="md" />
      </span>
      <span className="chat-prow__main">
        <span className="chat-prow__title">{row.title}</span>
        <span className="chat-prow__sub">{row.line}</span>
        {saved ? (
          <span className="chat-prow__sub chat-prow__done">Guardado desde su formulario</span>
        ) : (
          <>
            {row.problem && (
              <span className="chat-prow__sub chat-prow__warn">
                <Icon name="error" size="sm" />
                <span>{row.problem.text}</span>
              </span>
            )}
            {row.note && !row.problem && <span className="chat-prow__note">{row.note}</span>}
            {row.problem?.fix === 'pick_food' && onCorrect && (
              <button type="button" className="btn btn--ghost chat-prow__fix" onClick={onCorrect} disabled={disabled}>
                Elegirlo o crearlo
              </button>
            )}
          </>
        )}
      </span>
      {!saved && onCorrect && (
        <button type="button" className="icon-btn chat-prow__edit" aria-label={`Corregir ${rowName(row)}`} onClick={onCorrect} disabled={disabled}>
          <Icon name="edit" size="md" />
        </button>
      )}
    </li>
  )
}
