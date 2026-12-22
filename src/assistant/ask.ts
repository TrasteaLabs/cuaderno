import { listChildren, META_ACTIVE_CHILD, pickActive } from '../domain/children'
import { diffDays, today } from '../domain/dates'
import type { Proposal } from '../domain/spoken'
import type { Entry, IsoDate } from '../domain/types'
import { matchAlarm, type AlarmNotice } from './alarms'
import type { Store } from '../store/records'
import { CiteFilter } from './cite'
import { buildContext, factLines } from './context'
import { fichaAsk, fichaCards, redactFicha, secretValues } from './ficha'
import { systemPrompt } from './instructions'
import { MODELS } from './models'
import { answerOrigin, saveAsQuestion } from './origin'
import {
  MAX_OUTPUT_TOKENS,
  ProviderError,
  toProviderError,
  type ChatMessage,
  type Provider,
  type StreamEvent,
  type Tier,
  type ToolCall,
  type ToolDef,
  type ToolResult,
} from './provider'
import { readKey, readSettings, type MetaStore } from './settings'
import { runTool, runWithoutChild, statusOf, TOOLS, type ToolOutput } from './tools'

/**
 * Una pregunta, de principio a fin (plan del 005, «Una pregunta»): lee los ajustes y la clave, monta lo que sale
 * (instrucciones, contexto, la conversación y la pregunta), y da vueltas con el modelo mientras pida herramientas,
 * con tope. Todo lo que pasa llega como eventos; los fallos, como un evento `error` con lo recibido hasta entonces.
 * Las herramientas son las del cuaderno (`tools/`, P2) salvo que los tests pasen otras (`AskDeps.tools`). Todo
 * resultado pasa por `redactFicha` y el tope de `MAX_RESULT_CHARS` antes de volver al modelo, y la pregunta también
 * va sin números de la Ficha (H28). Antes que nada, la señal de alarma si la pregunta casa con una (H19): sale
 * aunque luego falle el proveedor, no haya clave o no haya conexión. Al acabar, la marca de origen y si se guarda
 * como duda las calcula `origin.ts` según las herramientas usadas (H17, H22), no el modelo. Lo que propone apuntar
 * `propose_entries` llega como `proposal` (006 P2) y no escribe nada: lo apunta la familia desde la tarjeta.
 */

export const MAX_ROUNDS = 6
export const MAX_TOOL_CALLS = 8
export const MAX_RESULT_CHARS = 6000
export const IDLE_TIMEOUT_MS = 60_000

/**
 * Lo que pueden leer las herramientas: sin `create`, `update` ni `remove`, escribir no compila (H13, H26).
 * `getFiles` (metadatos de los archivos, solo lectura) lo necesita `photos` para el día de la foto (`takenAt`, H15).
 */
export type ReadStore = Pick<Store, 'list' | 'get' | 'listWithChildren' | 'count' | 'getFiles'>

/** Las herramientas que se ofrecen al modelo y quien las ejecuta (las del cuaderno, o las de un test). */
export interface AskTools {
  defs: ToolDef[]
  run(call: ToolCall, signal: AbortSignal): Promise<ToolResult & { output?: ToolOutput }>
}

export interface AskInput {
  question: string
  history: ChatMessage[]
  tier: Tier
  signal: AbortSignal
}
export interface AskDeps {
  store: ReadStore & MetaStore
  provider: Provider
  now: Date
  /** Solo en tests: otras herramientas en lugar de las del cuaderno. */
  tools?: AskTools
}

/** `pediatrician` (006 P6): la fila que lleva a «Para el pediatra», que pide `open_pediatrician`. */
export type Card = { kind: 'record'; id: string } | { kind: 'photo'; recordId: string; fileId: string; day: IsoDate; exact: boolean } | { kind: 'pediatrician' }
/** Solo en el móvil: el número nunca va al modelo (H28). */
export interface FichaCard {
  label: string
  value: string
  field: 'ids' | 'insurance'
}
export type Origin = { kind: 'notebook' } | { kind: 'guide'; title: string; sourceTitle: string; url: string; reviewedAt: IsoDate } | { kind: 'ai' }

