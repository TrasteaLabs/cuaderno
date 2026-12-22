import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Store } from '../store/records'
import { memoryStore } from '../test/memoryStore'
import { ask, compactHistory, MAX_RESULT_CHARS, MAX_ROUNDS, MAX_TOOL_CALLS, IDLE_TIMEOUT_MS, type AskEvent, type AskInput, type AskTools } from './ask'
import { INSTRUCTIONS } from './instructions'
import { MODELS } from './models'
import { MAX_OUTPUT_TOKENS, ProviderError, type ChatMessage, type Provider, type ToolCall } from './provider'
import { fakeProvider, type FakeErrorKind, type FakeScript } from './providers/fake'
import { activate, saveKey } from './settings'
import { FICHA, PROPOSAL_NOW, TEST_NOW, testNotebook } from './testNotebook'
import { TOOLS } from './tools'

const KEY = 'sk-inventada-7777-QWER'
const NOW = new Date('2026-10-03T10:00:00')

async function notebook(opts: { enabled?: boolean; key?: boolean } = {}): Promise<Store> {
  const s = await memoryStore()
  await s.create({ type: 'child', date: '2026-03-03', data: { name: 'Vera', sex: 'f', born: true, birthDate: '2026-03-03', ids: [] } })
  if (opts.enabled !== false) await activate(s, 'fake')
  if (opts.key !== false) await saveKey(s, 'fake', KEY)
  return s
}

function input(over: Partial<AskInput> = {}): AskInput {
  return { question: '¿Cuánto pesaba al mes?', history: [], tier: 'fast', signal: new AbortController().signal, ...over }
}

async function run(it: AsyncIterable<AskEvent>): Promise<AskEvent[]> {
  const out: AskEvent[] = []
  for await (const e of it) out.push(e)
  return out
}

const errorOf = (ev: AskEvent[]) => ev.find((e): e is Extract<AskEvent, { type: 'error' }> => e.type === 'error')
const doneOf = (ev: AskEvent[]) => ev.find((e): e is Extract<AskEvent, { type: 'done' }> => e.type === 'done')

/** Herramientas de prueba: `echo` devuelve sus argumentos. */
function echoTools(): AskTools & { run: ReturnType<typeof vi.fn> } {
  const run = vi.fn(async (call: ToolCall) => ({ callId: call.id, name: call.name, content: JSON.stringify(call.args) }))
  return { defs: [{ name: 'echo', description: 'Devuelve lo que recibe', parameters: { type: 'object', properties: {} } }], run }
}

afterEach(() => vi.restoreAllMocks())

