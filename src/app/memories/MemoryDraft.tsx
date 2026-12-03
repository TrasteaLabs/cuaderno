import { useEffect, useId, useRef } from 'react'
import { Icon } from '../../ui/icons/Icon'
import { useFeedback } from '../../ui/feedback'
import { AiMark } from '../assistant/AiMark'
import { DraftProblem, draftProblemMessage } from '../assistant/DraftProblem'
import { TurtlePerch } from '../assistant/TurtlePerch'
import { useDraftRun } from '../assistant/useDraftRun'
import { useChild } from '../child'
import './memoryDraft.css'

/**
 * «Proponer un pie» y «Redactar el mes» (007, H1-H11), diseño A · Debajo del campo: un botón tonal sin icono bajo su campo
 * y, al pedirlo, un bloque de cristal con la tortuga apoyada y pensando, la propuesta como texto (no es un campo: se edita
 * al «Usar», en el campo de siempre) con la marca de IA, y «Usar», «Otra vez» y «Descartar». Nada se guarda aquí: el
 * borrador vive en el formulario hasta el «Guardar» de siempre. Sin el asistente encendido no existe (ni hueco). Quien
 * lo monta decide qué se envía (`text`, ya con `redactFicha`), si es el bloque abierto (solo uno a la vez) y qué hace
 * «Usar» (poner el texto en su campo y llevarle el foco).
 */

const COPY = {
  caption: { button: 'Proponer un pie', title: 'Propuesta de pie', busy: 'Redactando el pie con lo escrito', lines: 2, what: 'pie' as const, none: 'Escribid antes algo del recuerdo (título, texto, con quién o dónde) y os propongo un pie.' },
  month: { button: 'Redactar el mes', title: 'Propuesta para el mes', busy: 'Redactando el mes con lo apuntado', lines: 4, what: 'borrador' as const, none: 'Este mes aún no tiene nada apuntado: cuando haya algo, os redacto el mes.' },
}

const KEEP = 'Lo que ya escribisteis sigue igual.'

