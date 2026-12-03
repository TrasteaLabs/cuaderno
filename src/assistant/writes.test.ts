import { describe, expect, it } from 'vitest'
import type { Store } from '../store/records'
import { memoryStore } from '../test/memoryStore'
import { ask, type Answer, type AskEvent, type AskInput } from './ask'
import { MODELS } from './models'
import { fakeProvider } from './providers/fake'
import { activate } from './settings'
import { MAX_FACTS } from './context'
import { FICHA, TEST_NOW, testNotebook } from './testNotebook'
import { acceptFact, FACT_MAX_CHARS, saveQuestion, type QuestionMeta } from './writes'

/**
 * 005 P4: las dos únicas escrituras del asistente (H26). Una duda se guarda sola al acabar una respuesta que lo pide
 * (H22); un hecho, solo si la familia lo acepta (H24), y sale en la pregunta siguiente.
 */

async function notebook(): Promise<Store> {
  const s = await memoryStore()
  await s.create({ type: 'child', date: '2026-03-03', data: { name: 'Vera', sex: 'f', born: true, birthDate: '2026-03-03', ids: [] } })
  await activate(s, 'fake')
  return s
}

const input = (over: Partial<AskInput> = {}): AskInput => ({ question: '¿Cuándo puede tomar huevo?', history: [], tier: 'fast', signal: new AbortController().signal, ...over })
const meta = (over: Partial<QuestionMeta> = {}): QuestionMeta => ({ question: '¿Cuándo puede tomar huevo?', provider: 'fake', tier: 'fast', now: TEST_NOW, ...over })

async function run(it: AsyncIterable<AskEvent>): Promise<AskEvent[]> {
  const out: AskEvent[] = []
  for await (const e of it) out.push(e)
  return out
}
const answerOf = (ev: AskEvent[]): Answer | null => ev.find((e): e is Extract<AskEvent, { type: 'done' }> => e.type === 'done')?.answer ?? null
const questions = (s: Store) => s.list<'question'>({ types: ['question'], includeDeleted: true })
const facts = (s: Store) => s.list<'family_fact'>({ types: ['family_fact'], includeDeleted: true })

