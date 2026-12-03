import { beforeEach, describe, expect, it } from 'vitest'
import { saveDraft } from '../app/editor/save'
import { CATALOG, customFoods } from '../domain/food'
import { buildProposal, type Proposal, type ProposalRow, type SpokenItem } from '../domain/spoken'
import type { Entry } from '../domain/types'
import { changesSince } from '../store/merge'
import type { Store } from '../store/records'
import { memoryStore } from '../test/memoryStore'
import { PROPOSAL_NOW, testNotebook, type TestNotebook } from './testNotebook'
import { commitProposal, undoCommitted } from './writes'

/**
 * 006 P3 (H6, H7): lo que la familia marca en la tarjeta se apunta de una vez, en un `batch`, todo o nada, y cada
 * registro es el mismo que daría su formulario. «Deshacer» borra (lógico) justo esos ids y ninguno más.
 */

let nb: TestNotebook

async function propose(store: Store, child: Entry<'child'>, items: SpokenItem[]): Promise<Proposal> {
  const foods = await store.list<'food'>({ types: ['food'] })
  return buildProposal(items, {
    now: PROPOSAL_NOW,
    child,
    foods: [...CATALOG, ...customFoods(foods)],
    sleeps: await store.list<'sleep'>({ types: ['sleep'] }),
    words: await store.list<'word'>({ types: ['word'] }),
    runningSleep: false,
  })
}

/** Lo de la frase del objetivo, más una medida, una palabra, un hito y una nota: todos sin aviso. */
const ITEMS: SpokenItem[] = [
  { kind: 'sleep', start: { time: '3:30', part: 'afternoon' }, end: { time: '5:00', part: 'afternoon' } },
  { kind: 'food', name: 'plátano', at: { time: '12:00' } },
  { kind: 'measurement', weight: { value: 8.3, unit: 'kg' }, at: { time: '11:00' } },
  { kind: 'word', word: 'aba', means: 'agua' },
  { kind: 'milestone', title: 'Se sienta sin apoyo', at: { part: 'morning' } },
  { kind: 'note', text: 'Hoy ha conocido a su prima Lucía', at: { time: '13:00' } },
]

const live = (s: Store) => s.list({ types: ['sleep', 'food_try', 'measurement', 'word', 'milestone', 'note'] })
const all = (s: Store) => s.list({ types: ['sleep', 'food_try', 'measurement', 'word', 'milestone', 'note'], includeDeleted: true })

beforeEach(async () => {
  nb = await testNotebook(await memoryStore())
  await nb.store.setMeta('author', 'Mamá')
})

describe('commitProposal (H6)', () => {
  it('guarda solo lo marcado y sin aviso, y devuelve sus ids', async () => {
    const p = await propose(nb.store, nb.child, ITEMS)
    expect(p.rows.every((r) => r.checked && !r.problem)).toBe(true)
    const before = (await live(nb.store)).length
    const rows = p.rows.map((r, i) => (i === 1 ? { ...r, checked: false } : r))
    const ids = await commitProposal(nb.store, nb.child, rows, PROPOSAL_NOW)
    expect(ids).toHaveLength(rows.length - 1)
    const after = await live(nb.store)
    expect(after.length).toBe(before + ids.length)
    const created = after.filter((e) => ids.includes(e.id))
    expect(created.map((e) => e.type).sort()).toEqual(['measurement', 'milestone', 'note', 'sleep', 'word'])
    expect(created.every((e) => e.childId === nb.child.id && !e.deletedAt)).toBe(true)
  })

  it('una fila con aviso no se guarda aunque llegue marcada', async () => {
    const p = await propose(nb.store, nb.child, [{ kind: 'food', name: 'pitaya' }, { kind: 'word', word: 'aba' }])
    const flagged = p.rows.find((r) => r.problem)!
    expect(flagged).toBeDefined()
    const ids = await commitProposal(nb.store, nb.child, p.rows.map((r) => ({ ...r, checked: true })), PROPOSAL_NOW)
    expect(ids).toHaveLength(1)
    const [e] = (await live(nb.store)).filter((x) => ids.includes(x.id))
    expect(e.type).toBe('word')
  })

  it('sin nada marcado no escribe nada', async () => {
    const p = await propose(nb.store, nb.child, ITEMS)
    const { records } = await changesSince(nb.store)
    const ids = await commitProposal(nb.store, nb.child, p.rows.map((r) => ({ ...r, checked: false })), PROPOSAL_NOW)
    expect(ids).toEqual([])
    expect((await changesSince(nb.store)).records.length).toBe(records.length)
  })

  it('todo en un batch: si una fila no pasa la validate de su tipo, no se escribe ninguna', async () => {
    const p = await propose(nb.store, nb.child, ITEMS)
    // Un sueño que acaba antes de empezar: su `validate` (la del formulario) lo para.
    const rows: ProposalRow[] = p.rows.map((r) =>
      r.type === 'sleep' ? { ...r, draft: { ...r.draft, data: { ...(r.draft.data as object), end: '2026-11-12T10:00:00.000Z', start: '2026-11-12T12:00:00.000Z' } } as never } : r,
    )
    const before = (await all(nb.store)).length
    await expect(commitProposal(nb.store, nb.child, rows, PROPOSAL_NOW)).rejects.toThrow()
    expect((await all(nb.store)).length).toBe(before)
  })

  it('si el almacén falla a mitad, no queda ninguno (una sola transacción)', async () => {
    const p = await propose(nb.store, nb.child, ITEMS)
    const before = (await all(nb.store)).length
    let n = 0
    const broken = new Proxy(nb.store, {
      get(target, prop, recv) {
        if (prop === 'create')
          return (input: never, tx: never) => {
            if (++n === 3) throw new Error('disco lleno')
            return target.create(input, tx)
          }
        const v = Reflect.get(target, prop, recv) as unknown
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v
      },
    })
    await expect(commitProposal(broken, nb.child, p.rows, PROPOSAL_NOW)).rejects.toThrow('disco lleno')
    expect((await all(nb.store)).length).toBe(before)
  })

  it('cada registro es igual al que daría su formulario (prepare, device), con autor en hito y nota', async () => {
    const p = await propose(nb.store, nb.child, ITEMS)
    const ids = await commitProposal(nb.store, nb.child, p.rows, PROPOSAL_NOW)
    const mine = (await live(nb.store)).filter((e) => ids.includes(e.id))

    // El mismo borrador, guardado con el guardado de los formularios en otro cuaderno igual.
    const other = await testNotebook(await memoryStore())
    const formIds: string[] = []
    for (const r of p.rows) {
      const draft = structuredClone(r.draft)
      if (r.type === 'milestone' || r.type === 'note') (draft.data as { author?: string }).author = 'Mamá'
      formIds.push(await saveDraft(other.store, other.child, draft, null, []))
    }
    const theirs = (await live(other.store)).filter((e) => formIds.includes(e.id))
    const shape = (e: Entry) => ({ type: e.type, date: e.date, time: e.time, parentId: e.parentId, data: e.data })
    const byType = (list: Entry[]) => Object.fromEntries(list.map((e) => [e.type, shape(e)]))
    expect(byType(mine)).toEqual(byType(theirs))

    for (const e of mine) expect(e.device).toBe('dev-a')
    const authored = mine.filter((e) => e.type === 'milestone' || e.type === 'note')
    expect(authored).toHaveLength(2)
    for (const e of authored) expect((e.data as { author?: string }).author).toBe('Mamá')
    for (const e of mine.filter((x) => x.type !== 'milestone' && x.type !== 'note')) expect(e.data).not.toHaveProperty('author')
  })

  it('sin firma en este móvil, el hito y la nota van sin autor', async () => {
    await nb.store.setMeta('author', null)
    const p = await propose(nb.store, nb.child, [ITEMS[4], ITEMS[5]])
    const ids = await commitProposal(nb.store, nb.child, p.rows, PROPOSAL_NOW)
    for (const e of (await live(nb.store)).filter((x) => ids.includes(x.id))) expect(e.data).not.toHaveProperty('author')
  })
})