export interface Answer {
  text: string
  cards: Card[]
  origin: Origin[]
  toolsUsed: string[]
  history: ChatMessage[]
  saveAsQuestion: boolean
  /** Lo que propone apuntar `propose_entries` (006 P2): nada está apuntado hasta que la familia lo confirma. */
  proposals: Proposal[]
}

export type AskEvent =
  | { type: 'alarm'; alarm: AlarmNotice }
  | { type: 'ficha'; card: FichaCard }
  | { type: 'status'; label: string }
  | { type: 'text'; delta: string }
  | { type: 'card'; card: Card }
  | { type: 'fact'; text: string }
  /** `more`: en la misma vuelta que la anterior; es otra parte de lo dicho, no una corrección. */
  | { type: 'proposal'; proposal: Proposal; more?: boolean }
  | { type: 'done'; answer: Answer }
  | { type: 'error'; error: ProviderError; partial: string }

const errorResult = (call: ToolCall, error: string): ToolResult => ({ callId: call.id, name: call.name, content: JSON.stringify({ error }), isError: true })

const safeParse = (s: string): unknown => {
  try {
    return JSON.parse(s)
  } catch {
    return null
  }
}

/** Las últimas preguntas con su respuesta que se siguen mandando al modelo. */
export const MAX_HISTORY_TURNS = 8

/**
 * Lo que se guarda de la conversación para la pregunta siguiente: cada pregunta con su respuesta, sin las consultas a
 * las herramientas ya contestadas (sus resultados llegan a 6.000 caracteres cada uno y, arrastrados, a la cuarta o
 * quinta pregunta la petición pasaba el límite de tokens por minuto del proveedor y el chat dejaba de contestar) ni
 * el razonamiento (`raw`). Si hace falta un dato otra vez, el modelo vuelve a consultarlo. Solo las últimas
 * `MAX_HISTORY_TURNS` preguntas.
 */
export function compactHistory(messages: ChatMessage[]): ChatMessage[] {
  const kept: ChatMessage[] = []
  for (const m of messages) {
    if (m.role === 'user') kept.push(m)
    else if (m.role === 'assistant' && m.toolCalls.length === 0 && m.text.trim()) kept.push({ role: 'assistant', text: m.text, toolCalls: [] })
  }
  let users = 0
  for (let i = kept.length - 1; i >= 0; i--) {
    if (kept[i].role === 'user' && ++users === MAX_HISTORY_TURNS) return kept.slice(i)
  }
  return kept
}

/** Un resultado tal como sale hacia el modelo: sin números de la Ficha y con su tope de caracteres, en JSON válido. */
export function sealResult(content: string, values: string[]): string {
  const clean = redactFicha(content, values)
  if (clean.length <= MAX_RESULT_CHARS) return clean
  let keep = MAX_RESULT_CHARS - 80
  for (;;) {
    const out = JSON.stringify({ truncated: true, note: 'Resultado recortado: pide menos (fechas más cortas, un límite)', partial: clean.slice(0, keep) })
    if (out.length <= MAX_RESULT_CHARS) return out
    keep -= out.length - MAX_RESULT_CHARS + 10
  }
}

/** Un mensaje de la conversación sin números de la Ficha: el texto, los argumentos de las llamadas y los resultados. */
function redactMessage(m: ChatMessage, values: string[]): ChatMessage {
  if (!values.length) return m
  if (m.role === 'user') return { ...m, text: redactFicha(m.text, values) }
  if (m.role === 'tool') return { ...m, results: m.results.map((r) => ({ ...r, content: redactFicha(r.content, values) })) }
  return {
    ...m,
    text: redactFicha(m.text, values),
    toolCalls: m.toolCalls.map((c) => ({ ...c, args: safeParse(redactFicha(JSON.stringify(c.args ?? null), values)) })),
  }
}

/**
 * Los ids de registro que trae un resultado: los `recordId` y el `id` de las filas que son registros (las que llevan
 * `type` o `date`; no los de las dosis del calendario, como `hexa-1`).
 */
