import { ProviderError, statusKind, toProviderError, type ChatMessage, type ChatRequest, type Provider, type ProviderErrorKind, type StreamEvent, type ToolCall } from '../provider'
import { readSse } from './sse'

/**
 * El adaptador de Claude (Anthropic, D87): la Messages API por trozos, con `fetch` directo desde el móvil. La clave
 * va solo en `x-api-key`; `anthropic-dangerous-direct-browser-access` es lo que deja a la API responder a una
 * página (CORS). Formato de los eventos, de la documentación de «streaming messages»; grabado a mano en
 * `fixtures/anthropic-*.sse`.
 */

export const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'

type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: unknown }
  | { type: 'thinking'; thinking: string; signature: string }
  | { type: 'redacted_thinking'; data: string }

/** Lo que dice el cuerpo de un error: saldo agotado o tope de gasto de la cuenta. */
const QUOTA = /credit balance|usage limits?|billing/i

/** Del tipo de error de Anthropic (en el cuerpo o en un evento `error`) al nuestro. */
function errorTypeKind(type: unknown): ProviderErrorKind {
  if (type === 'authentication_error' || type === 'permission_error') return 'auth'
  if (type === 'overloaded_error' || type === 'api_error' || type === 'rate_limit_error') return 'unavailable'
  return 'bad_response'
}

function httpKind(status: number, body: string): ProviderErrorKind {
  if ((status === 400 || status === 429) && QUOTA.test(body)) return 'quota'
  return statusKind(status)
}

function parseArgs(json: string): unknown {
  if (!json.trim()) return {}
  try {
    return JSON.parse(json)
  } catch {
    return { _raw: json }
  }
}

/** El turno del asistente: `raw` tal cual si lo hay (lleva las firmas de razonamiento); si no, se rehace. */
function assistantContent(m: Extract<ChatMessage, { role: 'assistant' }>): unknown[] {
  if (Array.isArray(m.raw)) return m.raw
  return [...(m.text ? [{ type: 'text', text: m.text }] : []), ...m.toolCalls.map((c) => ({ type: 'tool_use', id: c.id, name: c.name, input: c.args }))]
}

/**
 * Los mensajes en el formato de Anthropic. En la última vuelta, sin herramientas (`tools: []`, tope de `ask`), las
 * consultas ya hechas van como texto: la API no admite bloques `tool_use` sin la lista de herramientas.
 */
function toMessages(messages: ChatMessage[], withTools: boolean): unknown[] {
  const out: unknown[] = []
  for (const m of messages) {
    if (m.role === 'user') out.push({ role: 'user', content: m.text })
    else if (m.role === 'assistant') {
      if (withTools) {
        const content = assistantContent(m)
        if (content.length) out.push({ role: 'assistant', content })
      } else {
        const asked = m.toolCalls.map((c) => `[Consulta ${c.name} ${JSON.stringify(c.args)}]`).join('\n')
        const text = [m.text, asked].filter(Boolean).join('\n\n')
        if (text) out.push({ role: 'assistant', content: text })
      }
    } else if (withTools) {
      out.push({
        role: 'user',
        content: m.results.map((r) => ({ type: 'tool_result', tool_use_id: r.callId, content: r.content, ...(r.isError ? { is_error: true } : {}) })),
      })
    } else {
      out.push({ role: 'user', content: m.results.map((r) => `[Resultado de ${r.name}${r.isError ? ' (error)' : ''}]\n${r.content}`).join('\n\n') })
    }
  }
  return out
}

/** El `fetch` que usa el adaptador (los tests le pasan uno espiado; si no, el del navegador). */
type Fetcher = (url: string, init: RequestInit) => Promise<Response>

