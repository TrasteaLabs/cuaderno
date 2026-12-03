import { describe, expect, it, vi } from 'vitest'
import { ProviderError, type ChatRequest, type StreamEvent } from '../provider'
import { fakeProvider, FAKE_URL } from './fake'

function req(over: Partial<ChatRequest> = {}): ChatRequest {
  return {
    model: 'fake-fast',
    system: 'Instrucciones',
    messages: [{ role: 'user', text: 'Hola' }],
    tools: [],
    maxOutputTokens: 1500,
    apiKey: 'clave-inventada-9876',
    signal: new AbortController().signal,
    ...over,
  }
}

async function collect(it: AsyncIterable<StreamEvent>): Promise<StreamEvent[]> {
  const out: StreamEvent[] = []
  for await (const e of it) out.push(e)
  return out
}

async function errorOf(it: AsyncIterable<StreamEvent>): Promise<ProviderError> {
  try {
    await collect(it)
  } catch (e) {
    if (e instanceof ProviderError) return e
    throw e
  }
  throw new Error('no falló')
}

describe('El proveedor de mentira', () => {
  it('responde por trozos, en orden, y acaba con done', async () => {
    const p = fakeProvider([[{ text: 'Pesaba ' }, { text: '4,2 kg' }, { text: '.' }]])
    expect(await collect(p.stream(req()))).toEqual([
      { type: 'text', delta: 'Pesaba ' },
      { type: 'text', delta: '4,2 kg' },
      { type: 'text', delta: '.' },
      { type: 'done', stop: 'end' },
    ])
  })

  it('pide herramientas y acaba con stop tool_use', async () => {
    const p = fakeProvider([[{ text: 'Miro.' }, { tool: 'growth', args: { indicator: 'weight' } }]])
    const ev = await collect(p.stream(req()))
    expect(ev[1]).toMatchObject({ type: 'tool_call', call: { name: 'growth', args: { indicator: 'weight' } } })
    expect(ev.at(-1)).toEqual({ type: 'done', stop: 'tool_use' })
  })

  it('cada petición gasta un turno del guion y la última se repite', async () => {
    const p = fakeProvider([[{ text: 'uno' }], [{ text: 'dos' }]])
    expect((await collect(p.stream(req())))[0]).toEqual({ type: 'text', delta: 'uno' })
    expect((await collect(p.stream(req())))[0]).toEqual({ type: 'text', delta: 'dos' })
    expect((await collect(p.stream(req())))[0]).toEqual({ type: 'text', delta: 'dos' })
    expect(p.requests).toHaveLength(3)
  })

  it('guarda cada petición recibida, sin la clave', async () => {
    const p = fakeProvider([[{ text: 'ok' }]])
    await collect(p.stream(req({ model: 'fake-deep' })))
    expect(p.requests[0].model).toBe('fake-deep')
    expect(JSON.stringify(p.requests)).not.toContain('clave-inventada')
  })

  it.each([
    ['auth', 'auth'],
    ['quota', 'quota'],
    ['offline', 'offline'],
    ['unavailable', 'unavailable'],
    ['cut', 'cut'],
    ['bad_response', 'bad_response'],
  ] as const)('reproduce el error guionizado %s', async (kind, expected) => {
    const p = fakeProvider([[{ text: 'Empiezo' }, { error: kind }]])
    const events: StreamEvent[] = []
    const err = await errorOf(
      (async function* () {
        for await (const e of p.stream(req())) {
          events.push(e)
          yield e
        }
      })(),
    )
    expect(err.kind).toBe(expected)
    expect(events[0]).toEqual({ type: 'text', delta: 'Empiezo' })
    expect(err.message).not.toContain('clave-inventada')
  })

  it.each([
    ['auth', 401],
    ['quota', 429],
    ['unavailable', 503],
  ] as const)('un error %s al empezar llega como respuesta HTTP %i y se clasifica', async (kind, status) => {
    const err = await errorOf(fakeProvider([[{ error: kind }]]).stream(req()))
    expect(err.kind).toBe(kind)
    expect(err.status).toBe(status)
  })

  it('sin conexión al empezar, el fetch falla y da offline', async () => {
    expect((await errorOf(fakeProvider([[{ error: 'offline' }]]).stream(req()))).kind).toBe('offline')
  })

  it('con un fetch propio, la clave va en una cabecera y nunca en la URL (H4)', async () => {
    const real = fakeProvider([[{ text: 'hola' }]])
    const spy = vi.fn((url: string | URL | Request, init?: RequestInit) => real.transport(String(url), init ?? {}))
    const p = fakeProvider([[{ text: 'hola' }]], { fetch: spy as unknown as typeof fetch })
    await collect(p.stream(req()))
    expect(spy).toHaveBeenCalledTimes(1)
    const [url, init] = spy.mock.calls[0]
    expect(String(url)).toBe(FAKE_URL)
    expect(String(url)).not.toContain('clave-inventada')
    expect(new Headers(init?.headers).get('x-fake-key')).toBe('clave-inventada-9876')
    expect(String(init?.body)).not.toContain('clave-inventada')
  })

  it('al abortar corta el fetch y da aborted', async () => {
    const p = fakeProvider([[{ text: 'a' }, { delayMs: 10_000 }, { text: 'b' }]])
    const ctl = new AbortController()
    const it = p.stream(req({ signal: ctl.signal }))[Symbol.asyncIterator]()
    expect((await it.next()).value).toEqual({ type: 'text', delta: 'a' })
    const pending = it.next()
    ctl.abort()
    await expect(pending).rejects.toMatchObject({ kind: 'aborted' })
  })
})
