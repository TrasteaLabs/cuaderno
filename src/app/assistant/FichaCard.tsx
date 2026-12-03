import { Icon } from '../../ui/icons/Icon'
import { copyText } from '../../ui/clipboard'
import { useFeedback } from '../../ui/feedback'
import { to } from '../../domain/paths'
import type { FichaCard as Card } from '../../assistant/ask'
import { useNav } from '../router'

/** La tarjeta local de la Ficha (H28): el número, que no pasa por el asistente, con «Copiar» y «Ver su Ficha». */
export function FichaCard({ card, childName }: { card: Card; childName: string }) {
  const nav = useNav()
  const { toast } = useFeedback()
  return (
    <div className="chat-card chat-local">
      <span className="row__sub">
        {card.label} de {childName}
      </span>
      <span className="chat-local__num">{card.value}</span>
      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={async () => toast((await copyText(card.value)) ? 'Copiado' : 'No se ha podido copiar')}>
          <Icon name="content_copy" size="sm" />
          Copiar
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => nav.push(to.ficha)}>
          Ver su Ficha
        </button>
      </div>
      <p className="faint">Los números de la Ficha no se envían al asistente.</p>
    </div>
  )
}
