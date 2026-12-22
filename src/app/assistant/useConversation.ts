import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AlarmNotice } from '../../assistant/alarms'
import type { AskEvent, AskInput, AskDeps, Card, FichaCard, Origin } from '../../assistant/ask'
import { readActiveChild } from '../../domain/children'
import type { Proposal, ProposalRow, ProposalType } from '../../domain/spoken'
import type { ChatMessage, Provider, ProviderErrorKind, ProviderId, StreamEvent, Tier } from '../../assistant/provider'
import { putDraft } from '../editor/handoff'
import { useServices } from '../services'
import { useAssistant } from './AssistantContext'
import type { TurtleState } from './Turtle'

/**
 * La conversación de la pantalla «Preguntar» (005 P6; plan › «Rutas y pantallas»): vive mientras la pantalla está en
 * la pila y no se guarda en ningún sitio (H10). Cada pregunta pasa por `ask` (cargado con `import()` al enviar la
 * primera: quien no pregunta no descarga el asistente) con el proveedor elegido en este móvil, también cargado al
 * enviar. «Parar», volver atrás (desmontar) y cambiar de proveedor cortan la petición en curso; cambiar de proveedor,
 * además, empieza de nuevo. «Pensar más» vale para una sola petición (H5). Al acabar bien, si su marca lo pide, la
 * respuesta se guarda como duda (H22) con `writes.ts`, la única forma de escribir del asistente (H26).
 *
 * 006 P3: cada propuesta de apuntar trae el estado de su tarjeta (`entries`): las filas con su casilla, y si está
 * abierta, apuntada (con los ids, para abrirlos y para «Deshacer») o descartada. «Apuntar» y «Deshacer» pasan por
 * `commitProposal` y `undoCommitted` de `writes.ts`; antes de apuntar, cada fila pasa la comprobación de su
 * formulario (`check`: lo que el otro móvil haya apuntado mientras tanto), como al guardar a mano.
 *
 * 006 P4: «Corregir» deja el borrador de la fila en `handoff.ts` para el formulario de siempre; si se guarda allí, la
 * fila queda «Guardado desde su formulario» (`saved`, con su id) y sale de «Apuntar». Cerrar sin guardar no cambia nada.
 */

type TurnPhase = 'thinking' | 'speaking' | 'done' | 'error' | 'stopped'
export type FactState = 'proposed' | 'accepted' | 'declined'
type EntryCardStatus = 'open' | 'saving' | 'committed' | 'discarded'

/** La tarjeta de una propuesta (006 P3): lo que se ve y lo que se ha apuntado desde ella. */
export interface EntryCard {
  /** Las filas tal como están ahora: marcadas o no, y con el aviso que haya salido al apuntar. */
  rows: ProposalRow[]
  status: EntryCardStatus
  /** Los registros apuntados desde esta tarjeta, en el orden de sus filas (`keys`). */
  ids: string[]
  keys: string[]
  /** Las filas guardadas desde su formulario con «Corregir» (P4), con el id de lo guardado: no entran en «Apuntar». */
  saved: Record<string, string>
  /** La hora en que se apuntó («17:31»). */
  at: string | null
}

/** Lo que devuelve «Apuntar»: los ids y el tipo de cada uno, para el aviso. */
export interface Committed {
  ids: string[]
  types: ProposalType[]
}

export interface Turn {
  id: number
  question: string
  tier: Tier
  alarm: AlarmNotice | null
  ficha: FichaCard[]
  /** Lo que mira mientras piensa («Mirando sus medidas»). */
  status: string | null
  text: string
  cards: Card[]
  fact: { text: string; state: FactState } | null
  /** Lo que propone apuntar (006 P2): nada está apuntado hasta «Apuntar» en la tarjeta (P3). */
  proposals: Proposal[]
  /** Su tarjeta, por id de propuesta (P3). */
  entries: Record<string, EntryCard>
  origin: Origin[] | null
  saved: boolean
  error: ProviderErrorKind | null
  phase: TurnPhase
}

