import { Icon } from '../../ui/icons/Icon'
import type { IconName } from '../../ui/icons/names'
import type { ProviderErrorKind } from '../../assistant/provider'

/**
 * Los errores de una pregunta (H12): un texto por caso que dice la causa y la salida, en la tarjeta de error de la
 * casa, en el sitio de la respuesta y con la pregunta conservada encima. Sin reproches ni exclamaciones.
 */
export type Problem = Exclude<ProviderErrorKind, 'cut' | 'aborted'>

export function problemText(kind: Problem, provider: string): { icon: IconName; title: string; text: string; settings: boolean } {
  switch (kind) {
    case 'no_key':
      return { icon: 'key', title: 'Falta la clave', text: `Pegad la clave de ${provider} en Ajustes › Asistente.`, settings: true }
    case 'auth':
      return { icon: 'key', title: `${provider} no acepta la clave`, text: 'Pegad una nueva en Ajustes › Asistente.', settings: true }
    case 'quota':
      return { icon: 'payments', title: `La cuenta de ${provider} no tiene saldo`, text: 'Recargadla o subid el tope de gasto en su web.', settings: false }
    case 'offline':
      return { icon: 'cloud_off', title: 'Sin conexión', text: 'El asistente necesita internet para responder.', settings: false }
    case 'unavailable':
      return { icon: 'cloud_off', title: `${provider} no contesta`, text: 'Probad dentro de unos minutos.', settings: false }
    case 'too_many_rounds':
      return { icon: 'info', title: 'No he llegado a una respuesta', text: 'Probad con una pregunta más concreta.', settings: false }
    case 'refused':
      return {
        icon: 'info',
        title: 'El asistente no ha querido responder a esto',
        text: 'Probad a preguntarlo de otra forma. Si es de salud, consultadlo con su pediatra.',
        settings: false,
      }
    case 'bad_response':
    default:
      return { icon: 'info', title: `No entiendo lo que ha respondido ${provider}`, text: 'Probad otra vez.', settings: false }
  }
}

export function ProblemCard({ kind, provider, onRetry, onSettings }: { kind: Problem; provider: string; onRetry(): void; onSettings(): void }) {
  const p = problemText(kind, provider)
  return (
    <div className="chat-card chat-problem" role="alert">
      <div className="chat-problem__head">
        <Icon name={p.icon} size="md" />
        <span>{p.title}</span>
      </div>
      <p className="muted">{p.text}</p>
      <div className="btn-row">
        {p.settings && (
          <button type="button" className="btn btn--primary" onClick={onSettings}>
            Ir a Ajustes
          </button>
        )}
        <button type="button" className={`btn ${p.settings ? 'btn--secondary' : 'btn--primary'}`} onClick={onRetry}>
          Reintentar
        </button>
      </div>
    </div>
  )
}
