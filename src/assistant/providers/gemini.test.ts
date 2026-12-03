import { describe, expect, it, vi } from 'vitest'
import { ProviderError, type ChatRequest, type StreamEvent, type ToolDef } from '../provider'
import errorJson from './fixtures/gemini-error.json?raw'
import textSse from './fixtures/gemini-text.sse?raw'
import toolSse from './fixtures/gemini-tool.sse?raw'
import { geminiProvider, geminiUrl } from './gemini'

// Ningún test llama a la red: `fetch` va siempre espiado y responde con los ficheros grabados a mano.
const KEY = 'clave-inventada-gemini-9012'

const TOOL: ToolDef = {
  name: 'growth',
  description: 'Medidas de crecimiento',
  parameters: { type: 'object', properties: { indicator: { type: 'string', enum: ['weight', 'length'] } }, required: ['indicator'] },
}

function req(over: Partial<ChatRequest> = {}): ChatRequest {
  return {
    model: 'gemini-3.5-flash-lite',
    system: 'Instrucciones fijas',
    messages: [{ role: 'user', text: '¿Cuánto pesaba al mes?' }],
    tools: [TOOL],
    maxOutputTokens: 1500,
    apiKey: KEY,
    signal: new AbortController().signal,
    ...over,
  }
}

function sseResponse(text: string, size = 17): Response {
  const bytes = new TextEncoder().encode(text)
  let i = 0
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (i >= bytes.length) return c.close()
      c.enqueue(bytes.slice(i, i + size))
      i += size
    },
  })
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })
}

function spyFetch(res: () => Response | Promise<Response>) {
  return vi.fn(async (_url: string, _init: RequestInit) => res())
}

async function collect(it: AsyncIterable<StreamEvent>): Promise<StreamEvent[]> {
  const out: StreamEvent[] = []
  for await (const e of it) out.push(e)
  return out
}

async function failure(it: AsyncIterable<StreamEvent>): Promise<{ error: ProviderError; events: StreamEvent[] }> {
  const events: StreamEvent[] = []
  try {
    for await (const e of it) events.push(e)
  } catch (e) {
    if (e instanceof ProviderError) return { error: e, events }
    throw e
  }
  throw new Error('no falló')
}

const bodyOf = (spy: ReturnType<typeof spyFetch>, n = 0) => JSON.parse(String(spy.mock.calls[n][1].body)) as Record<string, unknown>

