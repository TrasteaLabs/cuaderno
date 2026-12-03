import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Db } from '../store/db/types'
import { changesSince } from '../store/merge'
import type { Store } from '../store/records'
import { memoryStore } from '../test/memoryStore'
import { ask, type AskEvent } from './ask'
import { fakeProvider, PROPOSE_SCRIPTS } from './providers/fake'
import { activate } from './settings'
import { PROPOSAL_NOW, testNotebook } from './testNotebook'

/**
 * 006 P2 (H1): proponer no escribe. La frase del objetivo recorre `ask` entero con el proveedor de mentira (el modelo
 * llama a `propose_entries` y luego responde); sin confirmar, el almacén y `meta` son iguales que antes, ningún método
 * que escribe se ha llamado, y llega un `proposal` con un sueño y un alimento.
 */

const WRITES = ['create', 'update', 'remove', 'restore', 'markDeleted', 'batch', 'write', 'addFile', 'removeFile', 'writeFile', 'setMeta'] as const
const metaDump = async (s: Store) => JSON.stringify(await (s as unknown as { db: Db }).db.query('SELECT * FROM meta ORDER BY key'))

afterEach(() => vi.restoreAllMocks())

describe('Proponer no escribe (H1)', () => {
  it('tras la conversación entera, sin «Apuntar», el cuaderno no ha cambiado y llega la propuesta', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const before = { changes: JSON.stringify(await changesSince(nb.store)), meta: await metaDump(nb.store), count: await nb.store.count({}) }
    const spies = WRITES.map((m) => vi.spyOn(nb.store, m))

    const { question, script } = PROPOSE_SCRIPTS.objetivo
    const provider = fakeProvider(script)
    const events: AskEvent[] = []
    for await (const e of ask({ question, history: [], tier: 'fast', signal: new AbortController().signal }, { store: nb.store, provider, now: PROPOSAL_NOW })) events.push(e)

    const proposals = events.filter((e): e is Extract<AskEvent, { type: 'proposal' }> => e.type === 'proposal')
    expect(proposals).toHaveLength(1)
    expect(proposals[0].proposal.rows.map((r) => r.type)).toEqual(['sleep', 'food_try'])
    const done = events.find((e): e is Extract<AskEvent, { type: 'done' }> => e.type === 'done')!
    expect(done.answer.proposals).toEqual([proposals[0].proposal])
    expect(done.answer.toolsUsed).toEqual(['propose_entries'])
    // Una respuesta con propuesta no se guarda como duda.
    expect(done.answer.saveAsQuestion).toBe(false)

    for (const s of spies) expect(s, s.getMockName()).not.toHaveBeenCalled()
    expect(JSON.stringify(await changesSince(nb.store))).toBe(before.changes)
    expect(await metaDump(nb.store)).toBe(before.meta)
    expect(await nb.store.count({})).toBe(before.count)
  })

  it('una frase sin nada que apuntar («qué día más largo») se responde sin propuesta', async () => {
    const nb = await testNotebook(await memoryStore())
    await activate(nb.store, 'fake')
    const { question, script } = PROPOSE_SCRIPTS.nada
    const events: AskEvent[] = []
    for await (const e of ask({ question, history: [], tier: 'fast', signal: new AbortController().signal }, { store: nb.store, provider: fakeProvider(script), now: PROPOSAL_NOW })) events.push(e)
    expect(events.some((e) => e.type === 'proposal')).toBe(false)
    const done = events.find((e): e is Extract<AskEvent, { type: 'done' }> => e.type === 'done')!
    expect(done.answer.proposals).toEqual([])
  })
})
