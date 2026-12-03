import { Icon } from '../../ui/icons/Icon'
import type { AlarmNotice as Notice } from '../../assistant/alarms'
import { monthYear } from './OriginMark'

/**
 * El aviso fijo de una señal de alarma (H19, D89): lo escribe Cuaderno (`src/content/alarms.ts`), no el asistente, y
 * sale antes que cualquier texto del modelo, también si el proveedor falla o no hay conexión. En `--danger-soft`, con
 * `emergency`, la acción en el titular, «Llamar al 112» si la regla lo lleva y su fuente.
 */
export function AlarmNotice({ alarm }: { alarm: Notice }) {
  const { rule, source } = alarm
  return (
    <div className="chat-alarm" role="alert">
      <div className="chat-alarm__head">
        <Icon name="emergency" size="md" />
        <span>{rule.title}</span>
      </div>
      <p>{rule.text}</p>
      {rule.call && (
        <div className="btn-row">
          <a className="btn btn--primary" href={`tel:${rule.call}`}>
            <Icon name="call" size="sm" />
            Llamar al {rule.call}
          </a>
        </div>
      )}
      <p className="chat-alarm__src">
        Aviso de Cuaderno, no del asistente · Fuente:{' '}
        {source.url ? (
          <a href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title}
          </a>
        ) : (
          source.title
        )}{' '}
        · revisado en {monthYear(rule.reviewedAt)}
      </p>
    </div>
  )
}