export interface Conversation {
  turns: Turn[]
  busy: boolean
  /** La tortuga del campo: pensando mientras espera, hablando mientras llegan las palabras (H8). */
  turtle: TurtleState
  deep: boolean
  setDeep(on: boolean): void
  send(question: string): void
  stop(): void
  retry(): void
  reset(): void
  acceptFact(turnId: number): Promise<void>
  declineFact(turnId: number): void
  /** Marca o desmarca una fila de la tarjeta; una fila con aviso no se marca. */
  toggleRow(turnId: number, proposalId: string, key: string): void
  /** «Descartar»: no se apunta nada. */
  discardProposal(turnId: number, proposalId: string): void
  /** «Apuntar» lo marcado; `null` si no se ha apuntado nada (nada marcado o un aviso nuevo). */
  commitProposal(turnId: number, proposalId: string): Promise<Committed | null>
  /** «Deshacer»: quita lo apuntado desde esa tarjeta y la deja como estaba; cuántos ha quitado (0 si ya no había nada). */
  undoProposal(turnId: number, proposalId: string): Promise<number>
  /** «Corregir» (P4): deja el borrador de la fila para su formulario y da la clave de `?propuesta=`; `null` si no se puede. */
  correctRow(turnId: number, proposalId: string, key: string): string | null
  provider: ProviderId | null
}

type AskFn = (input: AskInput, deps: AskDeps) => AsyncIterable<AskEvent>

export interface ConversationDeps {
  /** El proveedor (los tests pasan el de mentira con su `fetch` espiado). */
  load?: (id: ProviderId) => Promise<Provider>
  ask?: AskFn
  now?: () => Date
}

/*
 * Herramientas de prueba (`__demo.chat`, `src/dev/demo.ts`): una conversación guionizada en lugar de `ask`, y el
 * proveedor de mentira de desarrollo, que responde según la pregunta. Fuera de desarrollo nadie los pone.
 */
let demoAsk: ((question: string, tier: Tier, signal: AbortSignal) => AsyncIterable<AskEvent>) | null = null
export function setDemoAsk(fn: typeof demoAsk) {
  demoAsk = fn
}
let devFake: (() => Provider) | null = null
export function setDevFakeProvider(fn: typeof devFake) {
  devFake = fn
}

async function defaultLoad(id: ProviderId): Promise<Provider> {
  if (id === 'fake' && devFake) return devFake()
  return (await import('../../assistant/providers')).loadProvider(id)
}

/** Un proveedor que se carga al primer uso: así la alarma sale antes aunque cargarlo falle (H19). */
function lazyProvider(id: ProviderId, load: (id: ProviderId) => Promise<Provider>): Provider {
  let p: Promise<Provider> | null = null
  return {
    id,
    async *stream(req): AsyncGenerator<StreamEvent> {
      p ??= load(id)
      yield* (await p).stream(req)
    },
  }
}

const blank = (id: number, question: string, tier: Tier): Turn => ({
  id,
  question,
  tier,
  alarm: null,
  ficha: [],
  status: null,
  text: '',
  cards: [],
  fact: null,
  proposals: [],
  entries: {},
  origin: null,
  saved: false,
  error: null,
  phase: 'thinking',
})

