import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Screen } from '../../ui/Screen'
import { Icon } from '../../ui/icons/Icon'
import { useBackHandler } from '../../ui/back'
import { to } from '../../domain/paths'
import type { ProviderId } from '../../assistant/provider'
import { useNav } from '../router'
import { useAssistant } from './AssistantContext'
import { Answer } from './Answer'
import { Composer } from './Composer'
import { useConversation, type ConversationDeps } from './useConversation'
import '../doubts/doubts.css'

/**
 * La conversación con el asistente (`/asistente`, 005 P6; diseno.md › «La conversación»). Arriba, volver, «Preguntar»
 * y `more_horiz`, con un menú de M3: «Empezar de nuevo», «Dudas guardadas» y «Ajustes del asistente» (P7); el hilo (la pregunta a la derecha en un velo de tinta, la respuesta a la izquierda sin
 * burbuja); abajo, el campo con la tortuga apoyada. Vacía, el título, qué hace, cuatro preguntas de ejemplo y qué
 * sale del móvil. La conversación no se guarda (H10): vive en `useConversation` mientras la pantalla está en la pila.
 */
const PROVIDER_NAME: Record<ProviderId, string> = { anthropic: 'Claude', openai: 'ChatGPT', gemini: 'Gemini', fake: 'El asistente de prueba' }

/** Lo que se puede estar por encima del final y seguir «al final» (una línea y poco). */
const END_SLACK = 80

export const EXAMPLES = ['¿Cuánto pesaba al mes?', '¿Cuándo le toca la siguiente vacuna?', 'Enséñame la foto de cuando tenía 4 días', '¿Qué alimento le puedo dar hoy?']

export function ConversationScreen({ deps }: { deps?: ConversationDeps } = {}) {
  const nav = useNav()
  const { childName } = useAssistant()
  const c = useConversation(deps)
  const provider = c.provider ? PROVIDER_NAME[c.provider] : 'El asistente'
  const thread = useRef<HTMLDivElement>(null)
  // Mientras se lee una respuesta en voz alta (006 P8, H15), la tortuga del campo está hablando.
  // Cuántas respuestas están leyéndose: al pasar de una a otra, el fin de la primera llega después del inicio de la segunda.
  const [reading, setReading] = useState(false)
  const readers = useRef(0)
  const onReading = useCallback((on: boolean) => {
    readers.current = Math.max(0, readers.current + (on ? 1 : -1))
    setReading(readers.current > 0)
  }, [])

  // Mientras llega la respuesta, el hilo baja con ella solo si se estaba al final: si la familia ha subido a releer,
  // el dedo manda y se queda donde está. Una pregunta nueva sí baja siempre.
  const last = c.turns.at(-1)
  const atEnd = useRef(true)
  useEffect(() => {
    const screen = thread.current?.closest<HTMLElement>('.screen')
    if (!screen) return
    const onScroll = () => (atEnd.current = screen.scrollHeight - screen.scrollTop - screen.clientHeight < END_SLACK)
    screen.addEventListener('scroll', onScroll, { passive: true })
    return () => screen.removeEventListener('scroll', onScroll)
  }, [])
  const count = c.turns.length
  useLayoutEffect(() => {
    const screen = thread.current?.closest<HTMLElement>('.screen')
    if (!screen || !count) return
    screen.scrollTop = screen.scrollHeight
    atEnd.current = true
  }, [count])
  useLayoutEffect(() => {
    const screen = thread.current?.closest<HTMLElement>('.screen')
    if (screen && atEnd.current) screen.scrollTop = screen.scrollHeight
  }, [last?.text, last?.phase, last?.cards.length])

  // Lo que se anuncia al lector de pantalla cuando acaba una respuesta (la línea de pensando ya es role="status").
  const announce = last?.phase === 'done' ? `Respuesta lista${last.saved ? '. Guardada en Dudas' : ''}` : ''

  return (
    <Screen
      title="Preguntar"
      className="chat-screen"
      bodyClass="chat"
      actions={<ChatMenu empty={c.turns.length === 0} onReset={c.reset} onDoubts={() => nav.push(to.doubts())} onSettings={() => nav.push(to.assistantSettings())} />}
    >
      <p className="visually-hidden" role="status">
        {announce}
      </p>
      <div className="chat__thread" ref={thread}>
        {c.turns.length === 0 ? (
          <div className="chat__empty">
            <h1 className="chat__title">¿Qué queréis saber de {childName || 'vuestro bebé'}?</h1>
            <ul className="chat__examples">
              {EXAMPLES.map((q) => (
                <li key={q}>
                  <button type="button" className="chip" onClick={() => c.send(q)}>
                    {q}
                  </button>
                </li>
              ))}
            </ul>
            <p className="faint">Solo sale del móvil lo que pide la pregunta; nunca las fotos ni los números de la Ficha.</p>
          </div>
        ) : (
          c.turns.map((t) => (
            <div key={t.id} className="chat__turn">
              <p className="chat-ask">{t.question}</p>
              <Answer
                turn={t}
                provider={provider}
                childName={childName}
                onRetry={c.retry}
                onSettings={() => nav.push(to.assistantSettings())}
                onAcceptFact={() => void c.acceptFact(t.id)}
                onDeclineFact={() => c.declineFact(t.id)}
                onReading={onReading}
                proposalActions={{
                  toggle: (pid, key) => c.toggleRow(t.id, pid, key),
                  discard: (pid) => c.discardProposal(t.id, pid),
                  commit: (pid) => c.commitProposal(t.id, pid),
                  undo: (pid) => c.undoProposal(t.id, pid),
                  correct: (pid, key) => c.correctRow(t.id, pid, key),
                }}
              />
            </div>
          ))
        )}
      </div>
      <Composer busy={c.busy} deep={c.deep} turtle={reading && c.turtle === 'idle' ? 'speaking' : c.turtle} onDeep={c.setDeep} onSend={c.send} onStop={c.stop} />
    </Screen>
  )
}