describe('El adaptador de Gemini (H29)', () => {
  it('va a streamGenerateContent con alt=sse, nunca a /openai/ ni con ?key=, y la clave solo en x-goog-api-key', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(geminiProvider({ fetch: spy }).stream(req()))
    const [url, init] = spy.mock.calls[0]
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse')
    expect(url).toBe(geminiUrl('gemini-3.5-flash-lite'))
    expect(url).not.toContain('/openai/')
    expect(url).not.toContain('key=')
    expect(url).not.toContain(KEY)
    expect(init.method).toBe('POST')
    const h = new Headers(init.headers)
    expect(h.get('x-goog-api-key')).toBe(KEY)
    expect(h.get('authorization')).toBeNull()
    expect(String(init.body)).not.toContain(KEY)
  })

  it('manda systemInstruction, el tope de salida y las herramientas como functionDeclarations', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(geminiProvider({ fetch: spy }).stream(req()))
    const body = bodyOf(spy)
    expect(body.systemInstruction).toEqual({ parts: [{ text: 'Instrucciones fijas' }] })
    expect(body.generationConfig).toEqual({ maxOutputTokens: 1500 })
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: '¿Cuánto pesaba al mes?' }] }])
    expect(body.tools).toEqual([{ functionDeclarations: [{ name: 'growth', description: 'Medidas de crecimiento', parametersJsonSchema: TOOL.parameters }] }])
  })

  it('sin herramientas, no manda tools', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(geminiProvider({ fetch: spy }).stream(req({ tools: [] })))
    expect(bodyOf(spy).tools).toBeUndefined()
  })

  it('da los trozos de texto en orden y acaba con end', async () => {
    const events = await collect(geminiProvider({ fetch: spyFetch(() => sseResponse(textSse)) }).stream(req()))
    expect(events.filter((e) => e.type === 'text')).toEqual([
      { type: 'text', delta: 'Al mes pesaba ' },
      { type: 'text', delta: '4,2 kg' },
      { type: 'text', delta: ', según vuestras medidas.' },
    ])
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'end' })
  })

  it('da la llamada a herramienta con sus argumentos y acaba con tool_use', async () => {
    const events = await collect(geminiProvider({ fetch: spyFetch(() => sseResponse(toolSse, 1)) }).stream(req()))
    expect(events[0]).toEqual({ type: 'text', delta: 'Miro sus medidas.' })
    expect(events[1]).toMatchObject({ type: 'tool_call', call: { name: 'growth', args: { indicator: 'weight', atMonths: 1 } } })
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'tool_use' })
  })

  it('devuelve raw (con la firma de razonamiento de la llamada) en la vuelta siguiente, y el resultado como functionResponse', async () => {
    const first = await collect(geminiProvider({ fetch: spyFetch(() => sseResponse(toolSse)) }).stream(req()))
    const done = first.at(-1) as Extract<StreamEvent, { type: 'done' }>
    const call = (first[1] as Extract<StreamEvent, { type: 'tool_call' }>).call
    expect(done.raw).toEqual({
      role: 'model',
      parts: [{ text: 'Miro sus medidas.' }, { functionCall: { name: 'growth', args: { indicator: 'weight', atMonths: 1 } }, thoughtSignature: 'firma-inventada-BBBB' }],
    })
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(
      geminiProvider({ fetch: spy }).stream(
        req({
          messages: [
            { role: 'user', text: '¿Cuánto pesaba al mes?' },
            { role: 'assistant', text: 'Miro sus medidas.', toolCalls: [call], raw: done.raw },
            {
              role: 'tool',
              results: [
                { callId: call.id, name: 'growth', content: '{"kg":4.2}' },
                { callId: 'gemini-1', name: 'growth', content: '[1,2]' },
                { callId: 'gemini-2', name: 'nada', content: '"no existe"', isError: true },
              ],
            },
          ],
        }),
      ),
    )
    const contents = bodyOf(spy).contents as unknown[]
    expect(contents[1]).toEqual(done.raw)
    expect(contents[2]).toEqual({
      role: 'user',
      parts: [
        { functionResponse: { name: 'growth', response: { kg: 4.2 } } },
        { functionResponse: { name: 'growth', response: { result: [1, 2] } } },
        { functionResponse: { name: 'nada', response: { error: 'no existe' } } },
      ],
    })
  })

  it('la firma que llega con el texto se conserva en raw', async () => {
    const events = await collect(geminiProvider({ fetch: spyFetch(() => sseResponse(textSse)) }).stream(req()))
    const done = events.at(-1) as Extract<StreamEvent, { type: 'done' }>
    expect(JSON.stringify(done.raw)).toContain('firma-inventada-AAAA')
    expect((done.raw as { parts: { text?: string }[] }).parts.map((p) => p.text ?? '').join('')).toBe('Al mes pesaba 4,2 kg, según vuestras medidas.')
  })

  it('si la llamada trae id, se devuelve con su id', async () => {
    const withId = toolSse.replace('"functionCall":{"name":"growth"', '"functionCall":{"id":"fc-inventado-1","name":"growth"')
    const first = await collect(geminiProvider({ fetch: spyFetch(() => sseResponse(withId)) }).stream(req()))
    const call = (first[1] as Extract<StreamEvent, { type: 'tool_call' }>).call
    expect(call.id).toBe('fc-inventado-1')
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(geminiProvider({ fetch: spy }).stream(req({ messages: [{ role: 'tool', results: [{ callId: call.id, name: 'growth', content: '{}' }] }] })))
    expect((bodyOf(spy).contents as unknown[])[0]).toEqual({ role: 'user', parts: [{ functionResponse: { id: 'fc-inventado-1', name: 'growth', response: {} } }] })
  })

  it('sin raw, rehace el turno del modelo con su texto y sus llamadas', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(
      geminiProvider({ fetch: spy }).stream(
        req({ messages: [{ role: 'user', text: 'hola' }, { role: 'assistant', text: 'Miro.', toolCalls: [{ id: 'gemini-0', name: 'growth', args: { indicator: 'weight' } }] }] }),
      ),
    )
    expect((bodyOf(spy).contents as unknown[])[1]).toEqual({ role: 'model', parts: [{ text: 'Miro.' }, { functionCall: { name: 'growth', args: { indicator: 'weight' } } }] })
  })

  it.each(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'])('el finishReason %s acaba con refused', async (reason) => {
    const events = await collect(geminiProvider({ fetch: spyFetch(() => sseResponse(textSse.replace('"finishReason":"STOP"', `"finishReason":"${reason}"`))) }).stream(req()))
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'refused' })
  })

  it('una pregunta bloqueada (promptFeedback.blockReason, sin candidatos) acaba con refused', async () => {
    const sse = 'data: {"promptFeedback":{"blockReason":"SAFETY"},"modelVersion":"gemini-inventado"}\n\n'
    const events = await collect(geminiProvider({ fetch: spyFetch(() => sseResponse(sse)) }).stream(req()))
    expect(events).toEqual([expect.objectContaining({ type: 'done', stop: 'refused' })])
  })

  it('MAX_TOKENS acaba con max_tokens', async () => {
    const events = await collect(geminiProvider({ fetch: spyFetch(() => sseResponse(textSse.replace('"finishReason":"STOP"', '"finishReason":"MAX_TOKENS"'))) }).stream(req()))
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'max_tokens' })
  })

  it.each([
    [400, errorJson, 'auth'],
    [401, '{"error":{"code":401,"status":"UNAUTHENTICATED"}}', 'auth'],
    [403, '{"error":{"code":403,"message":"Permission denied","status":"PERMISSION_DENIED"}}', 'auth'],
    [400, '{"error":{"code":400,"message":"Invalid JSON payload","status":"INVALID_ARGUMENT"}}', 'bad_response'],
    [429, '{"error":{"code":429,"message":"Your prepayment credits are depleted.","status":"RESOURCE_EXHAUSTED"}}', 'quota'],
    [429, '{"error":{"code":429,"message":"Resource has been exhausted (e.g. check quota).","status":"RESOURCE_EXHAUSTED"}}', 'unavailable'],
    [500, '{"error":{"code":500,"status":"INTERNAL"}}', 'unavailable'],
    [503, '{"error":{"code":503,"message":"The model is overloaded.","status":"UNAVAILABLE"}}', 'unavailable'],
  ] as const)('el estado %i pasa a su tipo de error', async (status, body, kind) => {
    const { error } = await failure(geminiProvider({ fetch: spyFetch(() => new Response(body, { status })) }).stream(req()))
    expect(error.kind).toBe(kind)
    expect(error.status).toBe(status)
    expect(error.message).not.toContain(KEY)
  })

  it('un error dentro del flujo pasa a su tipo, con lo ya leído entregado', async () => {
    const sse = textSse.split('\n\n').slice(0, 2).join('\n\n') + '\n\ndata: {"error":{"code":503,"message":"The model is overloaded.","status":"UNAVAILABLE"}}\n\n'
    const { error, events } = await failure(geminiProvider({ fetch: spyFetch(() => sseResponse(sse)) }).stream(req()))
    expect(error.kind).toBe('unavailable')
    expect(events.map((e) => e.type)).toEqual(['text', 'text'])
  })

  it('el flujo que se acaba sin finishReason es una respuesta cortada', async () => {
    const cut = textSse.split('\n\n').slice(0, 2).join('\n\n') + '\n\n'
    const { error, events } = await failure(geminiProvider({ fetch: spyFetch(() => sseResponse(cut)) }).stream(req()))
    expect(error.kind).toBe('cut')
    expect(events).toHaveLength(2)
  })

  it('un evento que no es JSON es una respuesta que no se entiende', async () => {
    const { error } = await failure(geminiProvider({ fetch: spyFetch(() => sseResponse('data: {no es json\n\n')) }).stream(req()))
    expect(error.kind).toBe('bad_response')
  })

  it('la red que se cae con la respuesta ya empezada es una respuesta cortada, con lo leído entregado', async () => {
    const first = textSse.slice(0, textSse.indexOf('4,2 kg'))
    const spy = vi.fn(async () => {
      let sent = false
      const body = new ReadableStream<Uint8Array>({
        pull(c) {
          if (sent) return c.error(new TypeError('network error'))
          sent = true
          c.enqueue(new TextEncoder().encode(first.slice(0, first.lastIndexOf('\n\n') + 2)))
        },
      })
      return new Response(body, { status: 200 })
    })
    const { error, events } = await failure(geminiProvider({ fetch: spy }).stream(req()))
    expect(error.kind).toBe('cut')
    expect(events).toEqual([{ type: 'text', delta: 'Al mes pesaba ' }])
  })

  it('un evento con otra forma (null o sin sus campos) es una respuesta que no se entiende o se ignora, nunca «cortada»', async () => {
    const NL = String.fromCharCode(10)
    const bad = 'data: null' + NL + NL
    const { error } = await failure(geminiProvider({ fetch: spyFetch(() => sseResponse(bad)) }).stream(req()))
    expect(error.kind).toBe('bad_response')
  })

  it('sin conexión: el TypeError de fetch es offline', async () => {
    const { error } = await failure(
      geminiProvider({
        fetch: vi.fn(async () => {
          throw new TypeError('Failed to fetch')
        }),
      }).stream(req()),
    )
    expect(error.kind).toBe('offline')
  })

  it('abort() a mitad de la respuesta da aborted', async () => {
    const ctl = new AbortController()
    const first = textSse.split('\n\n')[0] + '\n\n'
    const spy = vi.fn(async (_url: string, init: RequestInit) => {
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(new TextEncoder().encode(first))
          init.signal?.addEventListener('abort', () => c.error(new DOMException('Parada', 'AbortError')), { once: true })
        },
      })
      return new Response(body, { status: 200 })
    })
    const events: StreamEvent[] = []
    let error: unknown
    try {
      for await (const e of geminiProvider({ fetch: spy }).stream(req({ signal: ctl.signal }))) {
        events.push(e)
        if (e.type === 'text') ctl.abort()
      }
    } catch (e) {
      error = e
    }
    expect(events).toEqual([{ type: 'text', delta: 'Al mes pesaba ' }])
    expect((error as ProviderError).kind).toBe('aborted')
  })
})