describe('undoCommitted (H7)', () => {
  it('borra (lógico) justo esos ids y ningún otro, ni uno del mismo tipo creado a mano entre medias', async () => {
    const p = await propose(nb.store, nb.child, ITEMS)
    const ids = await commitProposal(nb.store, nb.child, p.rows, PROPOSAL_NOW)
    // A mano, entre «Apuntar» y «Deshacer»: otra palabra y otra nota.
    const byHand = [
      (await nb.store.create({ type: 'word', childId: nb.child.id, date: '2026-11-12', data: { word: 'mamá', means: '' } as never })).id,
      (await nb.store.create({ type: 'note', childId: nb.child.id, date: '2026-11-12', time: '17:00', data: { text: 'A mano', files: [], letter: false, title: '' } })).id,
    ]
    const before = await all(nb.store)
    await undoCommitted(nb.store, ids)
    const after = await all(nb.store)
    expect(after.length).toBe(before.length)
    for (const e of after) {
      if (ids.includes(e.id)) expect(e.deletedAt).not.toBeNull()
      else expect(e.deletedAt).toBe(before.find((b) => b.id === e.id)!.deletedAt)
    }
    for (const id of byHand) expect(after.find((e) => e.id === id)!.deletedAt).toBeNull()
  })

  it('el borrado viaja: sale en changesSince como cualquier borrado', async () => {
    const p = await propose(nb.store, nb.child, ITEMS)
    const ids = await commitProposal(nb.store, nb.child, p.rows, PROPOSAL_NOW)
    const { records: before } = await changesSince(nb.store)
    const mark = before.map((e) => e.hlc).sort().at(-1)!
    await undoCommitted(nb.store, ids)
    const { records } = await changesSince(nb.store, mark)
    expect(records.map((e) => e.id).sort()).toEqual([...ids].sort())
    expect(records.every((e) => e.deletedAt)).toBe(true)
  })

  it('tras corregir uno en su formulario, deshacer borra igual ese id', async () => {
    const p = await propose(nb.store, nb.child, [ITEMS[3], ITEMS[5]])
    const ids = await commitProposal(nb.store, nb.child, p.rows, PROPOSAL_NOW)
    const note = ids[1]
    await nb.store.update(note, { data: { text: 'Corregida a mano', files: [], letter: false, title: '' } })
    await undoCommitted(nb.store, ids)
    const e = (await all(nb.store)).find((x) => x.id === note)!
    expect(e.deletedAt).not.toBeNull()
    expect((e.data as { text: string }).text).toBe('Corregida a mano')
  })

  it('un id ya borrado o que no existe no cambia nada ni falla', async () => {
    const p = await propose(nb.store, nb.child, [ITEMS[3]])
    const ids = await commitProposal(nb.store, nb.child, p.rows, PROPOSAL_NOW)
    await undoCommitted(nb.store, ids)
    const { records } = await changesSince(nb.store)
    await undoCommitted(nb.store, [...ids, 'no-existe'])
    expect((await changesSince(nb.store)).records).toEqual(records)
  })
})