describe('Una pregunta (ask)', () => {
  it('los trozos llegan en orden y la respuesta los junta', async () => {
    const provider = fakeProvider([[{ text: 'Al mes ' }, { text: 'pesaba ' }, { text: '4,2 kg.' }]])
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW }))
    // El espacio del final de un trozo sale con el siguiente: podría ir delante de una cita (`cite.ts`).
    expect(ev.filter((e) => e.type === 'text').map((e) => (e as { delta: string }).delta)).toEqual(['Al mes', ' pesaba', ' 4,2 kg.'])
    const done = doneOf(ev)!
    expect(done.answer.text).toBe('Al mes pesaba 4,2 kg.')
    expect(ev.at(-1)).toBe(done)
  })

  it('lo que sale: instrucciones fijas, contexto, la conversación y la pregunta; la clave solo en apiKey', async () => {
    const provider = fakeProvider([[{ text: 'ok' }]])
    const history: ChatMessage[] = [
      { role: 'user', text: 'Hola' },
      { role: 'assistant', text: 'Hola, dime.', toolCalls: [] },
    ]
    const ev = await run(ask(input({ history }), { store: await notebook(), provider, now: NOW }))
    const req = provider.requests[0]
    expect(req.system).toContain(INSTRUCTIONS)
    expect(req.system).toContain('Vera')
    expect(req.messages).toEqual([...history, { role: 'user', text: '¿Cuánto pesaba al mes?' }])
    // Sin `tools` en las dependencias, las del cuaderno (P2).
    expect(req.tools.map((t) => t.name)).toEqual(TOOLS.map((t) => t.def.name))
    expect(doneOf(ev)!.answer.history).toEqual([...history, { role: 'user', text: '¿Cuánto pesaba al mes?' }, { role: 'assistant', text: 'ok', toolCalls: [] }])
  })

  it('«Pensar más» usa el modelo capaz solo en esa petición (H5)', async () => {
    const provider = fakeProvider([[{ text: 'ok' }]])
    const deps = { store: await notebook(), provider, now: NOW }
    await run(ask(input(), deps))
    await run(ask(input({ tier: 'deep' }), deps))
    await run(ask(input(), deps))
    expect(provider.requests.map((r) => r.model)).toEqual([MODELS.fake.fast, MODELS.fake.deep, MODELS.fake.fast])
    expect(provider.requests.map((r) => r.maxOutputTokens)).toEqual([MAX_OUTPUT_TOKENS.fast, MAX_OUTPUT_TOKENS.deep, MAX_OUTPUT_TOKENS.fast])
  })

  it('abort() corta el fetch espiado y da aborted, con lo recibido (H10)', async () => {
    let seen: AbortSignal | undefined
    const base = fakeProvider([[{ text: 'Empiezo' }, { delayMs: 30_000 }, { text: ' y sigo' }]])
    const spy = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      seen = init?.signal ?? undefined
      return base.transport(String(url), init ?? {})
    })
    const provider = fakeProvider([[{ text: 'Empiezo' }, { delayMs: 30_000 }, { text: ' y sigo' }]], { fetch: spy as unknown as typeof fetch })
    const ctl = new AbortController()
    const out: AskEvent[] = []
    for await (const e of ask(input({ signal: ctl.signal }), { store: await notebook(), provider, now: NOW })) {
      out.push(e)
      if (e.type === 'text') ctl.abort()
    }
    expect(spy).toHaveBeenCalledTimes(1)
    expect(seen?.aborted).toBe(true)
    const err = errorOf(out)!
    expect(err.error.kind).toBe('aborted')
    expect(err.partial).toBe('Empiezo')
    expect(doneOf(out)).toBeUndefined()
  })

  it('una herramienta se ejecuta y su resultado vuelve al modelo', async () => {
    const tools = echoTools()
    const provider = fakeProvider([[{ tool: 'echo', args: { a: 1 } }], [{ text: 'Hecho.' }]])
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW, tools }))
    expect(tools.run).toHaveBeenCalledTimes(1)
    expect(provider.requests[0].tools.map((t) => t.name)).toEqual(['echo'])
    const second = provider.requests[1].messages
    expect(second.at(-2)).toMatchObject({ role: 'assistant', toolCalls: [{ name: 'echo', args: { a: 1 } }] })
    expect(second.at(-1)).toMatchObject({ role: 'tool', results: [{ name: 'echo', content: '{"a":1}' }] })
    expect(doneOf(ev)!.answer).toMatchObject({ text: 'Hecho.', toolsUsed: ['echo'] })
  })

  it('una herramienta que no existe vuelve al modelo con isError y la pregunta sigue', async () => {
    const tools = echoTools()
    const provider = fakeProvider([[{ tool: 'borrar_todo', args: {} }], [{ text: 'No puedo.' }]])
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW, tools }))
    expect(tools.run).not.toHaveBeenCalled()
    expect(provider.requests[1].messages.at(-1)).toMatchObject({ role: 'tool', results: [{ name: 'borrar_todo', isError: true }] })
    expect(doneOf(ev)!.answer.text).toBe('No puedo.')
  })

  it('una herramienta que falla vuelve al modelo con isError, sin romper la pregunta', async () => {
    const tools = echoTools()
    tools.run.mockRejectedValueOnce(new Error('se rompió'))
    const provider = fakeProvider([[{ tool: 'echo', args: {} }], [{ text: 'Vaya.' }]])
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW, tools }))
    expect(provider.requests[1].messages.at(-1)).toMatchObject({ role: 'tool', results: [{ isError: true }] })
    expect(doneOf(ev)).toBeDefined()
  })

  it(`más de ${MAX_TOOL_CALLS} herramientas en una vuelta: las que sobran vuelven como error`, async () => {
    const tools = echoTools()
    const many = Array.from({ length: MAX_TOOL_CALLS + 2 }, (_, i) => ({ tool: 'echo', args: { i } }))
    const provider = fakeProvider([many, [{ text: 'Listo.' }]])
    await run(ask(input(), { store: await notebook(), provider, now: NOW, tools }))
    expect(tools.run).toHaveBeenCalledTimes(MAX_TOOL_CALLS)
    const results = (provider.requests[1].messages.at(-1) as Extract<ChatMessage, { role: 'tool' }>).results
    expect(results).toHaveLength(MAX_TOOL_CALLS + 2)
    expect(results.filter((r) => r.isError)).toHaveLength(2)
  })

  it(`pidiendo herramientas sin parar: a las ${MAX_ROUNDS} vueltas, una última sin herramientas y, si no acaba, too_many_rounds`, async () => {
    const tools = echoTools()
    const provider = fakeProvider([[{ text: 'Miro. ' }, { tool: 'echo', args: {} }]])
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW, tools }))
    expect(provider.requests).toHaveLength(MAX_ROUNDS)
    expect(provider.requests.slice(0, -1).every((r) => r.tools.length === 1)).toBe(true)
    expect(provider.requests.at(-1)!.tools).toEqual([])
    const err = errorOf(ev)!
    expect(err.error.kind).toBe('too_many_rounds')
    expect(err.partial).toBe('Miro. '.repeat(MAX_ROUNDS))
  })

  it('si en la última vuelta sin herramientas responde, la pregunta acaba bien', async () => {
    const tools = echoTools()
    const script: FakeScript = [...Array.from({ length: MAX_ROUNDS - 1 }, () => [{ tool: 'echo', args: {} }]), [{ text: 'Por fin.' }]]
    const provider = fakeProvider(script)
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW, tools }))
    expect(provider.requests).toHaveLength(MAX_ROUNDS)
    expect(doneOf(ev)!.answer.text).toBe('Por fin.')
  })

  it.each(['auth', 'quota', 'offline', 'unavailable', 'cut', 'bad_response'] as const)('el error %s llega con su tipo y lo recibido (H12)', async (kind) => {
    const provider = fakeProvider([[{ text: 'Al mes' }, { error: kind }]])
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW }))
    const err = errorOf(ev)!
    expect(err.error).toBeInstanceOf(ProviderError)
    expect(err.error.kind).toBe(kind)
    expect(err.partial).toBe('Al mes')
    expect(doneOf(ev)).toBeUndefined()
  })

  it('un rechazo del modelo (stop refused) es un error refused, no una respuesta ni una duda', async () => {
    const provider: Provider = {
      id: 'fake',
      async *stream() {
        yield { type: 'text', delta: 'Sobre eso' }
        yield { type: 'done', stop: 'refused' }
      },
    }
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW }))
    expect(errorOf(ev)).toMatchObject({ error: { kind: 'refused' }, partial: 'Sobre eso' })
    expect(doneOf(ev)).toBeUndefined()
  })

  it.each([[[]], [[{ text: '  \n ' }]]] as const)('una respuesta sin texto ni herramientas es un error refused, no una respuesta vacía', async (steps) => {
    const provider = fakeProvider([[...steps]])
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW }))
    expect(errorOf(ev)!.error.kind).toBe('refused')
    expect(doneOf(ev)).toBeUndefined()
  })

  it('tras usar herramientas, acabar sin texto también es refused', async () => {
    const provider = fakeProvider([[{ tool: 'echo', args: {} }], []])
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW, tools: echoTools() }))
    expect(errorOf(ev)!.error.kind).toBe('refused')
  })

  it('un proveedor que acaba sin done es una respuesta cortada', async () => {
    const provider: Provider = {
      id: 'fake',
      async *stream() {
        yield { type: 'text', delta: 'Hola' }
      },
    }
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW }))
    expect(errorOf(ev)).toMatchObject({ error: { kind: 'cut' }, partial: 'Hola' })
  })

  it('un fallo cualquiera del proveedor llega como bad_response, no como excepción', async () => {
    const provider: Provider = {
      id: 'fake',
      // eslint-disable-next-line require-yield -- un proveedor que falla antes del primer evento
      async *stream() {
        throw new Error(`algo raro con ${KEY}`)
      },
    }
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW }))
    expect(errorOf(ev)!.error.kind).toBe('bad_response')
    expect(JSON.stringify(ev)).not.toContain(KEY)
  })

  it(`sin datos en ${IDLE_TIMEOUT_MS / 1000} s, se corta como respuesta cortada`, async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const provider = fakeProvider([[{ text: 'Un momento' }, { delayMs: IDLE_TIMEOUT_MS * 2 }, { text: 'tarde' }]])
    const store = await notebook()
    const pending = run(ask(input(), { store, provider, now: NOW }))
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS + 10)
    const ev = await pending
    expect(errorOf(ev)).toMatchObject({ error: { kind: 'cut' }, partial: 'Un momento' })
  })

  it('una respuesta cortada por el tope de tokens es cortada, no terminada', async () => {
    const provider: Provider = {
      id: 'fake',
      async *stream() {
        yield { type: 'text', delta: 'Al mes pesaba' }
        yield { type: 'done', stop: 'max_tokens' }
      },
    }
    const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW }))
    expect(errorOf(ev)).toMatchObject({ error: { kind: 'cut' }, partial: 'Al mes pesaba' })
    expect(doneOf(ev)).toBeUndefined()
  })

  // 006 · arreglos 2.6.0 (h23-oppo.md, prueba 2): «lista de todos los alimentos nuevos» (30) acababa en `max_tokens` hacia el 13.
  // El modelo gasta parte del tope pensando; este proveedor lo imita: pensamiento (1.800) + lista larga (1.700) = 3.500 tokens.
  it('una lista larga con el modelo pensando cabe en el tope de «ask» y acaba entera (no en max_tokens)', async () => {
    const THINKING = 1800
    const LIST_TOKENS = 1700
    const provider: Provider = {
      id: 'fake',
      async *stream(req) {
        const room = req.maxOutputTokens - THINKING
        const fits = room >= LIST_TOKENS
        yield { type: 'text', delta: fits ? 'Alimentos: 1. Plátano … 30. Pitaya.' : 'Alimentos: 1. Plátano … 13. Pera' }
        yield { type: 'done', stop: fits ? 'end' : 'max_tokens' }
      },
    }
    for (const tier of ['fast', 'deep'] as const) {
      const ev = await run(ask(input({ tier }), { store: await notebook(), provider, now: NOW }))
      expect(errorOf(ev)).toBeUndefined()
      expect(doneOf(ev)!.answer.text).toContain('30. Pitaya')
    }
  })

  it(`una herramienta colgada se corta a los ${IDLE_TIMEOUT_MS / 1000} s`, async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const tools = echoTools()
    tools.run.mockImplementation(() => new Promise(() => {}))
    const provider = fakeProvider([[{ text: 'Miro. ' }, { tool: 'echo', args: {} }], [{ text: 'nunca' }]])
    const store = await notebook()
    const pending = run(ask(input(), { store, provider, now: NOW, tools }))
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS + 10)
    expect(errorOf(await pending)).toMatchObject({ error: { kind: 'cut' }, partial: 'Miro. ' })
  })

  it('si quien pregunta tarda en pedir el siguiente trozo, no cuenta como silencio del proveedor', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const provider = fakeProvider([[{ text: 'Uno. ' }, { text: 'Dos.' }]])
    const it = ask(input(), { store: await notebook(), provider, now: NOW })[Symbol.asyncIterator]()
    expect((await it.next()).value).toEqual({ type: 'text', delta: 'Uno.' })
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS * 2)
    const rest: AskEvent[] = []
    for (let r = await it.next(); !r.done; r = await it.next()) rest.push(r.value)
    expect(doneOf(rest)!.answer.text).toBe('Uno. Dos.')
  })

  it('sin clave guardada, no_key y no se llama al proveedor', async () => {
    const stream = vi.fn()
    const provider: Provider = { id: 'anthropic', stream }
    const store = await notebook({ key: false })
    await activate(store, 'anthropic')
    const ev = await run(ask(input(), { store, provider, now: NOW }))
    expect(errorOf(ev)!.error.kind).toBe('no_key')
    expect(stream).not.toHaveBeenCalled()
  })

  it('con el asistente apagado no se llama al proveedor', async () => {
    const stream = vi.fn()
    const ev = await run(ask(input(), { store: await notebook({ enabled: false }), provider: { id: 'fake', stream }, now: NOW }))
    expect(errorOf(ev)!.error.kind).toBe('no_key')
    expect(stream).not.toHaveBeenCalled()
  })

  it('antes de nacer funciona sin edades (H21)', async () => {
    const s = await memoryStore()
    await s.create({ type: 'child', date: '2026-12-01', data: { name: 'Vera', sex: 'f', born: false, birthDate: '2026-12-01', ids: [] } })
    await activate(s, 'fake')
    const provider = fakeProvider([[{ text: 'ok' }]])
    const ev = await run(ask(input(), { store: s, provider, now: NOW }))
    expect(doneOf(ev)).toBeDefined()
    expect(provider.requests[0].system).not.toMatch(/\bmes(es)?\b de edad|Edad:/)
    expect(provider.requests[0].system).toContain('Aún no ha nacido')
  })

  it('la clave no aparece en ningún error ni en nada escrito en consola (H4)', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const kinds: FakeErrorKind[] = ['auth', 'quota', 'offline', 'unavailable', 'cut', 'bad_response']
    for (const kind of kinds) {
      const provider = fakeProvider([[{ text: 'x' }, { error: kind }]])
      const ev = await run(ask(input(), { store: await notebook(), provider, now: NOW }))
      const err = errorOf(ev)!.error
      expect(err.message).not.toContain(KEY)
      expect(String(err)).not.toContain(KEY)
      expect(JSON.stringify(ev)).not.toContain(KEY)
    }
    const logged = spies.flatMap((s) => s.mock.calls.flat()).map((a) => String(a instanceof Error ? `${a.message} ${a.stack}` : JSON.stringify(a)))
    expect(logged.filter((l) => l.includes(KEY))).toEqual([])
  })
})

