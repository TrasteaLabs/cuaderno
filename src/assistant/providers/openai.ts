import { ProviderError, statusKind, toProviderError, type ChatMessage, type ChatRequest, type Provider, type ProviderErrorKind, type StreamEvent } from '../provider'
import { readSse } from './sse'

/**
 * El adaptador de ChatGPT (OpenAI, D87): la Responses API por trozos, nunca `chat/completions` ni un punto de
 * entrada «compatible» (H29). Cada petición lleva `store: false` (OpenAI no guarda la conversación) y pide el
 * razonamiento cifrado (`reasoning.encrypted_content`) para devolverlo en la vuelta siguiente sin que nada quede
 * guardado allí. La clave va solo en `Authorization`. Formato de los eventos, de la documentación de «streaming
 * responses»; grabado a mano en `fixtures/openai-*.sse`.
 */

export const OPENAI_URL = 'https://api.openai.com/v1/responses'

/** El `fetch` que usa el adaptador (los tests le pasan uno espiado; si no, el del navegador). */
type Fetcher = (url: string, init: RequestInit) => Promise<Response>

type Item = Record<string, unknown>

/** Del código de error de OpenAI (en el cuerpo, en un evento `error` o en `response.failed`) al nuestro. */
function codeKind(code: unknown): ProviderErrorKind {
  if (code === 'insufficient_quota') return 'quota'
  if (code === 'invalid_api_key') return 'auth'
  if (code === 'rate_limit_exceeded' || code === 'server_error' || code === 'server_is_overloaded' || code === 'slow_down') return 'unavailable'
  return 'bad_response'
}

function httpKind(status: number, body: string): ProviderErrorKind {
  return statusKind(status, status === 429 && /insufficient_quota/.test(body))
}

function parseArgs(json: string): unknown {
  if (!json.trim()) return {}
  try {
    return JSON.parse(json)
  } catch {
    return { _raw: json }
  }
}

/**
 * Lo que devolvió el modelo, para la vuelta siguiente. Con `store: false` no hay nada guardado a lo que apuntar:
 * los mensajes y las llamadas van sin su `id` ni su `status`; el razonamiento va entero, con su contenido cifrado.
 */
function replayItem(item: Item): Item {
  if (item.type === 'reasoning') return item
  const { id: _id, status: _status, ...rest } = item
  return rest
}

function toInput(messages: ChatMessage[]): Item[] {
  const out: Item[] = []
  for (const m of messages) {
    if (m.role === 'user') out.push({ type: 'message', role: 'user', content: m.text })
    else if (m.role === 'assistant') {
      if (Array.isArray(m.raw)) out.push(...(m.raw as Item[]).map(replayItem))
      else {
        if (m.text) out.push({ type: 'message', role: 'assistant', content: m.text })
        for (const c of m.toolCalls) out.push({ type: 'function_call', call_id: c.id, name: c.name, arguments: JSON.stringify(c.args) })
      }
    } else for (const r of m.results) out.push({ type: 'function_call_output', call_id: r.callId, output: r.content })
  }
  return out
}

export function openaiProvider(opts: { fetch?: Fetcher } = {}): Provider {
  return {
    id: 'openai',
    async *stream(req: ChatRequest): AsyncGenerator<StreamEvent> {
      const body = {
        model: req.model,
        instructions: req.system,
        input: toInput(req.messages),
        stream: true,
        store: false,
        include: ['reasoning.encrypted_content'],
        max_output_tokens: req.maxOutputTokens,
        ...(req.tools.length
          ? { tools: req.tools.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.parameters, strict: false })) }
          : {}),
      }
      let res: Response
      try {
        res = await (opts.fetch ?? globalThis.fetch)(OPENAI_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${req.apiKey}` },
          body: JSON.stringify(body),
          signal: req.signal,
        })
      } catch (e) {
        throw toProviderError(e)
      }
      if (!res.ok) {
        // Del cuerpo solo se mira si habla de saldo; su texto (que puede llevar parte de la clave) no se guarda.
        const text = await res.text().catch(() => '')
        throw new ProviderError(httpKind(res.status, text), res.status)
      }
      if (!res.body) throw new ProviderError('bad_response')

      const items: Item[] = []
      let calls = 0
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
          if (type === 'response.output_text.delta') {
            const t = String(d.delta ?? '')
            if (t) yield { type: 'text', delta: t }
          } else if (type === 'response.output_item.done') {
            const item = (d.item ?? {}) as Item
            items.push(item)
            if (item.type === 'function_call') {
              calls++
              yield { type: 'tool_call', call: { id: String(item.call_id), name: String(item.name), args: parseArgs(String(item.arguments ?? '')) } }
            }
          } else if (type === 'response.completed') {
            yield { type: 'done', stop: calls ? 'tool_use' : 'end', raw: items }
            return
          } else if (type === 'response.incomplete') {
            const reason = ((d.response as Item | undefined)?.incomplete_details as Item | undefined)?.reason
            yield { type: 'done', stop: reason === 'max_output_tokens' ? 'max_tokens' : reason === 'content_filter' ? 'refused' : calls ? 'tool_use' : 'end', raw: items }
            return
          } else if (type === 'response.failed') {
            throw new ProviderError(codeKind(((d.response as Item | undefined)?.error as Item | undefined)?.code))
          } else if (type === 'error') {
            throw new ProviderError(codeKind(d.code ?? (d.error as Item | undefined)?.code))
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
