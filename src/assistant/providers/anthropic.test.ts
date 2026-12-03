import { describe, expect, it, vi } from 'vitest'
import { ProviderError, type ChatRequest, type StreamEvent, type ToolDef } from '../provider'
import { ANTHROPIC_URL, anthropicProvider } from './anthropic'
import errorJson from './fixtures/anthropic-error.json?raw'
import textSse from './fixtures/anthropic-text.sse?raw'
import toolSse from './fixtures/anthropic-tool.sse?raw'

// Ningún test llama a la red: `fetch` va siempre espiado y responde con los ficheros grabados a mano.
const KEY = 'clave-inventada-anthropic-1234'

const TOOL: ToolDef = {
  name: 'growth',
  description: 'Medidas de crecimiento',
  parameters: { type: 'object', properties: { indicator: { type: 'string', enum: ['weight', 'length'] } }, required: ['indicator'] },
}

function req(over: Partial<ChatRequest> = {}): ChatRequest {
  return {
    model: 'claude-haiku-5-5',
    system: 'Instrucciones fijas',
    messages: [{ role: 'user', text: '¿Cuánto pesaba al mes?' }],
    tools: [TOOL],
    maxOutputTokens: 1500,
    apiKey: KEY,
    signal: new AbortController().signal,
    ...over,
  }
}