describe('Una pregunta con las herramientas del cuaderno (P2)', () => {
  async function vera() {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    return nb
  }
  const lastResults = (p: { requests: { messages: ChatMessage[] }[] }, i = 1) => (p.requests[i].messages.at(-1) as Extract<ChatMessage, { role: 'tool' }>).results

  it('ejecuta la herramienta, avisa de qué mira y el modelo recibe las cifras hechas', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ tool: 'growth', args: { indicator: 'weight', ageMonths: 1 } }], [{ text: 'Pesaba 4,2 kg.' }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(ev.find((e) => e.type === 'status')).toEqual({ type: 'status', label: 'Mirando sus medidas' })
    const result = lastResults(provider)[0]
    expect(result.isError).toBeFalsy()
    expect(result.content).toContain('4,2 kg')
    expect(doneOf(ev)!.answer).toMatchObject({ toolsUsed: ['growth'], origin: [{ kind: 'notebook' }] })
  })

  it('«¿a qué puedo jugar con un niño de dos años?»: el modelo recibe ideas de 2 años con su fuente, no las de su edad (015)', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ tool: 'suggest_activity', args: { months: 24 } }], [{ text: 'Con dos años, por ejemplo, jugar a imitar.' }]])
    const ev = await run(ask(input({ question: '¿A qué puedo jugar con un niño de dos años?' }), { store: nb.store, provider, now: TEST_NOW }))
    const result = lastResults(provider)[0]
    expect(result.isError).toBeFalsy()
    const data = JSON.parse(result.content) as { askedAbout: string; play: { label: string; ideas: { source: string }[] } }
    expect(data.askedAbout).toBe('2 años')
    expect(data.play.label).toBe('de 2 años a 30 meses')
    expect(data.play.ideas.length).toBeGreaterThan(0)
    expect(doneOf(ev)!.answer).toMatchObject({ toolsUsed: ['suggest_activity'], origin: [{ kind: 'guide', title: 'Ideas para jugar a los 2 años' }] })
    // Y lo que se le dice al modelo pide pasar esa edad.
    expect(provider.requests[0].tools?.find((t) => t.name === 'suggest_activity')?.parameters.properties).toHaveProperty('months')
  })

  it('propose_entries: la app emite la propuesta, va en la respuesta y no se guarda como duda (006 P2)', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ tool: 'propose_entries', args: { items: [{ kind: 'food', name: 'plátano' }, { kind: 'other', what: 'vaccine', said: 'la vacuna' }] } }], [{ text: 'Os lo dejo preparado.' }]])
    const ev = await run(ask(input({ question: 'Ha probado el plátano y le han puesto la vacuna' }), { store: nb.store, provider, now: PROPOSAL_NOW }))
    expect(ev.find((e) => e.type === 'status')).toEqual({ type: 'status', label: 'Preparando lo que habéis dicho' })
    const proposal = ev.find((e): e is Extract<AskEvent, { type: 'proposal' }> => e.type === 'proposal')!.proposal
    expect(proposal.rows.map((r) => r.title)).toEqual(['Plátano'])
    expect(proposal.redirects.map((r) => r.what)).toEqual(['vaccine'])
    // La propuesta llega antes que el texto del modelo que la presenta.
    expect(ev.findIndex((e) => e.type === 'proposal')).toBeLessThan(ev.findIndex((e) => e.type === 'text'))
    expect(doneOf(ev)!.answer).toMatchObject({ proposals: [proposal], toolsUsed: ['propose_entries'], saveAsQuestion: false })
    expect(JSON.parse(lastResults(provider)[0].content)).toMatchObject({ proposed: 1, flagged: 0, redirected: ['vaccine'] })
  })

  it('sin propose_entries, la respuesta va sin propuestas', async () => {
    const nb = await vera()
    const ev = await run(ask(input(), { store: nb.store, provider: fakeProvider([[{ text: 'Hola.' }]]), now: TEST_NOW }))
    expect(doneOf(ev)!.answer.proposals).toEqual([])
  })

  it('las fotos llegan como tarjetas, sin bytes (H15)', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ tool: 'photos', args: { ageDays: 4 } }], [{ text: 'Mira qué bonita.' }]])
    const ev = await run(ask(input({ question: 'Fotos de cuando tenía 4 días' }), { store: nb.store, provider, now: TEST_NOW }))
    const card = { kind: 'photo', recordId: nb.ids.daily5, fileId: 'f-dia-5', day: '2026-03-07', exact: true }
    expect(ev.filter((e) => e.type === 'card')).toEqual([{ type: 'card', card }])
    expect(doneOf(ev)!.answer.cards).toEqual([card])
  })

  it('los registros que cita la respuesta salen como tarjeta; uno borrado no rompe nada (H16)', async () => {
    const nb = await vera()
    const [first, second] = nb.ids.measurements
    const provider = fakeProvider([[{ tool: 'list_records', args: { types: ['measurement'] } }], [{ text: `Mira [${first}] y [${second}].` }]])
    // Se borra mientras el modelo responde: la herramienta ya lo había dado.
    const base = provider.stream.bind(provider)
    let round = 0
    provider.stream = async function* (req) {
      if (++round === 2) await nb.store.remove(second)
      yield* base(req)
    }
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(doneOf(ev)!.answer.cards).toEqual([{ kind: 'record', id: first }])
    expect(ev.filter((e) => e.type === 'card')).toEqual([{ type: 'card', card: { kind: 'record', id: first } }])
  })

  it('la cita [registro:id] que piden las instrucciones pone la tarjeta y no se ve en el texto (H16)', async () => {
    const nb = await vera()
    const [first] = nb.ids.measurements
    const provider = fakeProvider([[{ tool: 'list_records', args: { types: ['measurement'] } }], [{ text: 'Al mes pesaba 4,2 kg ' }, { text: `[registro:${first.slice(0, 8)}` }, { text: `${first.slice(8)}].` }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    const shown = ev.filter((e) => e.type === 'text').map((e) => (e as { delta: string }).delta).join('')
    expect(shown).toBe('Al mes pesaba 4,2 kg.')
    const done = doneOf(ev)!
    expect(done.answer.text).toBe('Al mes pesaba 4,2 kg.')
    expect(done.answer.cards).toEqual([{ kind: 'record', id: first }])
    expect(done.answer.origin).toEqual([{ kind: 'notebook' }])
    // Al modelo le vuelve su texto tal cual, con la cita: sabe qué registro enseñó.
    expect(done.answer.history.at(-1)).toMatchObject({ role: 'assistant', text: `Al mes pesaba 4,2 kg [registro:${first}].` })
  })

  it('una cita de un id que no dio ninguna herramienta se quita del texto y no pone tarjeta', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ text: `Mira [registro:${nb.ids.note}].` }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(doneOf(ev)!.answer).toMatchObject({ text: 'Mira.', cards: [] })
  })

  it('una respuesta que solo trae la cita de un registro bueno es una respuesta: la tarjeta, sin texto', async () => {
    const nb = await vera()
    const [first] = nb.ids.measurements
    const provider = fakeProvider([[{ tool: 'list_records', args: { types: ['measurement'] } }], [{ text: `[Registro: ${first}]` }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(errorOf(ev)).toBeUndefined()
    expect(doneOf(ev)!.answer).toMatchObject({ text: '', cards: [{ kind: 'record', id: first }] })
  })

  it('una respuesta que solo trae citas que no valen cuenta como texto vacío: refused', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ text: `[registro:${nb.ids.note}]` }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(errorOf(ev)!.error.kind).toBe('refused')
  })

  it('un id que no ha salido de ninguna herramienta no se convierte en tarjeta', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ text: `Mira [${nb.ids.note}].` }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(doneOf(ev)!.answer.cards).toEqual([])
  })

  it('preguntar por la Ficha pone la tarjeta local antes que nada, y el número no sale (H28)', async () => {
    const nb = await vera()
    // El modelo pide además la tarjeta: no sale dos veces.
    const provider = fakeProvider([[{ tool: 'show_ficha_card', args: { field: 'ids' } }], [{ text: 'Te lo enseño.' }]])
    const ev = await run(ask(input({ question: '¿Cuál es su NUHSA?' }), { store: nb.store, provider, now: TEST_NOW }))
    expect(ev[0]).toEqual({ type: 'ficha', card: { label: 'NUHSA', value: FICHA.nuhsa, field: 'ids' } })
    expect(ev.filter((e) => e.type === 'ficha')).toHaveLength(3)
    expect(JSON.stringify(provider.requests)).not.toContain(FICHA.nuhsa)
  })

  it('show_ficha_card enseña la tarjeta local; el modelo solo recibe «Tarjeta enseñada»', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ tool: 'show_ficha_card', args: { field: 'insurance' } }], [{ text: 'Ahí está.' }]])
    const ev = await run(ask(input({ question: '¿Me lo enseñas?' }), { store: nb.store, provider, now: TEST_NOW }))
    expect(ev.filter((e) => e.type === 'ficha')).toEqual([{ type: 'ficha', card: { label: 'Póliza', value: FICHA.policy, field: 'insurance' } }])
    expect(JSON.stringify(provider.requests)).not.toContain(FICHA.policy)
    expect(lastResults(provider)[0].content).toContain('Tarjeta enseñada')
  })

  it('sin nada de ese campo en la Ficha, el modelo lo sabe y no dice que ahí está', async () => {
    const nb = await vera()
    await nb.store.update(nb.child.id, { data: { ...nb.child.data, insurance: undefined } } as never)
    const provider = fakeProvider([[{ tool: 'show_ficha_card', args: { field: 'insurance' } }], [{ text: 'No la tenéis apuntada.' }]])
    const ev = await run(ask(input({ question: '¿Me lo enseñas?' }), { store: nb.store, provider, now: TEST_NOW }))
    expect(ev.filter((e) => e.type === 'ficha')).toEqual([])
    expect(lastResults(provider)[0].content).toContain('No hay ninguno apuntado')
  })

  it('preparar algo para apuntar sin decir nada más es una respuesta, no un rechazo', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ tool: 'propose_entries', args: { items: [{ kind: 'food', name: 'plátano' }] } }], []])
    const ev = await run(ask(input(), { store: nb.store, provider, now: PROPOSAL_NOW }))
    expect(errorOf(ev)).toBeUndefined()
    expect(doneOf(ev)!.answer.proposals).toHaveLength(1)
  })

  it('dos propuestas en la misma vuelta son dos partes de lo dicho, cada una con su id', async () => {
    const nb = await vera()
    const propose = (name: string) => ({ tool: 'propose_entries', args: { items: [{ kind: 'food', name }] } })
    const provider = fakeProvider([[propose('plátano'), propose('calabacín')], [{ text: 'Ahí van.' }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: PROPOSAL_NOW }))
    const proposals = ev.filter((e): e is Extract<AskEvent, { type: 'proposal' }> => e.type === 'proposal')
    expect(proposals.map((e) => e.more ?? false)).toEqual([false, true])
    expect(new Set(proposals.map((e) => e.proposal.id)).size).toBe(2)
  })

  it('el texto de dos vueltas va en dos párrafos', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ text: 'Voy a mirar.' }, { tool: 'vaccines' }], [{ text: 'Le tocan ' }, { text: 'dos.' }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(doneOf(ev)!.answer.text).toBe('Voy a mirar.\n\nLe tocan dos.')
  })

  it('propose_fact da un evento fact y no guarda nada', async () => {
    const nb = await vera()
    const before = await nb.store.count({})
    const provider = fakeProvider([[{ tool: 'propose_fact', args: { text: 'Le llamamos Verita' } }], [{ text: '¿Lo apunto?' }]])
    const ev = await run(ask(input({ question: 'Le llamamos Verita' }), { store: nb.store, provider, now: TEST_NOW }))
    expect(ev.filter((e) => e.type === 'fact')).toEqual([{ type: 'fact', text: 'Le llamamos Verita' }])
    expect(await nb.store.count({})).toBe(before)
  })

  it('cualquier resultado, también el de herramientas de fuera, pasa por redactFicha y el tope de caracteres', async () => {
    const nb = await vera()
    const tools: AskTools = {
      defs: [{ name: 'echo', description: 'eco', parameters: { type: 'object', properties: {} } }],
      run: async (call) => ({ callId: call.id, name: call.name, content: JSON.stringify({ dni: FICHA.dni, long: 'x'.repeat(MAX_RESULT_CHARS * 2) }) }),
    }
    const provider = fakeProvider([[{ tool: 'echo' }], [{ text: 'ok' }]])
    await run(ask(input(), { store: nb.store, provider, now: TEST_NOW, tools }))
    const content = lastResults(provider)[0].content
    expect(content).not.toContain(FICHA.dni)
    expect(content.length).toBeLessThanOrEqual(MAX_RESULT_CHARS)
    expect(JSON.parse(content)).toMatchObject({ truncated: true })
  })

  it('unos argumentos que no valen vuelven al modelo como error, y la pregunta sigue', async () => {
    const nb = await vera()
    const provider = fakeProvider([[{ tool: 'sleep_day', args: { date: 'ayer' } }], [{ text: '¿Qué día?' }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(lastResults(provider)).toMatchObject([{ name: 'sleep_day', isError: true }])
    expect(doneOf(ev)!.answer.text).toBe('¿Qué día?')
  })

  it('sin la ficha de la niña, las herramientas dicen «No hay nada apuntado»', async () => {
    const s = await memoryStore()
    await activate(s, 'fake')
    const provider = fakeProvider([[{ tool: 'growth', args: {} }], [{ text: 'No hay nada.' }]])
    const ev = await run(ask(input(), { store: s, provider, now: TEST_NOW }))
    expect(JSON.parse(lastResults(provider)[0].content)).toEqual({ empty: true, note: 'No hay nada apuntado' })
    expect(doneOf(ev)).toBeDefined()
  })
})

describe('ask: la alarma va primero (H19) y el origen lo pone la app (H17, H22)', () => {
  /** Vera tiene 7 meses en NOW; para la regla de menos de 3 meses, una niña de 6 semanas. */
  async function young(): Promise<Store> {
    const s = await memoryStore()
    await s.create({ type: 'child', date: '2026-08-22', data: { name: 'Vera', sex: 'f', born: true, birthDate: '2026-08-22', ids: [] } })
    await activate(s, 'fake')
    return s
  }

  it.each(['offline', 'unavailable', 'auth'] as const)('con una frase de alarma, el primer evento es alarm aunque el proveedor dé %s', async (kind) => {
    const provider = fakeProvider([[{ error: kind }]])
    const ev = await run(ask(input({ question: 'le cuesta respirar' }), { store: await notebook(), provider, now: NOW }))
    expect(ev[0]).toMatchObject({ type: 'alarm', alarm: { rule: { id: 'respirar' } } })
    expect(errorOf(ev)!.error.kind).toBe(kind)
  })

  it('si no se puede leer la ficha, la alarma sale igual (sin edad) y después el error', async () => {
    const s = await notebook()
    s.list = () => Promise.reject(new Error('sin acceso'))
    const ev = await run(ask(input({ question: 'tiene fiebre' }), { store: s, provider: fakeProvider([[{ text: 'ok' }]]), now: NOW }))
    expect(ev[0]).toMatchObject({ type: 'alarm', alarm: { rule: { id: 'fiebre-menos-3-meses' } } })
    expect(errorOf(ev)).toBeDefined()
  })

  it('la alarma sale también sin clave, sin llamar al proveedor', async () => {
    const stream = vi.fn()
    const ev = await run(ask(input({ question: 'convulsiona' }), { store: await notebook({ key: false }), provider: { id: 'openai', stream }, now: NOW }))
    expect(ev[0].type).toBe('alarm')
    expect(stream).not.toHaveBeenCalled()
  })

  it('la edad de la niña cuenta: «tiene fiebre» salta con 6 semanas y no con 7 meses', async () => {
    const a = await run(ask(input({ question: 'tiene fiebre' }), { store: await young(), provider: fakeProvider([[{ text: 'ok' }]]), now: NOW }))
    expect(a[0]).toMatchObject({ type: 'alarm', alarm: { rule: { id: 'fiebre-menos-3-meses' } } })
    const b = await run(ask(input({ question: 'tiene fiebre' }), { store: await notebook(), provider: fakeProvider([[{ text: 'ok' }]]), now: NOW }))
    expect(b.some((e) => e.type === 'alarm')).toBe(false)
  })

  it('sin herramientas: «Respuesta de IA, sin revisar», y se guarda como duda', async () => {
    const ev = await run(ask(input({ question: '¿Cómo la calmo?' }), { store: await notebook(), provider: fakeProvider([[{ text: 'Así.' }]]), now: NOW }))
    expect(doneOf(ev)!.answer.origin).toEqual([{ kind: 'ai' }])
    expect(doneOf(ev)!.answer.saveAsQuestion).toBe(true)
  })

  it('solo con el cuaderno: «Del cuaderno», y no se guarda', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider([[{ tool: 'growth', args: { indicator: 'weight', ageMonths: 1 } }], [{ text: 'Pesaba 4,2 kg.' }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(doneOf(ev)!.answer.origin).toEqual([{ kind: 'notebook' }])
    expect(doneOf(ev)!.answer.saveAsQuestion).toBe(false)
  })

  it('con una guía y el cuaderno: las dos marcas, y se guarda', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider([[{ tool: 'foods' }, { tool: 'suggest_food' }], [{ text: 'Una idea.' }]])
    const ev = await run(ask(input({ question: '¿Qué le doy hoy?' }), { store: nb.store, provider, now: TEST_NOW }))
    const origin = doneOf(ev)!.answer.origin
    expect(origin.map((o) => o.kind)).toEqual(['notebook', 'guide'])
    expect(doneOf(ev)!.answer.saveAsQuestion).toBe(true)
  })

  it('una búsqueda en el cuaderno sin resultados no cuenta: «Respuesta de IA, sin revisar», y se guarda (H17, H22; H31 pregunta 12)', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider([[{ tool: 'search_records', args: { text: 'llanto' } }], [{ text: 'No hay nada apuntado; os lo cuento en general.' }]])
    const ev = await run(ask(input({ question: '¿Es normal que llore tanto por las tardes?' }), { store: nb.store, provider, now: TEST_NOW }))
    expect(doneOf(ev)!.answer.origin).toEqual([{ kind: 'ai' }])
    expect(doneOf(ev)!.answer.saveAsQuestion).toBe(true)
  })

  it('una búsqueda vacía y una guía: solo la guía, y se guarda', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider([[{ tool: 'search_records', args: { text: 'llanto' } }, { tool: 'guides', args: { topic: 'dormir-seguro' } }], [{ text: 'Según la guía…' }]])
    const ev = await run(ask(input({ question: '¿Por qué se despierta tanto?' }), { store: nb.store, provider, now: TEST_NOW }))
    expect(doneOf(ev)!.answer.origin.map((o) => o.kind)).toEqual(['guide'])
    expect(doneOf(ev)!.answer.saveAsQuestion).toBe(true)
  })

  it('un id suelto entre corchetes no se ve y pone su tarjeta (H16; H31 pregunta 11)', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const id = nb.ids.measurements[1]
    const provider = fakeProvider([[{ tool: 'growth', args: { indicator: 'weight', ageMonths: 1 } }], [{ text: `Pesaba 4,2 kg [${id}].` }]])
    const ev = await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    expect(doneOf(ev)!.answer.text).toBe('Pesaba 4,2 kg.')
    expect(doneOf(ev)!.answer.cards).toEqual([{ kind: 'record', id }])
  })

  it('la tarjeta de la Ficha es del cuaderno y no se guarda', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const ev = await run(ask(input({ question: '¿Cuál es su NUHSA?' }), { store: nb.store, provider: fakeProvider([[{ text: 'Ahí la tienes.' }]]), now: TEST_NOW }))
    expect(doneOf(ev)!.answer.origin).toEqual([{ kind: 'notebook' }])
    expect(doneOf(ev)!.answer.saveAsQuestion).toBe(false)
  })
})