export function useConversation(deps: ConversationDeps = {}): Conversation {
  const { store } = useServices()
  const { settings } = useAssistant()
  const provider = settings?.provider ?? null
  const [turns, setTurns] = useState<Turn[]>([])
  const [deep, setDeep] = useState(false)
  const ctl = useRef<AbortController | null>(null)
  const history = useRef<ChatMessage[]>([])
  const nextId = useRef(1)
  const alive = useRef(true)
  // Las dependencias son las del primer montaje (los tests las pasan fijas).
  const [fixedDeps] = useState(deps)

  const patch = useCallback((id: number, fn: (t: Turn) => Partial<Turn>) => {
    if (!alive.current) return
    setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...fn(t) } : t)))
  }, [])

  const abort = useCallback(() => {
    ctl.current?.abort()
    ctl.current = null
  }, [])

  // Salir con atrás desmonta la pantalla: se corta lo que esté en curso y no se guarda nada.
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      ctl.current?.abort()
    }
  }, [])

  const reset = useCallback(() => {
    abort()
    history.current = []
    setTurns([])
    setDeep(false)
  }, [abort])

  // Cambiar de proveedor empieza la conversación de nuevo (caso límite de la spec).
  const lastProvider = useRef(provider)
  useEffect(() => {
    if (lastProvider.current !== null && provider !== lastProvider.current) reset()
    lastProvider.current = provider
  }, [provider, reset])

  const send = useCallback(
    (raw: string) => {
      const question = raw.trim()
      if (!question || ctl.current) return
      const tier: Tier = deep ? 'deep' : 'fast'
      // «Pensar más» vale solo para esta petición.
      setDeep(false)
      const c = new AbortController()
      ctl.current = c
      const id = nextId.current++
      setTurns((ts) => [...ts, blank(id, question, tier)])
      const d = fixedDeps
      const now = d.now?.() ?? new Date()
      const providerId: ProviderId = provider ?? 'fake'
      // El texto de cada vuelta del modelo va en su párrafo: tras una herramienta, el siguiente trozo no se pega al anterior.
      let afterTool = false
      void (async () => {
        try {
          const events = demoAsk
            ? demoAsk(question, tier, c.signal)
            : (d.ask ?? (await import('../../assistant/ask')).ask)(
                { question, history: history.current, tier, signal: c.signal },
                { store, provider: lazyProvider(providerId, d.load ?? defaultLoad), now },
              )
          for await (const ev of events) {
            if (!alive.current) return
            switch (ev.type) {
              case 'alarm':
                patch(id, () => ({ alarm: ev.alarm }))
                break
              case 'ficha':
                patch(id, (t) => ({ ficha: [...t.ficha, ev.card] }))
                break
              case 'status':
                afterTool = true
                patch(id, () => ({ status: ev.label }))
                break
              case 'text': {
                const gap = afterTool
                afterTool = false
                patch(id, (t) => ({ text: t.text + (gap && t.text.trim() && !/\s$/.test(t.text) ? '\n\n' : '') + ev.delta, phase: 'speaking', status: null }))
                break
              }
              case 'card':
                patch(id, (t) => ({ cards: [...t.cards, ev.card] }))
                break
              case 'fact':
                patch(id, () => ({ fact: { text: ev.text, state: 'proposed' } }))
                break
              case 'proposal':
                // Una sola tarjeta por respuesta (pendiente de P2): si el modelo propone otra vez, la nueva sustituye a
                // la que aún no se ha tocado, para no apuntar dos veces lo mismo; una ya apuntada (o apuntándose) se queda. Dos en la
                // misma vuelta (`more`) son dos partes de lo dicho: se quedan las dos.
                patch(id, (t) => {
                  const kept = t.proposals.filter((p) => t.entries[p.id] && (ev.more || !['open', 'discarded'].includes(t.entries[p.id].status)))
                  const entries = Object.fromEntries(kept.map((p) => [p.id, t.entries[p.id]]))
                  return {
                    proposals: [...kept, ev.proposal],
                    entries: { ...entries, [ev.proposal.id]: { rows: ev.proposal.rows.map((r) => ({ ...r })), status: 'open', ids: [], keys: [], saved: {}, at: null } },
                  }
                })
                break
              case 'done': {
                history.current = ev.answer.history
                if (ctl.current === c) ctl.current = null
                patch(id, () => ({ phase: 'done', origin: ev.answer.origin, status: null }))
                if (ev.answer.saveAsQuestion && !demoAsk) {
                  const { saveQuestion } = await import('../../assistant/writes')
                  const saved = await saveQuestion(store, ev.answer, { question, provider: providerId, tier, now }).catch((e: unknown) => {
                    console.error(e)
                    return null
                  })
                  if (saved) patch(id, () => ({ saved: true }))
                } else if (ev.answer.saveAsQuestion) patch(id, () => ({ saved: true }))
                return
              }
              case 'error':
                if (ctl.current === c) ctl.current = null
                patch(id, () => ({ phase: ev.error.kind === 'aborted' ? 'stopped' : 'error', error: ev.error.kind, status: null }))
                return
            }
          }
          // Se acabó sin `done` ni `error`: como cortada.
          if (ctl.current === c) ctl.current = null
          patch(id, (t) => (t.phase === 'done' ? {} : { phase: 'error', error: 'cut', status: null }))
        } catch (e) {
          // Parada (Parar, atrás): no es un fallo.
          if (!c.signal.aborted) console.error(e)
          if (ctl.current === c) ctl.current = null
          patch(id, () => (c.signal.aborted ? { phase: 'stopped', error: null, status: null } : { phase: 'error', error: 'unavailable', status: null }))
        } finally {
          if (ctl.current === c) ctl.current = null
          // Para que `busy` se recalcule aunque el último parche no cambiara nada.
          if (alive.current) setTurns((ts) => [...ts])
        }
      })()
    },
    [deep, provider, store, patch, fixedDeps],
  )

  const stop = useCallback(() => abort(), [abort])

  const retry = useCallback(() => {
    const last = turns.at(-1)
    if (!last || ctl.current) return
    setTurns((ts) => ts.slice(0, -1))
    send(last.question)
  }, [turns, send])

  const acceptFact = useCallback(
    async (turnId: number) => {
      const t = turns.find((x) => x.id === turnId)
      if (!t?.fact || t.fact.state !== 'proposed') return
      const { acceptFact: accept } = await import('../../assistant/writes')
      const saved = await accept(store, t.fact.text, fixedDeps.now?.() ?? new Date())
      if (saved) patch(turnId, (x) => ({ fact: x.fact && { ...x.fact, state: 'accepted' } }))
    },
    [turns, store, patch, fixedDeps],
  )
  const declineFact = useCallback((turnId: number) => patch(turnId, (x) => ({ fact: x.fact && { ...x.fact, state: 'declined' } })), [patch])

  const patchCard = useCallback(
    (turnId: number, pid: string, fn: (c: EntryCard) => Partial<EntryCard>) =>
      patch(turnId, (t) => (t.entries[pid] ? { entries: { ...t.entries, [pid]: { ...t.entries[pid], ...fn(t.entries[pid]) } } } : {})),
    [patch],
  )
  // La tarjeta tal como está ahora: «Deshacer» llega desde el aviso, creado cuando la tarjeta aún no estaba apuntada.
  // Al pintarla y no en un efecto de después: con el móvil cargado, un toque en «Apuntar» nada más guardar desde «Corregir»
  // veía la tarjeta de antes, con esa fila aún por apuntar, y no se apuntaba nada (028).
  const latest = useRef(turns)
  useLayoutEffect(() => {
    latest.current = turns
  }, [turns])
  const cardOf = useCallback((turnId: number, pid: string) => latest.current.find((t) => t.id === turnId)?.entries[pid] ?? null, [])
  // Las tarjetas que están apuntando o deshaciendo ahora: `latest` no ve «saving» hasta el render, y un doble toque
  // apuntaría dos veces (revisor-de-datos, P3).
  const working = useRef(new Set<string>())

  const toggleRow = useCallback(
    (turnId: number, pid: string, key: string) =>
      patchCard(turnId, pid, (c) => (c.status !== 'open' || c.saved[key] ? {} : { rows: c.rows.map((r) => (r.key === key && !r.problem ? { ...r, checked: !r.checked } : r)) })),
    [patchCard],
  )
  const discardProposal = useCallback((turnId: number, pid: string) => patchCard(turnId, pid, (c) => (c.status === 'open' ? { status: 'discarded' } : {})), [patchCard])

  const commitProposal = useCallback(
    async (turnId: number, pid: string): Promise<Committed | null> => {
      const card = cardOf(turnId, pid)
      const key = `${turnId}:${pid}`
      if (!card || card.status !== 'open' || working.current.has(key)) return null
      const chosen = card.rows.filter((r) => r.checked && !r.problem && !card.saved[r.key])
      if (!chosen.length) return null
      working.current.add(key)
      patchCard(turnId, pid, () => ({ status: 'saving' }))
      try {
        const child = await readActiveChild(store)
        if (!child) throw new Error('Sin perfil')
        const { moduleOf } = await import('../types/registry')
        // La comprobación de su formulario (un sueño que choca con otro ya apuntado, quizá desde el otro móvil).
        const problems = new Map<string, string>()
        for (const r of chosen) {
          const err = await moduleOf(r.type).editor?.check?.(r.draft as never, { store, child, existing: null })
          if (err) problems.set(r.key, err)
        }
        if (problems.size) {
          patchCard(turnId, pid, (c) => ({
            status: 'open',
            rows: c.rows.map((r) => {
              const text = problems.get(r.key)
              return text ? { ...r, checked: false, problem: { code: r.type === 'sleep' ? 'overlap' : 'invalid', text } } : r
            }),
          }))
          return null
        }
        const { commitProposal: commit } = await import('../../assistant/writes')
        const now = fixedDeps.now?.() ?? new Date()
        const ids = await commit(store, child, chosen, now)
        for (const type of new Set(chosen.map((r) => r.type))) moduleOf(type).editor?.afterSave?.({ store, child })
        const at = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        patchCard(turnId, pid, () => ({ status: 'committed', ids, keys: chosen.map((r) => r.key), at }))
        return { ids, types: chosen.map((r) => r.type) }
      } catch (e) {
        patchCard(turnId, pid, () => ({ status: 'open' }))
        throw e
      } finally {
        working.current.delete(key)
      }
    },
    [cardOf, patchCard, store, fixedDeps],
  )

  const undoProposal = useCallback(
    async (turnId: number, pid: string): Promise<number> => {
      const card = cardOf(turnId, pid)
      const key = `${turnId}:${pid}`
      if (!card || card.status !== 'committed' || !card.ids.length || working.current.has(key)) return 0
      working.current.add(key)
      try {
        const { undoCommitted } = await import('../../assistant/writes')
        await undoCommitted(store, card.ids)
        const child = await readActiveChild(store)
        if (child) {
          const { moduleOf } = await import('../types/registry')
          for (const type of new Set(card.rows.filter((r) => card.keys.includes(r.key)).map((r) => r.type))) moduleOf(type).editor?.afterSave?.({ store, child })
        }
        patchCard(turnId, pid, () => ({ status: 'open', ids: [], keys: [], at: null }))
        return card.ids.length
      } finally {
        working.current.delete(key)
      }
    },
    [cardOf, patchCard, store],
  )

  const correctRow = useCallback(
    (turnId: number, pid: string, key: string): string | null => {
      // La tarjeta de este render, la que se está viendo: `latest` se pone al día en un efecto y un toque con el
      // móvil cargado puede llegar antes (salió en el `check`).
      const card = turns.find((t) => t.id === turnId)?.entries[pid]
      const row = card?.rows.find((r) => r.key === key)
      if (!card || card.status !== 'open' || !row || card.saved[key]) return null
      // Lo guarda el formulario, con su guardado de siempre; la tarjeta solo se entera y saca la fila de «Apuntar».
      return putDraft(row.draft, (id) =>
        patchCard(turnId, pid, (c) => ({ saved: { ...c.saved, [key]: id }, rows: c.rows.map((r) => (r.key === key ? { ...r, checked: false } : r)) })),
      )
    },
    [turns, patchCard],
  )

  const last = turns.at(-1)
  const busy = !!last && (last.phase === 'thinking' || last.phase === 'speaking')
  const turtle: TurtleState = busy ? (last.phase === 'speaking' ? 'speaking' : 'thinking') : 'idle'
  return useMemo(
    () => ({ turns, busy, turtle, deep, setDeep, send, stop, retry, reset, acceptFact, declineFact, toggleRow, discardProposal, commitProposal, undoProposal, correctRow, provider }),
    [turns, busy, turtle, deep, send, stop, retry, reset, acceptFact, declineFact, toggleRow, discardProposal, commitProposal, undoProposal, correctRow, provider],
  )
}