/**
 * El menú de la barra (M3): un botón `more_horiz` que abre una lista de acciones bajo él. Se cierra al elegir, al tocar
 * fuera, con Escape y con atrás; el foco va a la primera acción al abrirlo y vuelve al botón al cerrarlo.
 */
function ChatMenu({ empty, onReset, onDoubts, onSettings }: { empty: boolean; onReset: () => void; onDoubts: () => void; onSettings: () => void }) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const close = (focus = true) => {
    setOpen(false)
    if (focus) btn.current?.focus()
  }
  useBackHandler(open, () => close())
  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled])')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
        const at = items.indexOf(document.activeElement as HTMLElement)
        items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus()
        e.preventDefault()
      }
    }
    const outside = (e: Event) => {
      const t = e.target as Node
      if (!menu.current?.contains(t) && !btn.current?.contains(t)) close(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', outside, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', outside, true)
    }
  }, [open])
  const pick = (f: () => void) => () => {
    close(false)
    f()
  }
  return (
    <div className="chat-menu">
      <button type="button" ref={btn} className="icon-btn" aria-label="Más opciones" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="more_horiz" size="lg" />
      </button>
      {open && (
        <div ref={menu} className="chat-menu__list glass--opaque" role="menu" aria-label="Más opciones">
          <button type="button" role="menuitem" className="chat-menu__item" aria-disabled={empty || undefined} onClick={empty ? undefined : pick(onReset)}>
            <Icon name="restart_alt" size="md" />
            Empezar de nuevo
          </button>
          <button type="button" role="menuitem" className="chat-menu__item" onClick={pick(onDoubts)}>
            <Icon name="help" size="md" />
            Dudas guardadas
          </button>
          <button type="button" role="menuitem" className="chat-menu__item" onClick={pick(onSettings)}>
            <Icon name="settings" size="md" />
            Ajustes del asistente
          </button>
        </div>
      )}
    </div>
  )
}
