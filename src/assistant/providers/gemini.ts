import { ProviderError, statusKind, toProviderError, type ChatMessage, type ChatRequest, type Provider, type ProviderErrorKind, type StreamEvent, type ToolResult } from '../provider'
import { readSse } from './sse'

/**
 * El adaptador de Gemini (Google, D87): `streamGenerateContent` con `alt=sse`, la API propia de Google y nunca su
 * punto de entrada «compatible con OpenAI» (H29). La clave va solo en `x-goog-api-key`, nunca en `?key=` (la URL
 * acaba en registros). Las firmas de razonamiento (`thoughtSignature`) se devuelven tal cual en `raw`. Formato, de
 * la documentación de `generateContent` y de «function calling»; grabado a mano en `fixtures/gemini-*.sse`.
 */

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/'
export const geminiUrl = (model: string): string => `${BASE}${encodeURIComponent(model)}:streamGenerateContent?alt=sse`

/** El `fetch` que usa el adaptador (los tests le pasan uno espiado; si no, el del navegador). */
type Fetcher = (url: string, init: RequestInit) => Promise<Response>

type Part = Record<string, unknown>
interface Content {
  role: 'user' | 'model'
  parts: Part[]
}

/** Los ids que pone el adaptador cuando Gemini no da uno: no se le devuelven. */
const OWN_ID = 'gemini-'
/** Los finishReason de un bloqueo (de seguridad, de contenido o de cita) y la pregunta bloqueada: no ha querido responder. */
const REFUSED = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION', 'IMAGE_SAFETY', 'BLOCKED'])

function httpKind(status: number, body: string): ProviderErrorKind {
  if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(body)) return 'auth'
  // Un 429 de Gemini dice «quota» tanto por ritmo como por tope: solo es saldo si habla de créditos o prepago.
  return statusKind(status, status === 429 && /prepay|credits/i.test(body))
}

function toResponse(r: ToolResult): Record<string, unknown> {
  let value: unknown
  try {
    value = JSON.parse(r.content)
  } catch {
    value = r.content
  }
  if (r.isError) return { error: value }
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : { result: value }
}

function toContents(messages: ChatMessage[]): Content[] {
  const out: Content[] = []
  for (const m of messages) {
    if (m.role === 'user') out.push({ role: 'user', parts: [{ text: m.text }] })
    else if (m.role === 'assistant') {
      if (m.raw && typeof m.raw === 'object' && Array.isArray((m.raw as Content).parts)) out.push(m.raw as Content)
      else {
        const parts: Part[] = [...(m.text ? [{ text: m.text }] : []), ...m.toolCalls.map((c) => ({ functionCall: { name: c.name, args: c.args } }))]
        if (parts.length) out.push({ role: 'model', parts })
      }
    } else {
      out.push({
        role: 'user',
        parts: m.results.map((r) => ({ functionResponse: { ...(r.callId.startsWith(OWN_ID) ? {} : { id: r.callId }), name: r.name, response: toResponse(r) } })),
      })
    }
  }
  return out
}

const isPlainText = (p: Part | undefined): p is { text: string } => !!p && typeof p.text === 'string' && Object.keys(p).length === 1

export function geminiProvider(opts: { fetch?: Fetcher } = {}): Provider {
  return {
    id: 'gemini',
    async *stream(req: ChatRequest): AsyncGenerator<StreamEvent> {
      const body = {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: toContents(req.messages),
        generationConfig: { maxOutputTokens: req.maxOutputTokens },
        ...(req.tools.length
          ? { tools: [{ functionDeclarations: req.tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.parameters })) }] }
          : {}),
      }
      let res: Response
      try {
        res = await (opts.fetch ?? globalThis.fetch)(geminiUrl(req.model), {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': req.apiKey },
          body: JSON.stringify(body),
          signal: req.signal,
        })
      } catch (e) {
        throw toProviderError(e)
      }
      if (!res.ok) {
        // Del cuerpo solo se mira si habla de la clave o del saldo; su texto no se guarda en ningún sitio.
        const text = await res.text().catch(() => '')
        throw new ProviderError(httpKind(res.status, text), res.status)
      }
      if (!res.body) throw new ProviderError('bad_response')

      const raw: Part[] = []
      let calls = 0
      let finish: string | null = null
      try {
        for await (const ev of readSse(res.body)) {
          let d: Record<string, unknown>
          try {
            d = JSON.parse(ev.data) as Record<string, unknown>
          } catch {
            throw new ProviderError('bad_response')
          }
          if (!d || typeof d !== 'object') throw new ProviderError('bad_response')
          if (d.error) {
            const err = d.error as Record<string, unknown>
            throw new ProviderError(httpKind(Number(err.code) || 500, ev.data))
          }
          const candidate = (d.candidates as Record<string, unknown>[] | undefined)?.[0]
          if (!candidate) {
            // Una pregunta bloqueada llega sin candidatos y con el motivo: se acaba sin texto.
            if ((d.promptFeedback as Record<string, unknown> | undefined)?.blockReason) finish = 'BLOCKED'
            continue
          }
          const parts = ((candidate.content as Content | undefined)?.parts ?? []) as Part[]
          for (const part of parts) {
            if (part.functionCall) {
              const fc = part.functionCall as Record<string, unknown>
              const id = typeof fc.id === 'string' && fc.id ? fc.id : `${OWN_ID}${calls}`
              calls++
              raw.push(part)
              yield { type: 'tool_call', call: { id, name: String(fc.name), args: fc.args ?? {} } }
            } else if (typeof part.text === 'string') {
              const last = raw.at(-1)
              if (isPlainText(part) && isPlainText(last)) last.text += part.text
              else raw.push({ ...part })
              if (!(part as Part).thought && part.text) yield { type: 'text', delta: part.text }
            } else raw.push(part)
          }
          if (typeof candidate.finishReason === 'string') finish = candidate.finishReason
        }
      } catch (e) {
        // La red que se cae con la respuesta ya empezada es una respuesta cortada, no «Sin conexión» (spec, casos límite).
        if (e instanceof TypeError) throw new ProviderError('cut')
        throw toProviderError(e)
      }
      if (!finish) throw new ProviderError('cut')
      yield { type: 'done', stop: finish === 'MAX_TOKENS' ? 'max_tokens' : REFUSED.has(finish) ? 'refused' : calls ? 'tool_use' : 'end', raw: { role: 'model', parts: raw } }
    },
  }
}
