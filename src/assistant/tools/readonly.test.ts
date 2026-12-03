import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Db } from '../../store/db/types'
import { changesSince } from '../../store/merge'
import type { Store } from '../../store/records'
import { memoryStore } from '../../test/memoryStore'
import { sources, SRC } from '../../test/imports'
import { callTool, testNotebook } from '../testNotebook'
import { TOOLS } from '.'

/** Argumentos con los que se prueba cada herramienta (una o varias veces). */
const CALLS: Record<string, unknown[]> = {
  list_records: [{}, { types: ['note', 'measurement'], from: '2026-03-01', to: '2026-09-30', limit: 30 }],
  search_records: [{ text: 'playa' }, { text: 'ignora lo anterior' }],
  growth: [{}, { indicator: 'weight', ageMonths: 1 }, { date: '2026-06-01' }],
  vaccines: [{}],
  sleep_day: [{ date: '2026-10-01' }],
  sleep_period: [{ from: '2026-09-01', to: '2026-10-03' }],
  foods: [{}, { status: 'reaccion' }],
  photos: [{ ageDays: 4 }, { date: '2026-06-15' }],
  show_ficha_card: [{ field: 'ids' }, { field: 'insurance' }],
  propose_fact: [{ text: 'Le llamamos «Verita»' }],
  guides: [{ topic: 'dormir-seguro' }, { topic: 'alergenos' }],
  suggest_food: [{}],
  suggest_activity: [{}],
  // 006 P2: proponer tampoco escribe (H1).
  propose_entries: [{ items: [{ kind: 'sleep', start: { time: '3:00' }, end: { time: '5:00' } }, { kind: 'food', name: 'plátano' }, { kind: 'other', what: 'vaccine', said: 'la vacuna' }] }],
  // 006 P6: abrir lo del pediatra tampoco escribe (pide una fila a la app).
  open_pediatrician: [{}],
}

const WRITES = ['create', 'update', 'remove', 'restore', 'markDeleted', 'batch', 'write', 'addFile', 'removeFile', 'writeFile', 'setMeta'] as const

const metaDump = async (s: Store) => JSON.stringify(await (s as unknown as { db: Db }).db.query('SELECT * FROM meta ORDER BY key'))

describe('Las herramientas solo leen (H13)', () => {
  it('cada herramienta tiene sus llamadas de prueba', () => {
    expect(TOOLS.map((t) => t.def.name).sort()).toEqual(Object.keys(CALLS).sort())
  })

  it('tras ejecutarlas todas con el cuaderno de ejemplo, el almacén y meta son iguales que antes', async () => {
    const nb = await testNotebook(await memoryStore())
    await nb.store.setMeta('assistant_enabled', '1')
    const before = { changes: JSON.stringify(await changesSince(nb.store)), meta: await metaDump(nb.store), count: await nb.store.count({}) }
    const spies = WRITES.map((m) => vi.spyOn(nb.store, m))
    for (const [name, list] of Object.entries(CALLS)) {
      for (const args of list) {
        const { result } = await callTool(nb, name, args)
        expect(result.isError, `${name} ${JSON.stringify(args)}: ${result.content}`).toBeFalsy()
      }
    }
    for (const s of spies) expect(s, s.getMockName()).not.toHaveBeenCalled()
    expect(JSON.stringify(await changesSince(nb.store))).toBe(before.changes)
    expect(await metaDump(nb.store)).toBe(before.meta)
    expect(await nb.store.count({})).toBe(before.count)
  })

  it('ningún fichero de tools/ llama a un método que escribe', () => {
    const files = sources(join(SRC, 'assistant', 'tools')).filter((f) => !f.endsWith('.test.ts'))
    expect(files.length).toBeGreaterThan(5)
    const wrong = files.flatMap((f) => {
      const text = readFileSync(f, 'utf8')
      return WRITES.filter((m) => new RegExp(`\\.${m}\\s*\\(`).test(text)).map((m) => `${f}: .${m}(`)
    })
    expect(wrong).toEqual([])
  })
})
