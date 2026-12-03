import { AiMark } from '../assistant/AiMark'
import { DraftProblem, draftProblemMessage } from '../assistant/DraftProblem'
import { setDraftProvider, useDraftRun } from '../assistant/useDraftRun'

export { setDraftProvider }

/**
 * «Redactar con la tortuga» (006 P7, H19; diseño §18 y «Estados» › Redactar): el primer bloque de «Para el pediatra»
 * con el asistente activado (apagado, no existe). Dice qué hace y qué envía; al tocar el botón carga con `import()`
 * `draftSummary` y el proveedor (la pantalla no los arrastra, `layers.test.ts`) y manda **solo** el texto del resumen.
 * Redactado, el párrafo va en un campo editable con la marca «Redactado por IA, revisadlo» y «Quitar»: el párrafo vive en
 * la pantalla (`draft`/`onDraft`), que lo pone en «Enseñar» y «Compartir», y no se guarda. Si trae una cifra que no
 * está, no se enseña y se dice cuál. Salir de la pantalla corta la petición. La tortuga apoyada piensa mientras redacta
 * (`onBusy`, para quien la pinta).
 */

const KEEP = 'Lo de abajo está completo sin él.'
const KEEP_OFFLINE = 'El resumen de abajo está completo sin él.'

export function DraftBlock({ text, draft, onDraft, onBusy }: { text: string; draft: string | null; onDraft(t: string | null): void; onBusy?(busy: boolean): void }) {
  const { state, run, enabled, providerName: name } = useDraftRun('draftSummary', { onBusy, onDone: onDraft, current: text })
  if (!enabled) return null

  let body
  if (state.kind === 'busy') {
    body = (
      <>
        <p className="ped-draft__status" aria-hidden="true">
          Redactando con las cifras de abajo
        </p>
        <div className="ped-draft__skeleton" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`skeleton ped-draft__line ped-draft__line--${i}`} />
          ))}
        </div>
      </>
    )
  } else if (draft !== null) {
    body = (
      <>
        <h2 className="ped-draft__title" id="ped-draft-title">
          Para leerlo de un vistazo
        </h2>
        <textarea aria-labelledby="ped-draft-title" className="input ped-draft__text" value={draft} onChange={(e) => onDraft(e.target.value)} />
        <div className="ped-draft__acts">
          <AiMark />
          <button type="button" className="btn btn--ghost" onClick={() => onDraft(null)}>
            Quitar
          </button>
        </div>
      </>
    )
  } else if (state.kind === 'rejected' || state.kind === 'offline' || state.kind === 'cut' || state.kind === 'problem') {
    body = <DraftProblem state={state} providerName={name} what="párrafo" keep={KEEP} keepOffline={KEEP_OFFLINE} onRetry={() => run(text)} />
  } else {
    body = (
      <>
        <h2 className="ped-draft__title">Un párrafo para leerlo de un vistazo</h2>
        <p className="ped-draft__text-intro muted">
          Envía las cifras de abajo a {name}, sin fotos ni Ficha. Podéis cambiarlo antes de compartir.
        </p>
        <div className="ped-draft__acts">
          <button type="button" className="btn btn--secondary" onClick={() => run(text)}>
            Redactar con la tortuga
          </button>
        </div>
      </>
    )
  }
  // Una sola región viva, montada siempre, para que el lector de pantalla anuncie cada cambio (una que nace ya con su
  // texto no se anuncia en muchos).
  const live = state.kind === 'busy' ? 'Redactando con las cifras de abajo' : draft !== null || state.kind === 'idle' || state.kind === 'done' ? '' : draftProblemMessage({ state, providerName: name, what: 'párrafo', keep: KEEP, keepOffline: KEEP_OFFLINE }).text
  return (
    <section className="ped-draft glass" aria-label="Redactar con la tortuga" aria-busy={state.kind === 'busy' || undefined}>
      <p className="visually-hidden" role="status">
        {live}
      </p>
      {body}
    </section>
  )
}