/** Una respuesta que llega en trozos de red de `size` bytes, cortando por donde caiga. */
function sseResponse(text: string, size = 13): Response {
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
const headersOf = (spy: ReturnType<typeof spyFetch>, n = 0) => new Headers(spy.mock.calls[n][1].headers)

describe('El adaptador de Claude (H29)', () => {
  it('va a la URL de plan.md, con la clave solo en x-api-key y las cabeceras de la API', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(anthropicProvider({ fetch: spy }).stream(req()))
    expect(spy).toHaveBeenCalledTimes(1)
    const [url, init] = spy.mock.calls[0]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect(url).toBe(ANTHROPIC_URL)
    expect(init.method).toBe('POST')
    const h = headersOf(spy)
    expect(h.get('x-api-key')).toBe(KEY)
    expect(h.get('anthropic-version')).toBe('2023-06-01')
    expect(h.get('anthropic-dangerous-direct-browser-access')).toBe('true')
    expect(h.get('authorization')).toBeNull()
    expect(String(init.body)).not.toContain(KEY)
    expect(url).not.toContain(KEY)
  })

  it('manda stream, system, max_tokens y las herramientas con input_schema', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(anthropicProvider({ fetch: spy }).stream(req()))
    const body = bodyOf(spy)
    expect(body).toMatchObject({ model: 'claude-haiku-5-5', stream: true, system: 'Instrucciones fijas', max_tokens: 1500 })
    expect(body.messages).toEqual([{ role: 'user', content: '¿Cuánto pesaba al mes?' }])
    expect(body.tools).toEqual([{ name: 'growth', description: 'Medidas de crecimiento', input_schema: TOOL.parameters }])
  })

  it('un rechazo (stop_reason refusal) acaba con refused', async () => {
    const sse = textSse.replace('"stop_reason":"end_turn"', '"stop_reason":"refusal"')
    const events = await collect(anthropicProvider({ fetch: spyFetch(() => sseResponse(sse)) }).stream(req()))
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'refused' })
  })

  it('da los trozos de texto en orden y acaba con end', async () => {
    const events = await collect(anthropicProvider({ fetch: spyFetch(() => sseResponse(textSse)) }).stream(req()))
    expect(events.filter((e) => e.type === 'text')).toEqual([
      { type: 'text', delta: 'Al mes pesaba ' },
      { type: 'text', delta: '4,2 kg' },
      { type: 'text', delta: ', según vuestras medidas.' },
    ])
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'end' })
  })

  it('lee igual la respuesta en trozos de un byte', async () => {
    const events = await collect(anthropicProvider({ fetch: spyFetch(() => sseResponse(textSse, 1)) }).stream(req()))
    expect(events.filter((e) => e.type === 'text').map((e) => (e as { delta: string }).delta).join('')).toBe('Al mes pesaba 4,2 kg, según vuestras medidas.')
  })

  it('da la llamada a herramienta con sus argumentos y acaba con tool_use', async () => {
    const events = await collect(anthropicProvider({ fetch: spyFetch(() => sseResponse(toolSse)) }).stream(req()))
    expect(events[0]).toEqual({ type: 'text', delta: 'Miro sus medidas.' })
    expect(events[1]).toEqual({ type: 'tool_call', call: { id: 'toolu_inventado_01', name: 'growth', args: { indicator: 'weight', atMonths: 1 } } })
    expect(events.at(-1)).toMatchObject({ type: 'done', stop: 'tool_use' })
  })

  it('devuelve raw en la vuelta siguiente, tal cual, y los resultados como tool_result', async () => {
    const first = await collect(anthropicProvider({ fetch: spyFetch(() => sseResponse(toolSse)) }).stream(req()))
    const done = first.at(-1) as Extract<StreamEvent, { type: 'done' }>
    expect(done.raw).toEqual([
      { type: 'text', text: 'Miro sus medidas.' },
      { type: 'tool_use', id: 'toolu_inventado_01', name: 'growth', input: { indicator: 'weight', atMonths: 1 } },
    ])
    const spy = spyFetch(() => sseResponse(textSse))
    const call = (first[1] as Extract<StreamEvent, { type: 'tool_call' }>).call
    await collect(
      anthropicProvider({ fetch: spy }).stream(
        req({
          messages: [
            { role: 'user', text: '¿Cuánto pesaba al mes?' },
            { role: 'assistant', text: 'Miro sus medidas.', toolCalls: [call], raw: done.raw },
            { role: 'tool', results: [{ callId: call.id, name: 'growth', content: '{"kg":4.2}' }, { callId: 'x', name: 'nada', content: '"no existe"', isError: true }] },
          ],
        }),
      ),
    )
    const messages = bodyOf(spy).messages as unknown[]
    expect(messages[1]).toEqual({ role: 'assistant', content: done.raw })
    expect(messages[2]).toEqual({
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: 'toolu_inventado_01', content: '{"kg":4.2}' },
        { type: 'tool_result', tool_use_id: 'x', content: '"no existe"', is_error: true },
      ],
    })
  })

  it('sin raw, rehace el turno del asistente con su texto y sus llamadas', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(
      anthropicProvider({ fetch: spy }).stream(
        req({
          messages: [
            { role: 'user', text: 'hola' },
            { role: 'assistant', text: 'Miro.', toolCalls: [{ id: 't1', name: 'growth', args: { indicator: 'weight' } }] },
            { role: 'tool', results: [{ callId: 't1', name: 'growth', content: '{}' }] },
          ],
        }),
      ),
    )
    expect((bodyOf(spy).messages as unknown[])[1]).toEqual({
      role: 'assistant',
      content: [
        { type: 'text', text: 'Miro.' },
        { type: 'tool_use', id: 't1', name: 'growth', input: { indicator: 'weight' } },
      ],
    })
  })

  it('la última vuelta sin herramientas no manda tools y pasa las consultas hechas a texto', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    await collect(
      anthropicProvider({ fetch: spy }).stream(
        req({
          tools: [],
          messages: [
            { role: 'user', text: 'hola' },
            { role: 'assistant', text: 'Miro.', toolCalls: [{ id: 't1', name: 'growth', args: {} }], raw: [{ type: 'tool_use', id: 't1', name: 'growth', input: {} }] },
            { role: 'tool', results: [{ callId: 't1', name: 'growth', content: '{"kg":4.2}' }] },
          ],
        }),
      ),
    )
    const body = bodyOf(spy)
    expect(body.tools).toBeUndefined()
    expect(JSON.stringify(body.messages)).not.toContain('tool_use')
    expect(JSON.stringify(body.messages)).not.toContain('tool_result')
    expect(JSON.stringify(body.messages)).toContain('{\\"kg\\":4.2}')
  })

  it('un argumento que no es JSON llega como { _raw }', async () => {
    const broken = toolSse.replace('ght\\", \\"atMonths\\": 1}', 'ght\\", ')
    const events = await collect(anthropicProvider({ fetch: spyFetch(() => sseResponse(broken)) }).stream(req()))
    expect(events[1]).toMatchObject({ type: 'tool_call', call: { name: 'growth', args: { _raw: '{"indicator": "weight", ' } } })
  })

  it.each([
    [401, errorJson, 'auth'],
    [403, '{"type":"error","error":{"type":"permission_error","message":"x"}}', 'auth'],
    [400, '{"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}', 'quota'],
    [400, '{"type":"error","error":{"type":"invalid_request_error","message":"messages: field required"}}', 'bad_response'],
    [404, '{"type":"error","error":{"type":"not_found_error","message":"model"}}', 'bad_response'],
    [429, '{"type":"error","error":{"type":"rate_limit_error","message":"Number of requests has exceeded your rate limit"}}', 'unavailable'],
    [500, '{"type":"error","error":{"type":"api_error","message":"x"}}', 'unavailable'],
    [529, '{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}', 'unavailable'],
  ] as const)('el estado %i pasa a su tipo de error', async (status, body, kind) => {
    const { error } = await failure(anthropicProvider({ fetch: spyFetch(() => new Response(body, { status })) }).stream(req()))
    expect(error.kind).toBe(kind)
    expect(error.status).toBe(status)
    expect(error.message).not.toContain(KEY)
  })

  it('un error dentro del flujo pasa a su tipo, con lo ya leído entregado', async () => {
    const mid = textSse.split('event: content_block_stop')[0] + 'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n'
    const { error, events } = await failure(anthropicProvider({ fetch: spyFetch(() => sseResponse(mid)) }).stream(req()))
    expect(error.kind).toBe('unavailable')
    expect(events.map((e) => e.type)).toEqual(['text', 'text', 'text'])
  })

  it('el flujo que se acaba sin message_stop es una respuesta cortada', async () => {
    const cut = textSse.split('event: message_delta')[0]
    const { error, events } = await failure(anthropicProvider({ fetch: spyFetch(() => sseResponse(cut)) }).stream(req()))
    expect(error.kind).toBe('cut')
    expect(events).toHaveLength(3)
  })

  it('un evento que no es JSON es una respuesta que no se entiende', async () => {
    const { error } = await failure(anthropicProvider({ fetch: spyFetch(() => sseResponse('event: content_block_delta\ndata: {no es json\n\n')) }).stream(req()))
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
    const { error, events } = await failure(anthropicProvider({ fetch: spy }).stream(req()))
    expect(error.kind).toBe('cut')
    expect(events).toEqual([{ type: 'text', delta: 'Al mes pesaba ' }])
  })

  it('un evento con otra forma (null o sin sus campos) es una respuesta que no se entiende o se ignora, nunca «cortada»', async () => {
    const NL = String.fromCharCode(10)
    const bad = 'event: content_block_start' + NL + 'data: null' + NL + NL
    const { error } = await failure(anthropicProvider({ fetch: spyFetch(() => sseResponse(bad)) }).stream(req()))
    expect(error.kind).toBe('bad_response')
  })

  it('sin conexión: el TypeError de fetch es offline', async () => {
    const spy = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    const { error } = await failure(anthropicProvider({ fetch: spy }).stream(req()))
    expect(error.kind).toBe('offline')
  })

  it('abort() a mitad de la respuesta da aborted', async () => {
    const ctl = new AbortController()
    const first = textSse.split('event: content_block_delta')[0] + 'event: content_block_delta' + textSse.split('event: content_block_delta')[1]
    const spy = vi.fn(async (_url: string, init: RequestInit) => {
      const bytes = new TextEncoder().encode(first)
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(bytes)
          init.signal?.addEventListener('abort', () => c.error(new DOMException('Parada', 'AbortError')), { once: true })
        },
      })
      return new Response(body, { status: 200 })
    })
    const events: StreamEvent[] = []
    let error: unknown
    try {
      for await (const e of anthropicProvider({ fetch: spy }).stream(req({ signal: ctl.signal }))) {
        events.push(e)
        if (e.type === 'text') ctl.abort()
      }
    } catch (e) {
      error = e
    }
    expect(events).toEqual([{ type: 'text', delta: 'Al mes pesaba ' }])
    expect(error).toBeInstanceOf(ProviderError)
    expect((error as ProviderError).kind).toBe('aborted')
    expect(spy.mock.calls[0][1].signal).toBe(ctl.signal)
  })

  it('sin fetch propio usa el global (para que los tests puedan espiarlo)', async () => {
    const spy = spyFetch(() => sseResponse(textSse))
    vi.stubGlobal('fetch', spy)
    try {
      await collect(anthropicProvider().stream(req()))
    } finally {
      vi.unstubAllGlobals()
    }
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