function idsIn(value: unknown, out: Set<string>): Set<string> {
  if (Array.isArray(value)) for (const v of value) idsIn(v, out)
  else if (value && typeof value === 'object') {
    const isRecordRow = 'type' in value || 'date' in value
    for (const [k, v] of Object.entries(value)) {
      if ((k === 'recordId' || (k === 'id' && isRecordRow)) && typeof v === 'string') out.add(v)
      else idsIn(v, out)
    }
  }
  return out
}

/** Las herramientas del cuaderno sobre este almacén y esta niña. */
function notebookTools(store: ReadStore, child: Entry<'child'> | null, now: Date, values: string[]): AskTools {
  return {
    defs: TOOLS.map((t) => t.def),
    run: async (call) => (child ? runTool(call, { store, child, now, fichaValues: values }) : runWithoutChild(call)),
  }
}

/** La promesa, o un `AbortError` en cuanto se corte la señal. */
function untilAborted<T>(p: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new DOMException('Parada', 'AbortError'))
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Parada', 'AbortError'))
    signal.addEventListener('abort', onAbort, { once: true })
    p.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

export async function* ask(input: AskInput, deps: AskDeps): AsyncGenerator<AskEvent> {
  const { store, provider, now } = deps
  // Una señal propia: la corta quien pregunta (Parar, atrás) o el reloj de inactividad.
  const ctl = new AbortController()
  const onAbort = () => ctl.abort()
  if (input.signal.aborted) ctl.abort()
  else input.signal.addEventListener('abort', onAbort, { once: true })
  let timer: ReturnType<typeof setTimeout> | undefined
  let timedOut = false
  const arm = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timedOut = true
      ctl.abort()
    }, IDLE_TIMEOUT_MS)
  }
  // `partial`: lo que ha visto la familia, sin las citas `[registro:id]` (`cite.ts`), que se quedan en `cites.ids`.
  let partial = ''
  // El texto de cada vuelta va en su párrafo, como en la conversación (`useConversation`).
  let gap = false
  const addShown = (shown: string) => {
    partial += (gap && partial.trim() && !/\s$/.test(partial) ? '\n\n' : '') + shown
    gap = false
  }
  const cites = new CiteFilter()

  try {
    // La alarma va antes que nada: no depende de los ajustes, de la clave ni de la red (H19).
    // Si no se puede leer la ficha, la alarma sale igual, sin edad (salta de más), y después llega el error.
    let child: Entry<'child'> | null = null
    let childError: unknown = null
    let siblings: string[] = []
    try {
      // El niño abierto en este móvil (017); de sus hermanos solo el nombre de pila, para que el modelo no los confunda.
      const children = await listChildren(store)
      child = pickActive(children, (await store.getMeta(META_ACTIVE_CHILD)) ?? null)
      siblings = children.filter((c) => c.id !== child?.id).map((c) => c.data.name.trim().split(/\s+/)[0])
    } catch (e) {
      childError = e
    }
    const ageDays = child && child.data.born !== false ? diffDays(child.data.birthDate, today(now)) : null
    const alarm = matchAlarm(input.question, ageDays)
    if (alarm) yield { type: 'alarm', alarm }
    if (childError) throw childError

    const settings = await readSettings(store)
    // Apagado: nada sale (H1). Para la pantalla es lo mismo que no tener clave: ir a Ajustes › Asistente.
    if (!settings.enabled) throw new ProviderError('no_key')
    const key = await readKey(store, provider.id)
    if (!key && provider.id !== 'fake') throw new ProviderError('no_key')

    // La Ficha enseña también los números que dan los trámites (D57).
    const procedures = child ? await store.list<'procedure'>({ types: ['procedure'], childId: child.id }) : []
    const values = await secretValues(store, child, procedures)
    // Si pregunta por la Ficha, la tarjeta local sale ya, sin esperar al modelo (el número no pasa por él).
    const shownFicha = new Set(fichaAsk(input.question))
    for (const card of fichaCards(child, [...shownFicha], procedures)) yield { type: 'ficha', card }
    const tools = deps.tools ?? notebookTools(store, child, now, values)
    // «Lo que sabe de vosotros» sale con cada pregunta (H24), también sin números de la Ficha.
    // Si no se pueden leer, la pregunta sigue sin ellos: no son imprescindibles para responder.
    // De la casa (017): lo que la familia le ha contado vale para todos los hermanos.
    const factEntries = await store.list<'family_fact'>({ types: ['family_fact'], order: 'asc' }).catch(() => [])
    const facts = factLines(factEntries).map((f) => redactFicha(f, values))
    const system = systemPrompt(buildContext({ child, now, facts, siblings }))
    let messages: ChatMessage[] = [...input.history.map((m) => redactMessage(m, values)), { role: 'user', text: redactFicha(input.question, values) }]
    const toolsUsed: string[] = []
    const cards: Card[] = []
    const proposals: Proposal[] = []
    let factProposed = false
    // Lo que ha dado cada herramienta usada; la tarjeta local de la Ficha cuenta como cuaderno.
    const origins: (Origin | null)[] = shownFicha.size ? [{ kind: 'notebook' }] : []
    // Los registros que han dado las herramientas en esta conversación: solo esos pueden salir como tarjeta (H16).
    const seen = new Set<string>()
    for (const m of input.history) if (m.role === 'tool') for (const r of m.results) idsIn(safeParse(r.content), seen)

    for (let round = 1; ; round++) {
      // La última vuelta va sin herramientas: tiene que responder con lo que ya tiene.
      const last = round >= MAX_ROUNDS
      const defs = last || !tools ? [] : tools.defs
      let text = ''
      const calls: ToolCall[] = []
      let done: Extract<StreamEvent, { type: 'done' }> | null = null
      arm()
      for await (const ev of provider.stream({
        model: MODELS[provider.id][input.tier],
        system,
        messages,
        tools: defs,
        maxOutputTokens: MAX_OUTPUT_TOKENS[input.tier],
        apiKey: key ?? '',
        signal: ctl.signal,
      })) {
        arm()
        if (ev.type === 'text') {
          text += ev.delta
          const shown = cites.push(ev.delta)
          if (!shown) continue
          addShown(shown)
          // Mientras quien pregunta tiene el evento en la mano, el reloj no corre: no es el proveedor el que tarda.
          clearTimeout(timer)
          yield { type: 'text', delta: shown }
          arm()
        } else if (ev.type === 'tool_call') calls.push(ev.call)
        else done = ev
      }
      clearTimeout(timer)
      // Lo retenido por si era una cita: al acabar la vuelta ya no lo es (y una cita a medias no se enseña).
      const rest = cites.flush()
      if (rest) {
        addShown(rest)
        yield { type: 'text', delta: rest }
      }
      if (!done) throw new ProviderError('cut')
      // Cortada por el tope de tokens: no está acabada, así que no se da por buena (ni se guardará como duda).
      if (done.stop === 'max_tokens') throw new ProviderError('cut')
      // El modelo no ha querido responder: un aviso propio, con Reintentar y sin guardarla como duda.
      if (done.stop === 'refused') throw new ProviderError('refused')
      // Lo que vuelve al modelo en la vuelta siguiente, también sin números de la Ficha (los argumentos de las llamadas
      // los ejecuta la app tal cual llegaron).
      messages = [...messages, redactMessage({ role: 'assistant', text, toolCalls: calls, ...(done.raw !== undefined ? { raw: done.raw } : {}) }, values)]

      if (done.stop !== 'tool_use' || calls.length === 0) {
        // Los registros que cita la respuesta (con `[registro:id]` o con el id a secas), si los dio una herramienta y
        // siguen existiendo (H16).
        for (const id of seen) {
          if (!(cites.ids.has(id) || partial.includes(id)) || cards.some((c) => c.kind === 'record' && c.id === id)) continue
          const e = await store.get(id)
          if (!e || e.deletedAt) continue
          const card: Card = { kind: 'record', id }
          cards.push(card)
          yield { type: 'card', card }
        }
        // Sin texto, sin tarjetas, sin la de la Ficha y sin nada propuesto para apuntar no hay respuesta: es un rechazo callado, no una respuesta vacía.
        if (!partial.trim() && cards.length === 0 && shownFicha.size === 0 && !proposals.some((p) => p.rows.length || p.redirects.length) && !factProposed) throw new ProviderError('refused')
        const origin = answerOrigin(origins)
        // Si la última vuelta solo dio tarjetas (sin texto), la pregunta no se queda sin respuesta en el historial.
        const history = compactHistory(messages)
        if (history.at(-1)?.role === 'user' && partial.trim()) history.push({ role: 'assistant', text: partial, toolCalls: [] })
        yield { type: 'done', answer: { text: partial, cards, origin, toolsUsed, history, saveAsQuestion: saveAsQuestion(origin, 'done', toolsUsed), proposals } }
        return
      }
      if (last) throw new ProviderError('too_many_rounds')

      const known = new Set(defs.map((d) => d.name))
      const results: ToolResult[] = []
      let proposedThisRound = false
      for (const [i, call] of calls.entries()) {
        if (i >= MAX_TOOL_CALLS) results.push(errorResult(call, `Como mucho ${MAX_TOOL_CALLS} herramientas por vuelta`))
        else if (!known.has(call.name)) results.push(errorResult(call, 'Esa herramienta no existe'))
        else {
          let result: ToolResult & { output?: ToolOutput }
          try {
            yield { type: 'status', label: statusOf(call.name) }
            // Con el mismo reloj que el proveedor: una herramienta colgada no deja la pregunta esperando sin fin.
            arm()
            result = await untilAborted(tools.run(call, ctl.signal), ctl.signal)
            clearTimeout(timer)
          } catch {
            clearTimeout(timer)
            if (ctl.signal.aborted) throw new ProviderError('aborted')
            results.push(errorResult(call, 'La herramienta ha fallado'))
            continue
          }
          const { output, ...sent } = result
          results.push({ ...sent, content: sealResult(sent.content, values) })
          if (sent.isError) continue
          if (!toolsUsed.includes(call.name)) toolsUsed.push(call.name)
          if (!output) continue
          idsIn(output.content, seen)
          origins.push(output.origin)
          for (const card of output.cards ?? []) {
            cards.push(card)
            yield { type: 'card', card }
          }
          // Lo que piden a la app `show_ficha_card` y `propose_fact` (tools/local.ts): la tarjeta local y la propuesta.
          const args = (call.args ?? {}) as { field?: unknown; text?: unknown }
          if (call.name === 'show_ficha_card' && (args.field === 'ids' || args.field === 'insurance') && !shownFicha.has(args.field)) {
            shownFicha.add(args.field)
            const own = fichaCards(child, [args.field], procedures)
            for (const card of own) yield { type: 'ficha', card }
            origins.push({ kind: 'notebook' })
            // Sin nada que enseñar, el modelo tiene que saberlo: si no, diría que ahí está.
            if (!own.length) results[results.length - 1] = { callId: call.id, name: call.name, content: JSON.stringify({ result: 'No hay ninguno apuntado en la Ficha: díselo. No se ha enseñado nada' }) }
          }
          if (call.name === 'propose_fact' && typeof args.text === 'string') {
            factProposed = true
            yield { type: 'fact', text: redactFicha(args.text, values) }
          }
          // Lo que propone apuntar `propose_entries` (006 P2): va a la app, no se escribe nada (H1).
          if (output.proposal) {
            // Dos a la vez comparten la hora y, con ella, el id: cada una lleva el suyo.
            const proposal = proposals.some((p) => p.id === output.proposal!.id) ? { ...output.proposal, id: `${output.proposal.id}-${proposals.length + 1}` } : output.proposal
            proposals.push(proposal)
            yield { type: 'proposal', proposal, ...(proposedThisRound ? { more: true } : {}) }
            proposedThisRound = true
          }
        }
      }
      messages = [...messages, { role: 'tool', results }]
      gap = true
    }
  } catch (e) {
    let error = toProviderError(e)
    if (timedOut && error.kind === 'aborted') error = new ProviderError('cut')
    else if (input.signal.aborted) error = new ProviderError('aborted')
    yield { type: 'error', error, partial }
  } finally {
    clearTimeout(timer)
    input.signal.removeEventListener('abort', onAbort)
  }
}
