import { to } from '../../domain/paths'
import { Icon } from '../../ui/icons/Icon'
import { useNav } from '../router'
import { problemText } from './ProblemCard'
import type { DraftRunState } from './useDraftRun'

/**
 * Los fallos de una redacción (cifra de más, sin conexión, cortada, clave u otro), con su causa y su salida, en el bloque.
 * Todos dicen que lo escrito sigue igual (`keep`). `what` cambia las palabras: el pediatra («párrafo», contra «el
 * resumen») y los recuerdos («pie» o «borrador», contra «lo apuntado»). `keepOffline`, si la frase de sin conexión es otra.
 */
type Failing = Extract<DraftRunState, { kind: 'rejected' | 'offline' | 'cut' | 'problem' }>
type What = 'párrafo' | 'pie' | 'borrador'

interface Props {
  state: Failing
  providerName: string
  what: What
  keep: string
  keepOffline?: string
  onRetry(): void
  onDiscard?(): void
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** El texto del fallo (también para la región viva de quien lo pinta) y su icono. */
export function draftProblemMessage(p: Pick<Props, 'state' | 'providerName' | 'what' | 'keep' | 'keepOffline'>) {
  const { state, providerName, what, keep } = p
  const the = what === 'párrafo' ? 'el párrafo' : what === 'pie' ? 'el pie' : 'el borrador'
  const source = what === 'párrafo' ? 'el resumen' : 'lo apuntado'
  // El modelo dejó su razonamiento en el texto (varias frases o en inglés): no hay cifra que enseñar.
  if (state.kind === 'rejected' && state.reason === 'reasoning') {
    return { icon: 'error' as const, text: `La propuesta salió revuelta y no os la enseño; pedid otra. ${keep}` }
  }
  if (state.kind === 'rejected') {
    return { icon: 'error' as const, text: `No os lo enseño: ${what === 'párrafo' ? 'el párrafo' : 'el borrador'} traía una cifra que no está en ${source} (${state.figure}). ${keep}` }
  }
  if (state.kind === 'offline') return { icon: 'cloud_off' as const, text: `Sin conexión: para redactar hace falta internet. ${p.keepOffline ?? keep}` }
  if (state.kind === 'cut') return { icon: 'info' as const, text: `Se ha cortado antes de acabar ${the}. Probad otra vez: ${lower(keep)}` }
  const t = problemText(state.problem, providerName)
  return { icon: t.icon, text: t.title, title: t.title, body: t.text, settings: t.settings }
}

export function DraftProblem(props: Props) {
  const nav = useNav()
  const { state, what } = props
  const m = draftProblemMessage(props)
  const settings = 'settings' in m && m.settings
  return (
    <>
      <p className="draft-warn">
        <Icon name={m.icon} />
        {'title' in m ? (
          <span className="draft-warn__problem">
            <strong>{m.title}</strong>
            <span>{m.body}</span>
          </span>
        ) : (
          <span>{m.text}</span>
        )}
      </p>
      <div className="draft-acts">
        <button type="button" className="btn btn--secondary" onClick={props.onRetry}>
          {state.kind === 'rejected' ? (what === 'párrafo' ? 'Volver a redactar' : 'Otra vez') : 'Reintentar'}
        </button>
        {settings && (
          <button type="button" className="btn btn--ghost" onClick={() => nav.push(to.assistantSettings())}>
            Ajustes del asistente
          </button>
        )}
        {props.onDiscard && (
          <button type="button" className="btn btn--ghost" onClick={props.onDiscard}>
            Descartar
          </button>
        )}
      </div>
    </>
  )
}
