import type { TypeModule, TypeView } from '../registry'
import { icon } from '../shared'
import { Block, Facts } from '../view'
import { ModelText } from '../../assistant/ModelText'
import { formatLongDate } from '../../../domain/dates'
import type { Entry, QuestionOrigin } from '../../../domain/types'
import { questionOriginLabel, questionSpec } from '../../../domain/types/question'
import { Switch } from '../../../ui/Switch'
import { useFeedback } from '../../../ui/feedback'
import { useServices } from '../../services'

/**
 * La duda (005, H22) en la hoja de registro: la pregunta es el título; debajo, la respuesta, de dónde sale (la guía con
 * su fuente y su fecha, el cuaderno o «Respuesta de IA, sin revisar»), la marca del pediatra y quién preguntó. Se
 * elimina con «Deshacer» como cualquier registro; no tiene formulario: la marca del pediatra es un interruptor de la
 * propia hoja (P7), que se ve marcado en la lista de Dudas.
 */

/** «Para preguntar al pediatra» (H23): cambia solo esa marca, sobre lo que ya tenía la duda. */
function PediatricianSwitch({ entry: e }: { entry: Entry<'question'> }) {
  const { store } = useServices()
  const { toast } = useFeedback()
  return (
    <ul className="group doubt-switch">
      <li>
        <Switch
          checked={e.data.forPediatrician === true}
          label="Para preguntar al pediatra"
          detail="Queda marcada en Dudas"
          onChange={(v) =>
            // Sobre lo que tiene ahora la duda (puede haber cambiado en el otro móvil desde que se pintó la hoja).
            void (async () => {
              const current = (await store.get<'question'>(e.id)) ?? e
              await store.update<'question'>(e.id, { data: { ...current.data, forPediatrician: v } })
            })().catch((err) => {
              console.error(err)
              toast('No se ha podido cambiar. Probad otra vez.')
            })
          }
        />
      </li>
    </ul>
  )
}

function OriginLine({ o }: { o: QuestionOrigin }) {
  if (o.kind !== 'guide') return <li>{questionOriginLabel(o)}</li>
  return (
    <li>
      {questionOriginLabel(o)}
      {o.url ? (
        <>
          {' · '}
          <a className="guide__link" href={o.url} target="_blank" rel="noopener noreferrer">
            {o.sourceTitle}
          </a>
        </>
      ) : o.sourceTitle ? (
        ` · ${o.sourceTitle}`
      ) : null}
      {o.reviewedAt ? <span className="faint"> · revisada el {formatLongDate(o.reviewedAt)}</span> : null}
    </li>
  )
}

const questionView: TypeView<'question'> = {
  editable: () => false,
  removedText: () => 'Duda eliminada',
  Body: ({ entry: e }) => {
    const origin = Array.isArray(e.data.origin) ? e.data.origin : []
    return (
      <>
        {typeof e.data.answer === 'string' && e.data.answer.trim() ? (
          <div className="entry__text">
            <ModelText text={e.data.answer} />
          </div>
        ) : null}
        {origin.length > 0 && (
          <Block label="De dónde sale">
            <ul className="entry__text">
              {origin.map((o, i) => (
                <OriginLine key={i} o={o} />
              ))}
            </ul>
          </Block>
        )}
        <PediatricianSwitch entry={e} />
        <Facts items={[['Preguntó', e.data.author]]} />
      </>
    )
  },
}

export const questionModule: TypeModule<'question'> = { spec: questionSpec, icon, view: questionView }
