import { Icon } from '../../ui/icons/Icon'
import type { FactState } from './useConversation'

/**
 * «¿Lo apunto?» (H24): el asistente propone un hecho para «Lo que sabe de vosotros» y solo se guarda si se acepta.
 * Aceptado, una línea lo dice; cambiarlo o quitarlo (con «Deshacer») es de Ajustes › Asistente (P7): desde aquí el
 * asistente no puede borrar (H26).
 */
export function FactProposal({ text, state, onAccept, onDecline }: { text: string; state: FactState; onAccept(): void; onDecline(): void }) {
  if (state === 'declined') return null
  if (state === 'accepted')
    return (
      <p className="chat-note" role="status">
        <Icon name="check" size="sm" />
        Apuntado en «Lo que sabe de vosotros»
      </p>
    )
  return (
    <div className="chat-card chat-propose">
      <span className="row__sub">¿Lo apunto en «Lo que sabe de vosotros»?</span>
      <span>{text}</span>
      <div className="btn-row">
        <button type="button" className="btn btn--primary" onClick={onAccept}>
          Apuntar
        </button>
        <button type="button" className="btn btn--ghost" onClick={onDecline}>
          No
        </button>
      </div>
    </div>
  )
}
