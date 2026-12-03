import { describe, expect, it } from 'vitest'
import { memoryStore } from '../../test/memoryStore'
import { callTool, FICHA, testNotebook } from '../testNotebook'

describe('show_ficha_card y propose_fact (no escriben)', () => {
  it('show_ficha_card devuelve «Tarjeta enseñada», nunca el número', async () => {
    const nb = await testNotebook(await memoryStore())
    for (const field of ['ids', 'insurance']) {
      const { data, result } = await callTool(nb, 'show_ficha_card', { field })
      expect(data).toEqual({ result: 'Tarjeta enseñada' })
      for (const v of Object.values(FICHA)) expect(result.content).not.toContain(v)
      expect(result.output?.origin).toEqual({ kind: 'notebook' })
    }
    expect((await callTool(nb, 'show_ficha_card', { field: 'nuhsa' })).result.isError).toBe(true)
  })

  it('propose_fact devuelve «Propuesto, a la espera de la familia» y no guarda nada', async () => {
    const nb = await testNotebook(await memoryStore())
    const before = await nb.store.count({})
    const { data, result } = await callTool(nb, 'propose_fact', { text: 'Le llamamos «Verita»' })
    expect(data).toEqual({ result: 'Propuesto, a la espera de la familia' })
    expect(result.output?.origin).toBeNull()
    expect(await nb.store.count({})).toBe(before)
    expect((await callTool(nb, 'propose_fact', { text: 'x'.repeat(141) })).result.isError).toBe(true)
  })
})
