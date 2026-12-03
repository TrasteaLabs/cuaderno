import { Icon } from '../../ui/icons/Icon'
import { useChild } from '../child'
import { useServices } from '../services'
import { GuideBlock, GuideSource } from '../guides/Guide'
import { PROCEDURE_STATUS_LABEL } from '../../domain/kinds'
import { effectiveDue, procedureReviewedAt, templateFor } from '../../domain/procedures'
import { homeOf } from '../../domain/region'
import { formatLongDate } from '../../domain/dates'
import type { Entry, ProcedureStatus } from '../../domain/types'
import { haptic } from '../../native/haptics'
import { aidById } from '../../content/aids'
import { AidProcedureGuide } from './Aids'

const STATUSES: ProcedureStatus[] = ['pendiente', 'en_curso', 'hecho', 'no_aplica']

/** En el detalle de un trámite: cambiar el estado de un toque y la guía de la plantilla. */
export function ProcedureGuide({ p }: { p: Entry<'procedure'> }) {
  const aid = aidById(p.data.templateId)
  return aid ? <AidProcedureGuide p={p} a={aid} /> : <TemplateGuide p={p} />
}

function TemplateGuide({ p }: { p: Entry<'procedure'> }) {
  const child = useChild()
  const { store } = useServices()
  const home = homeOf(child)
  const t = templateFor(p.data.templateId, home)
  const due = effectiveDue(p.data, child.data)

  async function setStatus(status: ProcedureStatus) {
    if (status === p.data.status) return
    await store.update<'procedure'>(p.id, { data: { ...p.data, status, history: [...p.data.history, { status, at: new Date().toISOString() }] } })
    haptic()
  }

  return (
    <>
      <div className="chips" role="radiogroup" aria-label="Estado" style={{ marginTop: 20 }}>
        {STATUSES.map((s) => (
          <button key={s} className="chip" role="radio" aria-checked={p.data.status === s} onClick={() => void setStatus(s)}>
            {PROCEDURE_STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {due && !p.data.dueDate && (p.data.status === 'pendiente' || p.data.status === 'en_curso') && <p className="muted" style={{ marginBottom: 0 }}>Plazo: {formatLongDate(due)}</p>}
      {t && (
        <div style={{ marginTop: 20 }}>
          <GuideBlock
            footer={
              <>
                {t.url && (
                  <a className="guide__link" href={t.url} target="_blank" rel="noopener noreferrer">
                    Web oficial <Icon name="open_in_new" size="sm" />
                  </a>
                )}
                <GuideSource sources={[{ title: t.source }]} reviewedAt={procedureReviewedAt(t.id, home)} />
              </>
            }
          >
            <dl className="guide-facts">
              <dt>Cuándo</dt>
              <dd>{t.when}</dd>
              <dt>Dónde</dt>
              <dd>{t.where}</dd>
              {t.documents.length > 0 && (
                <>
                  <dt>Qué llevar</dt>
                  <dd>
                    <ul className="guide__list">
                      {t.documents.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </dd>
                </>
              )}
              {t.notes && (
                <>
                  <dt>Conviene saber</dt>
                  <dd>{t.notes}</dd>
                </>
              )}
            </dl>
          </GuideBlock>
        </div>
      )}
    </>
  )
}