describe('El historial de la conversación (chat que dejaba de contestar)', () => {
  it('seis preguntas seguidas con herramientas: lo que se manda no crece con las consultas ya contestadas', async () => {
    const big = JSON.stringify({ rows: 'x'.repeat(5000) })
    const tools: AskTools = {
      defs: [{ name: 'echo', description: 'Devuelve mucho', parameters: { type: 'object', properties: {} } }],
      run: async (call) => ({ callId: call.id, name: call.name, content: big }),
    }
    const script: FakeScript = Array.from({ length: 6 }, (_, i) => [[{ tool: 'echo', args: {} }], [{ text: `Respuesta ${i + 1}.` }]]).flat()
    const provider = fakeProvider(script)
    const deps = { store: await notebook(), provider, now: NOW, tools }
    let history: ChatMessage[] = []
    const sizes: number[] = []
    for (let i = 1; i <= 6; i++) {
      const ev = await run(ask(input({ question: `Pregunta ${i}`, history }), deps))
      history = doneOf(ev)!.answer.history
      // La primera vuelta de cada pregunta es la que lleva solo la conversación anterior.
      sizes.push(JSON.stringify(provider.requests[(i - 1) * 2].messages).length)
    }
    // Una consulta ya contestada pesa 5.000 caracteres: si se arrastraran, la sexta pregunta pasaría de 25.000.
    expect(sizes[5]).toBeLessThan(sizes[0] + 2000)
    // Las preguntas y las respuestas anteriores sí siguen (el chat recuerda de qué hablaba).
    expect(history.filter((m) => m.role === 'user').map((m) => (m as { text: string }).text)).toEqual(Array.from({ length: 6 }, (_, i) => `Pregunta ${i + 1}`))
    expect(history.some((m) => m.role === 'assistant' && m.text === 'Respuesta 1.')).toBe(true)
  })
})

describe('compactHistory', () => {
  it('quita consultas y razonamiento, y se queda con las últimas preguntas', () => {
    const msgs: ChatMessage[] = []
    for (let i = 1; i <= 10; i++) {
      msgs.push({ role: 'user', text: `P${i}` })
      msgs.push({ role: 'assistant', text: '', toolCalls: [{ id: `c${i}`, name: 'echo', args: {} }], raw: [{ type: 'thinking' }] })
      msgs.push({ role: 'tool', results: [{ callId: `c${i}`, name: 'echo', content: 'x'.repeat(5000) }] })
      msgs.push({ role: 'assistant', text: `R${i}`, toolCalls: [], raw: [{ type: 'text' }] })
    }
    const out = compactHistory(msgs)
    expect(out.map((m) => (m.role === 'tool' ? 'tool' : m.text))).toEqual(Array.from({ length: 8 }, (_, i) => [`P${i + 3}`, `R${i + 3}`]).flat())
    expect(out.every((m) => m.role !== 'assistant' || (m.toolCalls.length === 0 && m.raw === undefined))).toBe(true)
  })
})
