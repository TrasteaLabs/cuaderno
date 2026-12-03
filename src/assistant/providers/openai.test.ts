import { describe, expect, it, vi } from 'vitest'
import { ProviderError, type ChatRequest, type StreamEvent, type ToolDef } from '../provider'
import errorJson from './fixtures/openai-error.json?raw'
import textSse from './fixtures/openai-text.sse?raw'
import toolSse from './fixtures/openai-tool.sse?raw'
import { OPENAI_URL, openaiProvider } from './openai'

// Ningún test llama a la red: `fetch` va siempre espiado y responde con los ficheros grabados a mano.
const KEY = 'clave-inventada-openai-5678'

const TOOL: ToolDef = {
  name: 'growth',
  description: 'Medidas de crecimiento',
  parameters: { type: 'object', properties: { indicator: { type: 'string', enum: ['weight', 'length'] } }, required: ['indicator'] },
}

function req(over: Partial<ChatRequest> = {}): ChatRequest {
  return {
    model: 'gpt-6-luna',
    system: 'Instrucciones fijas',
    messages: [{ role: 'user', text: '¿Cuánto pesaba al mes?' }],
    tools: [TOOL],
    maxOutputTokens: 1500,
    apiKey: KEY,
    signal: new AbortController().signal,
    ...over,
  }
}

