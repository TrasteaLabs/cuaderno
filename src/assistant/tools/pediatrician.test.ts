import { afterEach, describe, expect, it, vi } from 'vitest'
import { changesSince } from '../../store/merge'
import { memoryStore } from '../../test/memoryStore'
import { ask, type AskEvent } from '../ask'
import { fakeProvider, type FakeScript } from '../providers/fake'
import { activate } from '../settings'
import { callTool, PROPOSAL_NOW, testNotebook } from '../testNotebook'
import { TOOLS } from '.'

/**
 * 006 P6 (H16): «prepárame lo del pediatra». El modelo llama a `open_pediatrician` y la app enseña una fila que lleva a
 * `/pediatra`; el modelo no redacta el resumen (no recibe ninguna cifra) y la herramienta no escribe nada.
 */

const WRITES = ['create', 'update', 'remove', 'restore', 'markDeleted', 'batch', 'write', 'addFile', 'removeFile', 'writeFile', 'setMeta'] as const

/** Guionizado: la herramienta y una frase corta, sin cifras (la de la maqueta). */
const SCRIPT: FakeScript = [[{ tool: 'open_pediatrician', args: {} }], [{ text: 'Os lo tengo preparado: lo calcula la app con lo apuntado desde la última revisión.' }]]

afterEach(() => vi.restoreAllMocks())

describe('open_pediatrician (H16)', () => {
  it('está entre las herramientas, sin argumentos', () => {
    const t = TOOLS.find((x) => x.def.name === 'open_pediatrician')
    expect(t).toBeTruthy()
    expect(t!.def.parameters).toEqual({ type: 'object', properties: {} })
  })

  it('al modelo solo le vuelve «Fila enseñada»: ninguna cifra del cuaderno', async () => {
    const nb = await testNotebook(await memoryStore())
    const { result, data } = await callTool(nb, 'open_pediatrician', {}, PROPOSAL_NOW)
    expect(result.isError).toBeFalsy()
    expect(data).toEqual({ result: 'Fila enseñada' })
    expect(result.content).not.toMatch(/\d/)
  })

  it('«prepárame lo del pediatra» → la tarjeta pediatrician, sin que el modelo redacte nada, y sin escribir', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const before = { changes: JSON.stringify(await changesSince(nb.store)), count: await nb.store.count({}) }
    const spies = WRITES.map((m) => vi.spyOn(nb.store, m))
    const provider = fakeProvider(SCRIPT)
    const events: AskEvent[] = []
    for await (const e of ask({ question: 'Prepárame lo del pediatra', history: [], tier: 'fast', signal: new AbortController().signal }, { store: nb.store, provider, now: PROPOSAL_NOW })) events.push(e)

    const cards = events.filter((e): e is Extract<AskEvent, { type: 'card' }> => e.type === 'card').map((e) => e.card)
    expect(cards).toEqual([{ kind: 'pediatrician' }])
    const done = events.find((e): e is Extract<AskEvent, { type: 'done' }> => e.type === 'done')!
    expect(done.answer.cards).toEqual([{ kind: 'pediatrician' }])
    expect(done.answer.toolsUsed).toEqual(['open_pediatrician'])
    // No es una duda de crianza: no se guarda en Dudas.
    expect(done.answer.saveAsQuestion).toBe(false)
    // Lo que vuelve al modelo no trae cifras del resumen: no puede redactarlo.
    const toolMsgs = provider.requests.at(-1)!.messages.filter((m) => m.role === 'tool')
    expect(JSON.stringify(toolMsgs)).toContain('Fila enseñada')
    expect(JSON.stringify(toolMsgs)).not.toMatch(/kg|cm|percentil/)

    for (const s of spies) expect(s, s.getMockName()).not.toHaveBeenCalled()
    expect(JSON.stringify(await changesSince(nb.store))).toBe(before.changes)
    expect(await nb.store.count({})).toBe(before.count)
  })
})
