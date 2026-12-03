import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../../ui/icons/Icon'
import { useFeedback } from '../../ui/feedback'
import { useAssistant } from './AssistantContext'
import { MicButton } from './MicButton'
import { Turtle, type TurtleState } from './Turtle'
import { FLIGHT_TARGET } from './TurtleFlyer'
import { useDictation } from './useDictation'

/**
 * El campo de abajo de la conversación (diseno.md › «La conversación»): fijo y opaco, con «Pensar más» (un chip de
 * interruptor que vale para la siguiente respuesta), el campo (16 px, crece hasta 120) y el botón redondo de enviar,
 * que pasa a «Parar» mientras responde. Encima, apoyada en su borde, la tortuga a 0,75 y sin diana (H8): adonde
 * llega el viaje (`data-flight-target`). Al montar trae escrita la pregunta de la burbuja (`draft`) y la vacía, sin
 * enviarla (H7).
 *
 * El dictado (006 P5, A · En el campo): el micrófono va dentro del campo, a la derecha, si el móvil dicta dentro de él.
 * Lo dicho cae en el campo (lo parcial en `--ink-2`) y **no se envía nunca solo**: al parar, queda con el foco para
 * leerlo. Escuchando, la tortuga escucha y la línea «Escuchando» (`role="status"`) ocupa el sitio de «Pensar más».
 */
export function Composer({ busy, deep, turtle, onDeep, onSend, onStop }: { busy: boolean; deep: boolean; turtle: TurtleState; onDeep(on: boolean): void; onSend(text: string): void; onStop(): void }) {
  const { draft, setDraft } = useAssistant()
  const [text, setText] = useState(draft)
  const field = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const { toast } = useFeedback()
  const dictation = useDictation({
    onText: (t) => {
      setText(t)
      // Con el campo ya en sus 120 px, lo último que se dice se queda a la vista.
      requestAnimationFrame(() => {
        const el = field.current
        if (el) el.scrollTop = el.scrollHeight
      })
    },
    // Al acabar (ya sin solo lectura), el campo con el foco para leerlo y corregirlo antes de enviar.
    onEnd: () => requestAnimationFrame(() => field.current?.focus()),
    onFailed: () => toast('No se ha podido dictar. Probad otra vez o escribidlo.'),
  })
  const listening = dictation.state === 'listening'
  const hasMic = dictation.state !== 'unsupported' && dictation.state !== 'no_language'
  useEffect(() => {
    if (draft) setDraft('')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al llegar: la pregunta de la burbuja ya está en el campo
  }, [])
  // El campo crece con el texto hasta 120 px: con `field-sizing` donde lo hay; si no (Safari del iPhone), midiéndolo.
  useLayoutEffect(() => {
    const el = field.current
    if (!el || (typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content'))) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight + 2, parseFloat(getComputedStyle(el).maxHeight) || el.scrollHeight + 2)}px`
  }, [text])
  const empty = !text.trim()
  const send = () => {
    // Escuchando no se envía: primero se para y se lee (H10).
    if (busy || empty || listening) return
    onSend(text)
    setText('')
  }
  return (
    <div className="chat-composer">
      <span className="chat-perch" {...{ [FLIGHT_TARGET]: '' }}>
        <Turtle state={listening ? 'listening' : turtle} size={0.75} mirror />
      </span>
      {dictation.state === 'no_permission' && (
        <div className="chat-mic-note" role="status">
          <span>Cuaderno no tiene permiso para el micrófono. Dadlo en los ajustes del sistema, en Permisos. Mientras, podéis escribir o usar el micrófono del teclado.</span>
          <button type="button" className="btn btn--text" onClick={() => void dictation.openSettings('permission')}>
            Abrir los ajustes del sistema
          </button>
        </div>
      )}
      <div className="chat-composer__more">
        {listening ? (
          <span className="chat-composer__listen" role="status">
            Escuchando
          </span>
        ) : (
          <>
            <button type="button" className="chip" role="switch" aria-checked={deep} onClick={() => onDeep(!deep)}>
              <Icon name="psychology" size="sm" />
              Pensar más
            </button>
            {deep && <span className="faint chat-composer__help">Solo la siguiente respuesta. Tarda y cuesta más.</span>}
          </>
        )}
      </div>
      <div className="chat-composer__row">
        <label htmlFor={id} className="visually-hidden">
          Vuestra pregunta
        </label>
        <div className="chat-field" data-mic={hasMic || undefined} data-listening={listening || undefined}>
          <textarea
            id={id}
            ref={field}
            rows={1}
            value={text}
            className={listening && dictation.partial ? 'is-partial' : undefined}
            // Escuchando, el campo es del dictado: lo tecleado a la vez se perdería con el siguiente parcial.
            readOnly={listening}
            placeholder="Preguntad o contad algo"
            enterKeyHint="send"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
          />
          <MicButton state={dictation.state} onStart={() => void dictation.start(text)} onStop={() => void dictation.stop()} />
        </div>
        {busy ? (
          <button type="button" className="chat-send" aria-label="Parar la respuesta" onClick={onStop}>
            <Icon name="stop" size="md" filled />
          </button>
        ) : (
          <button type="button" className="chat-send" aria-label="Enviar" aria-disabled={empty || listening || undefined} onClick={send}>
            <Icon name="arrow_upward" size="md" />
          </button>
        )}
      </div>
    </div>
  )
}