function sseResponse(text: string, size = 11): Response {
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

describe('El adaptador de ChatGPT (H29)', () => {
  it('va a la Responses API, nunca a chat/completions, con la clave solo en Authorization', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(openaiProvider({ fetch: spy }).stream(req()))
    const [url, init] = spy.mock.calls[0]
    expect(url).toBe('https://api.openai.com/v1/responses')
    expect(url).toBe(OPENAI_URL)
    expect(url).not.toContain('chat/completions')
    expect(init.method).toBe('POST')
    const h = new Headers(init.headers)
    expect(h.get('authorization')).toBe(`Bearer ${KEY}`)
    expect(String(init.body)).not.toContain(KEY)
    expect(url).not.toContain(KEY)
  })

  it('cada petición lleva store: false, stream, instructions, el razonamiento cifrado y las herramientas de tipo function', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    const p = openaiProvider({ fetch: spy })
    await collect(p.stream(req()))
    spy.mockImplementation(async () => sseResponse(textSse))
    await collect(p.stream(req({ tools: [], model: 'gpt-6.1-sol', maxOutputTokens: 3000 })))
    for (const n of [0, 1]) {
      const body = bodyOf(spy, n)
      expect(body.store).toBe(false)
      expect(body.stream).toBe(true)
      expect(body.instructions).toBe('Instrucciones fijas')
      expect(body.include).toEqual(['reasoning.encrypted_content'])
    }
    expect(bodyOf(spy, 0)).toMatchObject({ model: 'gpt-6-luna', max_output_tokens: 1500 })
    expect(bodyOf(spy, 0).tools).toEqual([{ type: 'function', name: 'growth', description: 'Medidas de crecimiento', parameters: TOOL.parameters, strict: false }])
    expect(bodyOf(spy, 0).input).toEqual([{ type: 'message', role: 'user', content: '¿Cuánto pesaba al mes?' }])
    expect(bodyOf(spy, 1)).toMatchObject({ model: 'gpt-6.1-sol', max_output_tokens: 3000 })
    expect(bodyOf(spy, 1).tools).toBeUndefined()
  })

  it('da los trozos de texto en orden y acaba con end', async () => {
    const events = await collect(openaiProvider({ fetch: spyFetch(() => sseResponse(textSse)) }).stream(req()))
    expect(events.filter((e) => e.type === 'text')).toEqual([
      { type: 'text', delta: 'Al mes pesaba ' },
      { type: 'text', delta: '4,2 kg' },
      { type: 'text', delta: ', según vuestras medidas.' },
    ])
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'end' })
  })

  it('da la llamada a herramienta con su call_id y sus argumentos, y acaba con tool_use', async () => {
    const events = await collect(openaiProvider({ fetch: spyFetch(() => sseResponse(toolSse, 1)) }).stream(req()))
    expect(events[0]).toEqual({ type: 'tool_call', call: { id: 'call_inventado_01', name: 'growth', args: { indicator: 'weight', atMonths: 1 } } })
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'tool_use' })
  })

  it('devuelve raw (el razonamiento cifrado y la llamada) en la vuelta siguiente, y los resultados como function_call_output', async () => {
    const first = await collect(openaiProvider({ fetch: spyFetch(() => sseResponse(toolSse)) }).stream(req()))
    const done = first.at(-1) as Extract<StreamEvent, { type: 'done' }>
    const call = (first[0] as Extract<StreamEvent, { type: 'tool_call' }>).call
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(
      openaiProvider({ fetch: spy }).stream(
        req({
          messages: [
            { role: 'user', text: '¿Cuánto pesaba al mes?' },
            { role: 'assistant', text: '', toolCalls: [call], raw: done.raw },
            { role: 'tool', results: [{ callId: call.id, name: 'growth', content: '{"kg":4.2}' }] },
          ],
        }),
      ),
    )
    const input = bodyOf(spy).input as Record<string, unknown>[]
    expect(input[1]).toEqual({ id: 'rs_inventado_02', type: 'reasoning', summary: [], encrypted_content: 'cifrado-inventado-BBBB' })
    // Sin `store`, los ítems que no son de razonamiento van sin su id (no hay nada guardado a lo que apuntar).
    expect(input[2]).toEqual({ type: 'function_call', arguments: '{"indicator":"weight","atMonths":1}', call_id: 'call_inventado_01', name: 'growth' })
    expect(input[3]).toEqual({ type: 'function_call_output', call_id: 'call_inventado_01', output: '{"kg":4.2}' })
    expect(input).toHaveLength(4)
  })

  it('sin raw, rehace el turno del asistente con su texto y sus llamadas', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(
      openaiProvider({ fetch: spy }).stream(
        req({ messages: [{ role: 'user', text: 'hola' }, { role: 'assistant', text: 'Miro.', toolCalls: [{ id: 'c1', name: 'growth', args: { indicator: 'weight' } }] }] }),
      ),
    )
    expect((bodyOf(spy).input as unknown[]).slice(1)).toEqual([
      { type: 'message', role: 'assistant', content: 'Miro.' },
      { type: 'function_call', call_id: 'c1', name: 'growth', arguments: '{"indicator":"weight"}' },
    ])
  })

  it('response.incomplete por el filtro de contenido acaba con refused', async () => {
    const sse = textSse.split('event: response.completed')[0] + 'event: response.incomplete\ndata: {"type":"response.incomplete","response":{"status":"incomplete","incomplete_details":{"reason":"content_filter"},"output":[]}}\n\n'
    const events = await collect(openaiProvider({ fetch: spyFetch(() => sseResponse(sse)) }).stream(req()))
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'refused' })
  })

  it('response.incomplete por tope de salida acaba con max_tokens', async () => {
    const sse = textSse.split('event: response.completed')[0] + 'event: response.incomplete\ndata: {"type":"response.incomplete","response":{"status":"incomplete","incomplete_details":{"reason":"max_output_tokens"},"output":[]}}\n\n'
    const events = await collect(openaiProvider({ fetch: spyFetch(() => sseResponse(sse)) }).stream(req()))
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'max_tokens' })
  })

  it.each([
    [401, errorJson, 'auth'],
    [403, '{"error":{"message":"x","type":"invalid_request_error","code":"unsupported_country_region_territory"}}', 'auth'],
    [429, '{"error":{"message":"You exceeded your current quota, please check your plan and billing details.","type":"insufficient_quota","code":"insufficient_quota"}}', 'quota'],
    [429, '{"error":{"message":"Rate limit reached","type":"requests","code":"rate_limit_exceeded"}}', 'unavailable'],
    [400, '{"error":{"message":"x","type":"invalid_request_error","code":null}}', 'bad_response'],
    [500, '{"error":{"message":"x","type":"server_error"}}', 'unavailable'],
    [503, '', 'unavailable'],
  ] as const)('el estado %i pasa a su tipo de error', async (status, body, kind) => {
    const { error } = await failure(openaiProvider({ fetch: spyFetch(() => new Response(body, { status })) }).stream(req()))
    expect(error.kind).toBe(kind)
    expect(error.status).toBe(status)
    expect(error.message).not.toContain(KEY)
  })

  it.each([
    ['error', '{"type":"error","code":"insufficient_quota","message":"x"}', 'quota'],
    ['error', '{"type":"error","code":"server_error","message":"x"}', 'unavailable'],
    ['response.failed', '{"type":"response.failed","response":{"status":"failed","error":{"code":"rate_limit_exceeded","message":"x"}}}', 'unavailable'],
    ['response.failed', '{"type":"response.failed","response":{"status":"failed","error":{"code":"invalid_prompt","message":"x"}}}', 'bad_response'],
  ] as const)('un %s dentro del flujo pasa a su tipo, con lo ya leído entregado', async (event, data, kind) => {
    const sse = textSse.split('event: response.output_text.done')[0] + `event: ${event}\ndata: ${data}\n\n`
    const { error, events } = await failure(openaiProvider({ fetch: spyFetch(() => sseResponse(sse)) }).stream(req()))
    expect(error.kind).toBe(kind)
    expect(events.map((e) => e.type)).toEqual(['text', 'text', 'text'])
  })

  it('el flujo que se acaba sin response.completed es una respuesta cortada', async () => {
    const cut = textSse.split('event: response.output_item.done\ndata: {"type":"response.output_item.done","sequence_number":11')[0]
    const { error, events } = await failure(openaiProvider({ fetch: spyFetch(() => sseResponse(cut)) }).stream(req()))
    expect(error.kind).toBe('cut')
    expect(events).toHaveLength(3)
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
    const { error, events } = await failure(openaiProvider({ fetch: spy }).stream(req()))
    expect(error.kind).toBe('cut')
    expect(events).toEqual([{ type: 'text', delta: 'Al mes pesaba ' }])
  })

  it('un evento con otra forma (null o sin sus campos) es una respuesta que no se entiende o se ignora, nunca «cortada»', async () => {
    const NL = String.fromCharCode(10)
    const bad = 'event: response.output_item.done' + NL + 'data: null' + NL + NL
    const { error } = await failure(openaiProvider({ fetch: spyFetch(() => sseResponse(bad)) }).stream(req()))
    expect(error.kind).toBe('bad_response')
  })

  it('sin conexión: el TypeError de fetch es offline', async () => {
    const { error } = await failure(
      openaiProvider({
        fetch: vi.fn(async () => {
          throw new TypeError('Failed to fetch')
        }),
      }).stream(req()),
    )
    expect(error.kind).toBe('offline')
  })

  it('abort() a mitad de la respuesta da aborted', async () => {
    const ctl = new AbortController()
    const first = textSse.split('event: response.output_text.delta')[0] + 'event: response.output_text.delta' + textSse.split('event: response.output_text.delta')[1]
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
      for await (const e of openaiProvider({ fetch: spy }).stream(req({ signal: ctl.signal }))) {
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
