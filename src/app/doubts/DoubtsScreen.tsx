import { useState } from 'react'
import { formatCompactDate, formatShortDate, today } from '../../domain/dates'
import { defaultPeriodStart } from '../../domain/pediatrician'
import { to } from '../../domain/paths'
import type { Entry, QuestionOrigin } from '../../domain/types'
import { questionOriginLabel } from '../../domain/types/question'
import { normalizeText } from '../../store/text'
import { Icon } from '../../ui/icons/Icon'
import { EmptyState, PageHead, Screen } from '../../ui/Screen'
import { Row } from '../../ui/rows'
import { useAssistant } from '../assistant/AssistantContext'
import { TurtlePerch } from '../assistant/TurtlePerch'
import { useChild } from '../child'
import { useNav } from '../router'
import { useLive } from '../services'
import './doubts.css'

/**
 * Dudas (`/dudas`, 005 P7, H23; diseno.md › «Dudas»): las preguntas de crianza que el asistente guardó solas, de la más
 * nueva a la más vieja, con un buscador y el filtro «Para el pediatra». Cada una se abre en su hoja de registro, donde
 * se marca para el pediatra y se elimina con «Deshacer». Todo es local: no cambia sin conexión. La tortuga se apoya en
 * la lista, por debajo del buscador y los chips, sin burbuja (es de consulta). Con el filtro «Para el pediatra», arriba,
 * una fila que lleva al resumen para el pediatra (006 P6, H16), desde la última revisión o consulta.
 */
export function DoubtsScreen() {
  const nav = useNav()
  const { settings } = useAssistant()
  const enabled = !!settings?.enabled
  const child = useChild()
  // Las dudas son de cada niño (017).
  const { data: all, error } = useLive(({ store }) => store.list<'question'>({ types: ['question'], childId: child.id, order: 'desc' }), [child.id], ['question'])
  const { data: visits } = useLive(({ store }) => store.list<'health'>({ types: ['health'], childId: child.id }), [child.id], ['health'])
  const [q, setQ] = useState('')
  const [ped, setPed] = useState(false)

  const failed = !!error && !all
  const marked = all?.filter((d) => d.data.forPediatrician === true).length ?? 0
  const needle = normalizeText(q.trim())
  const shown = (all ?? []).filter((d) => (!ped || d.data.forPediatrician === true) && (!needle || normalizeText(`${d.data.question ?? ''} ${d.data.answer ?? ''}`).includes(needle)))

  const askButton = enabled && (
    <button type="button" className="btn btn--primary doubts__ask" onClick={() => nav.push(to.assistant())}>
      Hacer una pregunta
    </button>
  )

  return (
    <Screen title="Dudas">
      <PageHead title="Dudas" />
      {failed ? (
        <div className="doubts__error glass" role="alert">
          <Icon name="error" size="lg" />
          <p>No se han podido leer las dudas. Vuestros datos no se han tocado: cerrad la app y volved a abrirla.</p>
        </div>
      ) : all && all.length === 0 ? (
        <EmptyState
          icon={<Icon name="help" size="xl" />}
          title="Aún no hay dudas guardadas."
          text={askButton ? undefined : 'El asistente está apagado en este móvil.'}
          action={
            askButton || (
              <button type="button" className="btn btn--secondary" onClick={() => nav.push(to.assistantSettings())}>
                Ir a Ajustes › Asistente
              </button>
            )
          }
        />
      ) : (
        <>
          <label className="search-field search-field--bar doubts__search">
            <Icon name="search" size="md" />
            <input className="search-field__input" type="search" placeholder="Buscar en las dudas" aria-label="Buscar en las dudas" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="chips" role="group" aria-label="Qué dudas">
            <button type="button" className="chip" aria-pressed={!ped} onClick={() => setPed(false)}>
              Todas
            </button>
            <button type="button" className="chip" aria-pressed={ped} onClick={() => setPed(true)}>
              <Icon name="stethoscope" size="sm" />
              {all ? `Para el pediatra · ${marked}` : 'Para el pediatra'}
            </button>
          </div>

          {ped && all && <PediatricianRow marked={marked} since={visits ? defaultPeriodStart(visits, child.data.birthDate, today()).from : null} onOpen={() => nav.push(to.pediatrician())} />}

          {!all ? (
            <TurtlePerch screen="dudas">
              <ul className="list group doubts__list doubts__skeleton" aria-busy="true" aria-label="Las dudas, llegando">
                {[0, 1, 2, 3].map((i) => (
                  <li key={i} aria-hidden="true">
                    <span className="skeleton doubts__skeleton-title" />
                    <span className="skeleton doubts__skeleton-sub" />
                  </li>
                ))}
              </ul>
            </TurtlePerch>
          ) : shown.length > 0 ? (
            <>
              <TurtlePerch screen="dudas">
                <ul className="list group doubts__list">
                  {shown.map((d) => (
                    <Row key={d.id} title={String(d.data.question ?? 'Duda')} sub={<DoubtMeta d={d} />} onClick={() => nav.push(to.entry(d.id))} />
                  ))}
                </ul>
              </TurtlePerch>
              {askButton}
            </>
          ) : (
            <div className="doubts__empty">
              <p className="doubts__empty-title">{needle ? `Ninguna duda con «${q.trim()}».` : 'No habéis marcado ninguna para el pediatra.'}</p>
              {!needle && <p className="muted">Se marcan al abrir una duda.</p>}
              {needle && askButton}
            </div>
          )}
        </>
      )}
    </Screen>
  )
}

/** Con el filtro «Para el pediatra»: la fila que abre el resumen, con lo que trae y desde cuándo. */
function PediatricianRow({ marked, since, onOpen }: { marked: number; since: string | null; onOpen: () => void }) {
  const what = marked > 0 ? `${marked === 1 ? 'Esta duda' : `Estas ${marked} dudas`}, con sus medidas, vacunas, sueño y alimentos` : 'Sus medidas, vacunas, sueño y alimentos'
  return (
    <ul className="list group doubts__pediatrician">
      <Row cat="health" icon={<Icon name="stethoscope" size="lg" />} title="Preparar lo del pediatra" sub={since ? `${what} desde el ${formatCompactDate(since)}` : what} onClick={onOpen} />
    </ul>
  )
}

/** De dónde sale, en una palabra: la guía si la hay; si no, lo primero que diga su marca. */
function originText(origin: unknown): string | null {
  const list = Array.isArray(origin) ? (origin as QuestionOrigin[]) : []
  const guide = list.find((o) => o.kind === 'guide')
  if (guide) return `Guía: ${questionOriginLabel(guide)}`
  const ai = list.find((o) => o.kind === 'ai')
  return ai ? questionOriginLabel(ai) : list[0] ? questionOriginLabel(list[0]) : null
}

/** Debajo de la pregunta: la fecha, su origen y, si la tiene, «Para el pediatra» con su icono (no solo color). */
function DoubtMeta({ d }: { d: Entry<'question'> }) {
  const parts = [d.date ? formatShortDate(d.date) : null, originText(d.data.origin)].filter(Boolean)
  return (
    <span className="doubts__meta">
      <span>{parts.join(' · ')}</span>
      {d.data.forPediatrician === true && (
        <span className="doubts__ped">
          <Icon name="stethoscope" size="sm" />
          Para el pediatra
        </span>
      )}
    </span>
  )
}
