import { Icon } from '../../ui/icons/Icon'
import { MONTHS, parseDate } from '../../domain/dates'
import type { Origin } from '../../assistant/ask'
import { ORIGIN_LABEL } from '../../assistant/origin'

/**
 * La marca de origen de una respuesta (H17), que pone la app según las herramientas usadas, nunca el modelo: «Del
 * cuaderno» (`fact_check`, en `--ink-wash`), la guía con su título, su fuente y su fecha (`auto_stories`, en
 * `--guide-bg`), o «Respuesta de IA, sin revisar» (`info`, con borde discontinuo). Pueden ir varias. El enlace de la
 * fuente de la guía es el único enlace externo de la conversación. `cut`: «Respuesta cortada · no se ha guardado».
 */
export const monthYear = (iso: string) => {
  if (!iso) return ''
  const d = parseDate(iso)
  return `${MONTHS[d.getMonth()]} de ${d.getFullYear()}`
}

export function OriginMark({ marks, cut = false }: { marks: Origin[]; cut?: boolean }) {
  return (
    <div className="chat-origin">
      {cut && (
        <span className="chat-mark chat-mark--line">
          <Icon name="content_cut" size="sm" />
          <span>Respuesta cortada · no se ha guardado</span>
        </span>
      )}
      {!cut &&
        marks.map((o, i) =>
          o.kind === 'guide' ? (
            <span key={i} className="chat-mark chat-mark--guide">
              <Icon name="auto_stories" size="sm" />
              <span>
                Guía: {o.title}
                {o.url ? (
                  <>
                    {' · '}
                    <a href={o.url} target="_blank" rel="noopener noreferrer">
                      {o.sourceTitle}
                      <Icon name="open_in_new" size="sm" />
                    </a>
                  </>
                ) : (
                  ` · ${o.sourceTitle}`
                )}
                {o.reviewedAt && ` · revisada en ${monthYear(o.reviewedAt)}`}
              </span>
            </span>
          ) : o.kind === 'notebook' ? (
            <span key={i} className="chat-mark">
              <Icon name="fact_check" size="sm" />
              <span>{ORIGIN_LABEL.notebook}</span>
            </span>
          ) : (
            <span key={i} className="chat-mark chat-mark--line">
              <Icon name="info" size="sm" />
              <span>{ORIGIN_LABEL.ai}</span>
            </span>
          ),
        )}
    </div>
  )
}