export function anthropicProvider(opts: { fetch?: Fetcher } = {}): Provider {
  return {
    id: 'anthropic',
    async *stream(req: ChatRequest): AsyncGenerator<StreamEvent> {
      const withTools = req.tools.length > 0
      const body = {
        model: req.model,
        max_tokens: req.maxOutputTokens,
        system: req.system,
        stream: true,
        messages: toMessages(req.messages, withTools),
        ...(withTools ? { tools: req.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })) } : {}),
      }
      let res: Response
      try {
        res = await (opts.fetch ?? globalThis.fetch)(ANTHROPIC_URL, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': req.apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
          body: JSON.stringify(body),
          signal: req.signal,
        })
      } catch (e) {
        throw toProviderError(e)
      }
      if (!res.ok) {
        // Del cuerpo solo se mira si habla de saldo; su texto no se guarda en ningún sitio.
        const text = await res.text().catch(() => '')
        throw new ProviderError(httpKind(res.status, text), res.status)
      }
      if (!res.body) throw new ProviderError('bad_response')

      const blocks: (Block & { json?: string })[] = []
      let stop: 'end' | 'tool_use' | 'max_tokens' | 'refused' = 'end'
      try {
        for await (const ev of readSse(res.body)) {
          let d: Record<string, unknown>
          try {
            d = JSON.parse(ev.data) as Record<string, unknown>
          } catch {
            throw new ProviderError('bad_response')
          }
          if (!d || typeof d !== 'object') throw new ProviderError('bad_response')
          const type = d.type ?? ev.event
          if (type === 'content_block_start') {
            const b = (d.content_block ?? {}) as Record<string, unknown>
            const i = Number(d.index)
            if (b.type === 'text') blocks[i] = { type: 'text', text: String(b.text ?? '') }
            else if (b.type === 'tool_use') blocks[i] = { type: 'tool_use', id: String(b.id), name: String(b.name), input: {}, json: '' }
            else if (b.type === 'thinking') blocks[i] = { type: 'thinking', thinking: String(b.thinking ?? ''), signature: String(b.signature ?? '') }
            else if (b.type === 'redacted_thinking') blocks[i] = { type: 'redacted_thinking', data: String(b.data ?? '') }
          } else if (type === 'content_block_delta') {
            const b = blocks[Number(d.index)]
            const delta = (d.delta ?? {}) as Record<string, unknown>
            if (!b) continue
            if (delta.type === 'text_delta' && b.type === 'text') {
              const t = String(delta.text ?? '')
              b.text += t
              if (t) yield { type: 'text', delta: t }
            } else if (delta.type === 'input_json_delta' && b.type === 'tool_use') b.json += String(delta.partial_json ?? '')
            else if (delta.type === 'thinking_delta' && b.type === 'thinking') b.thinking += String(delta.thinking ?? '')
            else if (delta.type === 'signature_delta' && b.type === 'thinking') b.signature = String(delta.signature ?? '')
          } else if (type === 'content_block_stop') {
            const b = blocks[Number(d.index)]
            if (b?.type === 'tool_use') {
              b.input = parseArgs(b.json ?? '')
              delete b.json
              const call: ToolCall = { id: b.id, name: b.name, args: b.input }
              yield { type: 'tool_call', call }
            }
          } else if (type === 'message_delta') {
            const reason = (d.delta as Record<string, unknown> | undefined)?.stop_reason
            stop = reason === 'tool_use' ? 'tool_use' : reason === 'max_tokens' ? 'max_tokens' : reason === 'refusal' ? 'refused' : 'end'
          } else if (type === 'message_stop') {
            const raw = blocks.filter((b) => b && !(b.type === 'text' && !b.text))
            yield { type: 'done', stop, raw }
            return
          } else if (type === 'error') {
            throw new ProviderError(errorTypeKind((d.error as Record<string, unknown> | undefined)?.type))
          }
        }
      } catch (e) {
        // La red que se cae con la respuesta ya empezada es una respuesta cortada, no «Sin conexión» (spec, casos límite).
        if (e instanceof TypeError) throw new ProviderError('cut')
        throw toProviderError(e)
      }
      throw new ProviderError('cut')
    },
  }
}