export function MemoryDraft({
  kind,
  text,
  chips,
  value,
  onUse,
  open,
  onOpen,
  onClose,
}: {
  kind: 'caption' | 'month'
  /** Lo que se enviaría (ya con `redactFicha`); `null`: nada que contar (H3, H7). */
  text: string | null
  /** Solo el mes: lo que entra. */
  chips?: string[]
  /** El campo de ahora. */
  value: string
  /** Pone el texto en el campo (y le lleva el foco). */
  onUse(text: string): void
  open: boolean
  onOpen(): void
  /** Cierra el bloque (Descartar, Parar, Usar). */
  onClose(): void
}) {
  const child = useChild()
  const { confirm } = useFeedback()
  const { state, run, reset, enabled, providerName } = useDraftRun(kind === 'month' ? 'draftMonth' : 'draftCaption', { current: text ?? '' })
  const block = useRef<HTMLDivElement>(null)
  const askBtn = useRef<HTMLButtonElement>(null)
  const asked = useRef<string | null>(null)
  const hintId = useId()
  const copy = COPY[kind]

  // Si otro bloque pasa a estar abierto (o este se cierra por fuera), la petición de este se corta.
  const idle = state.kind === 'idle'
  useEffect(() => {
    if (!open && !idle) reset()
  }, [open, idle, reset])
  // Lo pedido (y su propuesta, su espera o su fallo) deja de valer si lo que se envía cambia: otro mes, otro texto.
  useEffect(() => {
    if (!idle && asked.current !== (text ?? '')) reset()
  }, [idle, text, reset])
  // Al aparecer, a la vista; y el foco no se pierde al desmontarse el botón que se tocó ni el que se descarta.
  const showingNow = open && state.kind !== 'idle'
  const wasShowing = useRef(false)
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body
    if (showingNow) {
      block.current?.scrollIntoView?.({ block: 'nearest' })
      if (!wasShowing.current && lost) block.current?.focus({ preventScroll: true })
    } else if (wasShowing.current && lost) askBtn.current?.focus()
    wasShowing.current = showingNow
  }, [showingNow])

  if (!enabled) return null

  const ask = () => {
    if (text === null) return
    asked.current = text
    onOpen()
    run(text)
  }
  const discard = () => {
    reset()
    onClose()
  }
  const use = async (proposal: string) => {
    if (value.trim()) {
      const ok = await confirm({
        title: '¿Sustituir lo que habéis escrito?',
        text: 'Vuestro texto se cambiará por la propuesta.',
        confirm: 'Sustituir',
        cancel: 'Mejor no',
      })
      if (!ok) return
    }
    onUse(proposal)
    reset()
    onClose()
  }

  const showing = open && state.kind !== 'idle'
  let body = null
  if (showing) {
    if (state.kind === 'busy') {
      body = (
        <>
          <p className="mem-draft__status" aria-hidden="true">
            {copy.busy}
          </p>
          <div className="mem-draft__skeleton" aria-hidden="true">
            {Array.from({ length: copy.lines }, (_, i) => (
              <span key={i} className={`skeleton mem-draft__line mem-draft__line--${i}`} />
            ))}
          </div>
          <div className="mem-draft__acts">
            <button type="button" className="btn btn--ghost" onClick={discard}>
              Parar
            </button>
          </div>
        </>
      )
    } else if (state.kind === 'done') {
      body = (
        <>
          <h3 className="mem-draft__title">{copy.title}</h3>
          <p className="mem-draft__text">{state.text}</p>
          <AiMark />
          <div className="mem-draft__acts">
            <button type="button" className="btn btn--primary" onClick={() => void use(state.text)}>
              Usar
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => text !== null && ((asked.current = text), run(text))}>
              Otra vez
            </button>
            <button type="button" className="btn btn--ghost" onClick={discard}>
              Descartar
            </button>
          </div>
        </>
      )
    } else {
      body = <DraftProblem state={state} providerName={providerName} what={copy.what} keep={KEEP} onRetry={() => text !== null && ((asked.current = text), run(text))} onDiscard={discard} />
    }
  }

  // Una región viva montada siempre, para que el lector de pantalla anuncie cada cambio (una que nace con su texto no se anuncia).
  const live = !showing
    ? ''
    : state.kind === 'busy'
      ? copy.busy
      : state.kind === 'done'
        ? `${copy.title} lista`
        : draftProblemMessage({ state, providerName, what: copy.what, keep: KEEP }).text
  return (
    <div className="mem-draft">
      <p className="visually-hidden" role="status">
        {live}
      </p>
      {!showing && (
        <>
          <button ref={askBtn} type="button" className="btn btn--secondary mem-draft__ask" aria-disabled={text === null || undefined} aria-describedby={hintId} onClick={ask}>
            {copy.button}
          </button>
          {text === null ? (
            <p id={hintId} className="field__hint mem-draft__hint">
              <Icon name="info" size="sm" /> {copy.none}
            </p>
          ) : (
            <p id={hintId} className="field__hint mem-draft__hint">
              {kind === 'caption'
                ? `Envía a ${providerName} lo escrito y la edad de ${child.data.name} ese día; nunca la foto.`
                : `Envía a ${providerName} lo apuntado este mes y la edad de ${child.data.name}; nunca las fotos.`}
              {chips && chips.length > 0 && <span className="mem-draft__chips"> {chips.join(' · ')}</span>}
            </p>
          )}
        </>
      )}
      {showing && (
        <div ref={block} tabIndex={-1} className="mem-draft__focus">
          <TurtlePerch screen="recuerdo" state={state.kind === 'busy' ? 'thinking' : undefined}>
            <section className="mem-draft__block" aria-label={copy.title}>
              {body}
            </section>
          </TurtlePerch>
        </div>
      )}
    </div>
  )
}
