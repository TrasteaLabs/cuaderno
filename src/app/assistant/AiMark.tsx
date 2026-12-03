import { Icon } from '../../ui/icons/Icon'

/** La marca «Redactado por IA, revisadlo» (borde discontinuo e `info`): en el bloque del borrador y bajo el campo donde se usó. Nunca se guarda. */
export function AiMark() {
  return (
    <span className="ai-mark">
      <Icon name="info" size="sm" />
      Redactado por IA, revisadlo
    </span>
  )
}