describe('saveQuestion (H22)', () => {
  it('guarda la pregunta, la respuesta, el origen con su fuente, el proveedor, el modelo y quién preguntó', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    await nb.store.setMeta('author', 'Mamá')
    const provider = fakeProvider([[{ tool: 'foods' }, { tool: 'suggest_food' }], [{ text: 'Una idea: ' }, { text: 'calabaza asada.' }]])
    const answer = answerOf(await run(ask(input({ question: '¿Qué le doy hoy?' }), { store: nb.store, provider, now: TEST_NOW })))!
    expect(answer.saveAsQuestion).toBe(true)

    const saved = await saveQuestion(nb.store, answer, meta({ question: '¿Qué le doy hoy?', tier: 'deep' }))
    expect(saved).not.toBeNull()
    // El cuaderno de prueba ya trae sus dos dudas «para el pediatra» (006): la nueva es la que no estaba.
    const [e] = (await questions(nb.store)).filter((q) => !nb.ids.doubts.includes(q.id))
    expect(e.id).toBe(saved!.id)
    expect(e).toMatchObject({ type: 'question', childId: nb.child.id, parentId: null, date: '2026-10-03', time: '10:00', deletedAt: null })
    expect(e.data).toMatchObject({ question: '¿Qué le doy hoy?', answer: 'Una idea: calabaza asada.', forPediatrician: false, author: 'Mamá', provider: 'fake', model: MODELS.fake.deep })
    const guide = e.data.origin.find((o) => o.kind === 'guide')
    expect(e.data.origin.map((o) => o.kind)).toEqual(['notebook', 'guide'])
    expect(guide).toMatchObject({ title: expect.any(String), sourceTitle: expect.any(String), url: expect.stringMatching(/^https:\/\//), reviewedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
  })

  it('una de IA sin revisar también se guarda; sin firma en el móvil, sin autor', async () => {
    const s = await notebook()
    const answer = answerOf(await run(ask(input(), { store: s, provider: fakeProvider([[{ text: 'Desde los 6 meses, poco a poco.' }]]), now: TEST_NOW })))!
    const e = await saveQuestion(s, answer, meta())
    expect(e?.data.origin).toEqual([{ kind: 'ai' }])
    expect(e?.data).not.toHaveProperty('author')
  })

  it('«¿cuánto pesaba al mes?», que solo sale del cuaderno, no se guarda', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const provider = fakeProvider([[{ tool: 'growth', args: { indicator: 'weight', ageMonths: 1 } }], [{ text: 'Pesaba 4,2 kg.' }]])
    const answer = answerOf(await run(ask(input({ question: '¿Cuánto pesaba al mes?' }), { store: nb.store, provider, now: TEST_NOW })))!
    expect(answer.saveAsQuestion).toBe(false)
    expect(await saveQuestion(nb.store, answer, meta({ question: '¿Cuánto pesaba al mes?' }))).toBeNull()
    expect((await questions(nb.store)).map((q) => q.id).sort()).toEqual([...nb.ids.doubts].sort())
  })

  it.each(['cut', 'offline', 'quota'] as const)('una respuesta que acaba en error (%s) no se guarda', async (kind) => {
    const s = await notebook()
    const ev = await run(ask(input(), { store: s, provider: fakeProvider([[{ text: 'Desde los' }, { error: kind }]]), now: TEST_NOW }))
    expect(ev.at(-1)?.type).toBe('error')
    expect(await saveQuestion(s, answerOf(ev), meta())).toBeNull()
    expect(await questions(s)).toEqual([])
  })

  it('parada a medias (atrás o Parar), no se guarda', async () => {
    const s = await notebook()
    const ctl = new AbortController()
    const events: AskEvent[] = []
    for await (const e of ask(input({ signal: ctl.signal }), { store: s, provider: fakeProvider([[{ text: 'Desde ' }, { delayMs: 50 }, { text: 'los 6 meses' }]]), now: TEST_NOW })) {
      events.push(e)
      if (e.type === 'text') ctl.abort()
    }
    expect(await saveQuestion(s, answerOf(events), meta())).toBeNull()
    expect(await questions(s)).toEqual([])
  })

  it('una respuesta que dice guardarse pero viene vacía, o con la pregunta vacía, no deja registro', async () => {
    const s = await notebook()
    const empty: Answer = { text: '  ', cards: [], origin: [{ kind: 'ai' }], toolsUsed: [], history: [], saveAsQuestion: true, proposals: [] }
    expect(await saveQuestion(s, empty, meta())).toBeNull()
    expect(await saveQuestion(s, { ...empty, text: 'Algo' }, meta({ question: ' ' }))).toBeNull()
    expect(await questions(s)).toEqual([])
  })
})

describe('acceptFact (H24)', () => {
  it('guarda el hecho aceptado, con autor y fecha', async () => {
    const s = await notebook()
    await s.setMeta('author', 'Papá')
    const e = await acceptFact(s, '  Vamos a la guardería desde enero  ', TEST_NOW)
    const [saved] = await facts(s)
    expect(saved.id).toBe(e!.id)
    expect(saved).toMatchObject({ type: 'family_fact', date: '2026-10-03', deletedAt: null, data: { text: 'Vamos a la guardería desde enero', author: 'Papá' } })
  })

  it('una propuesta sin aceptar no deja registro: proponer no escribe', async () => {
    const s = await notebook()
    const before = await s.count()
    const ev = await run(ask(input({ question: 'Vamos a la guardería desde enero' }), { store: s, provider: fakeProvider([[{ tool: 'propose_fact', args: { text: 'Va a la guardería desde enero' } }], [{ text: '¿Lo apunto?' }]]), now: TEST_NOW }))
    expect(ev.find((e) => e.type === 'fact')).toMatchObject({ text: 'Va a la guardería desde enero' })
    expect(await facts(s)).toEqual([])
    expect(await s.count()).toBe(before)
  })

  it('vacío no se guarda, y uno repetido no se duplica', async () => {
    const s = await notebook()
    expect(await acceptFact(s, '   ', TEST_NOW)).toBeNull()
    const a = await acceptFact(s, 'Le gusta la calabaza', TEST_NOW)
    const b = await acceptFact(s, '  le gusta la CALABAZA ', TEST_NOW)
    expect(b?.id).toBe(a?.id)
    expect(await facts(s)).toHaveLength(1)
  })

  it(`más largo de ${FACT_MAX_CHARS} caracteres no se guarda`, async () => {
    const s = await notebook()
    expect(await acceptFact(s, 'a'.repeat(FACT_MAX_CHARS), TEST_NOW)).not.toBeNull()
    expect(await acceptFact(s, 'b'.repeat(FACT_MAX_CHARS + 1), TEST_NOW)).toBeNull()
    expect(await facts(s)).toHaveLength(1)
  })

  it('los hechos guardados salen en la siguiente petición; los borrados, no', async () => {
    const s = await notebook()
    await acceptFact(s, 'Vamos a la guardería desde enero', TEST_NOW)
    const gone = await acceptFact(s, 'Duerme en su cuarto', TEST_NOW)
    await s.remove(gone!.id)
    const provider = fakeProvider([[{ text: 'ok' }]])
    await run(ask(input(), { store: s, provider, now: TEST_NOW }))
    const system = provider.requests[0].system
    expect(system).toContain('Lo que sabe de vosotros:')
    expect(system).toContain('- Vamos a la guardería desde enero')
    expect(system).not.toContain('Duerme en su cuarto')
  })

  it('un hecho con un número de la Ficha sale sin el número (H28), y solo van los últimos', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    for (let i = 1; i <= MAX_FACTS + 2; i++) await acceptFact(nb.store, `Hecho número ${i}`, TEST_NOW)
    await acceptFact(nb.store, `Su NUHSA es ${FICHA.nuhsa}`, TEST_NOW)
    const provider = fakeProvider([[{ text: 'ok' }]])
    await run(ask(input(), { store: nb.store, provider, now: TEST_NOW }))
    const system = provider.requests[0].system
    expect(system).toContain('- Su NUHSA es')
    expect(system).not.toContain(FICHA.nuhsa)
    expect(system).toContain(`- Hecho número ${MAX_FACTS + 2}\n`)
    expect(system).toContain('- Hecho número 4\n')
    expect(system).not.toContain('- Hecho número 3\n')
    expect(system.split('\n').filter((l) => l.startsWith('- '))).toHaveLength(MAX_FACTS)
  })

  it('sin hechos, la petición no los nombra', async () => {
    const s = await notebook()
    const provider = fakeProvider([[{ text: 'ok' }]])
    await run(ask(input(), { store: s, provider, now: TEST_NOW }))
    expect(provider.requests[0].system).not.toContain('Lo que sabe de vosotros')
  })
})
