import { beforeAll, describe, expect, it } from 'vitest'
import { to } from '../../domain/paths'
import type { Proposal, RedirectKind } from '../../domain/spoken'
import { memoryStore } from '../../test/memoryStore'
import { callTool, PROPOSAL_NOW, testNotebook, type TestNotebook } from '../testNotebook'
import { MAX_ITEMS, PROPOSE_NOTE, proposeEntriesTool, REDIRECT_NOTE } from './entries'

/**
 * 006 P2 (H2, H8): `propose_entries`. Lo dicho llega en campos sencillos y la app lo resuelve con `buildProposal`; al
 * modelo solo le vuelve un recuento (`proposed`, `flagged`, `redirected`) y la frase fija, y la propuesta va a la app
 * (`output.proposal`). Sobre el cuaderno de prueba de Vera el jueves 12 nov 2026 a las 17:30.
 */

let nb: TestNotebook
beforeAll(async () => {
  nb = await testNotebook(await memoryStore())
})

const propose = async (items: unknown, store = nb) => {
  const { result, data } = await callTool(store, 'propose_entries', { items }, PROPOSAL_NOW)
  return { result, data, proposal: result.output?.proposal as Proposal | undefined }
}

describe('propose_entries (006 P2)', () => {
  it('la frase del objetivo: un sueño y un alimento, resueltos por la app; al modelo, solo el recuento', async () => {
    const { result, data, proposal } = await propose([
      { kind: 'sleep', start: { time: '3:00' }, end: { time: '5:00' } },
      { kind: 'food', name: 'plátano' },
    ])
    expect(result.isError).toBeFalsy()
    expect(proposal!.rows.map((r) => r.type)).toEqual(['sleep', 'food_try'])
    // La siesta de 15:00 a 17:00 pisa la de 14:05 a 15:10 ya apuntada: sale marcada y desmarcada.
    expect(proposal!.rows[0]).toMatchObject({ checked: false, problem: { code: 'overlap' } })
    expect(proposal!.rows[1]).toMatchObject({ title: 'Plátano', checked: true })
    expect(data).toEqual({ proposed: 2, flagged: 1, redirected: [], note: PROPOSE_NOTE })
    expect(PROPOSE_NOTE).toMatch(/no digas que está apuntado/)
    // No es un dato del cuaderno: sin marca de origen propia.
    expect(result.output?.origin).toBeNull()
  })

  const OTHERS: [RedirectKind, string, string][] = [
    ['vaccine', 'le han puesto la vacuna de los seis meses', to.vaccines],
    ['visit', 'hemos ido al pediatra', to.create('health')],
    ['appointment', 'tiene cita el martes', to.create('health')],
    ['medication', 'le han mandado un jarabe', to.medications],
    ['dose', 'le he dado el jarabe a las cuatro', to.medications],
    ['allergy', 'es alérgica al huevo', to.ficha],
    ['paper', 'ha llegado el papel del seguro', to.papers],
    ['procedure', 'hemos pedido la ayuda por nacimiento', to.papers],
  ]
  it.each(OTHERS)('«%s» no se propone: un redirect con su formulario y ninguna fila (H2)', async (what, said, path) => {
    const { data, proposal } = await propose([{ kind: 'other', what, said }])
    expect(proposal!.rows).toEqual([])
    expect(proposal!.redirects).toEqual([expect.objectContaining({ what, path })])
    expect(data).toMatchObject({ proposed: 0, flagged: 0, redirected: [what], note: REDIRECT_NOTE })
  })

  // Los deslices de H22a con Claude (h22-apuntar.md), en la herramienta (006 P3).
  const schema = proposeEntriesTool.def.parameters as { properties: { items: { items: { description: string; properties: Record<string, { properties?: Record<string, { description?: string }> }> } } } }
  const item = schema.properties.items.items

  it('desliz 1: la descripción de part pide no deducirla de la hora, y ponerla en las dos si se dijo una vez', () => {
    const part = item.properties.start.properties!.part.description!
    expect(part).toMatch(/^Solo si la dijeron con palabras/)
    expect(part).toMatch(/Nunca la deduzcas de la hora: «a las tres» va sin part/)
    expect(part).toMatch(/ponla en start y en end/)
  })

  it('desliz 2: la descripción distingue el hito (un logro de su desarrollo) de la nota («apunta que…»)', () => {
    expect(item.description).toMatch(/milestone: un logro de su desarrollo/)
    expect(item.description).toMatch(/note: lo demás que pasó[^.]*«apunta que…»/)
  })

  it('deslices 3, 5, 6 y 7: la frase que vuelve al modelo cambia si no hay nada que apuntar, y no invita a contar la tarjeta', async () => {
    expect(PROPOSE_NOTE).toMatch(/no digas que está apuntado/)
    expect(PROPOSE_NOTE).toMatch(/ni repitas lo que hay en la tarjeta \(horas, cifras, unidades\)/)
    expect(REDIRECT_NOTE).toMatch(/sin hablar de tarjeta, sin decir que lo dejas preparado y sin decir que está apuntado/)
    const mixed = await propose([{ kind: 'word', word: 'aba' }, { kind: 'other', what: 'vaccine', said: 'la vacuna' }])
    expect(mixed.data).toMatchObject({ proposed: 1, redirected: ['vaccine'], note: PROPOSE_NOTE })
  })

  it('«se ha dormido» con un sueño en curso: a Hoy, sin fila ni sueño nuevo (H8)', async () => {
    const own = await testNotebook(await memoryStore())
    await own.store.create({ type: 'sleep', childId: own.child.id, date: '2026-11-12', time: '17:00', data: { start: new Date('2026-11-12T17:00:00').toISOString(), end: null, kind: 'siesta' } })
    const { data, proposal } = await propose([{ kind: 'other', what: 'sleep_start', said: 'se ha dormido' }], own)
    expect(proposal!.rows).toEqual([])
    expect(proposal!.redirects).toEqual([expect.objectContaining({ what: 'sleep_start', path: '/' })])
    expect(proposal!.redirects[0].text).toMatch(/en marcha|en curso/)
    expect(data).toMatchObject({ redirected: ['sleep_start'] })
    // Lo mismo dicho como un sueño sin fin.
    const again = await propose([{ kind: 'sleep', start: { time: '5:00', part: 'afternoon' } }], own)
    expect(again.proposal!.rows).toEqual([])
    expect(again.proposal!.redirects).toHaveLength(1)
  })

  it(`con más de ${MAX_ITEMS} ítems, error al modelo y ninguna propuesta`, async () => {
    const items = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({ kind: 'note', text: `Nota ${i}` }))
    const { result, proposal } = await propose(items)
    expect(result.isError).toBe(true)
    expect(result.content).toMatch(new RegExp(`${MAX_ITEMS}`))
    expect(proposal).toBeUndefined()
  })

  it.each([
    ['sin items', undefined],
    ['un ítem que no es un objeto', ['plátano']],
    ['un tipo que no existe', [{ kind: 'vacuna' }]],
    ['un alimento sin nombre', [{ kind: 'food' }]],
    ['una hora que no es texto', [{ kind: 'note', text: 'Hola', at: { time: 15 } }]],
    ['un día que no existe', [{ kind: 'note', text: 'Hola', at: { day: '2026-02-30' } }]],
    ['una unidad que no es de medida', [{ kind: 'measurement', weight: { value: 6, unit: 'lb' } }]],
  ])('argumentos que no valen (%s): error al modelo, sin ejecutar', async (_, items) => {
    const { result, proposal } = await propose(items)
    expect(result.isError).toBe(true)
    expect(proposal).toBeUndefined()
  })

  it('el día va como lo dijeron: «yesterday», «last_night» o una fecha AAAA-MM-DD', async () => {
    const { proposal } = await propose([
      { kind: 'note', text: 'Se rió con el perro', at: { day: 'yesterday', time: '11:00' } },
      { kind: 'word', word: 'agua', at: { day: '2026-11-10' } },
    ])
    expect(proposal!.rows.map((r) => r.draft.date)).toEqual(['2026-11-11', '2026-11-10'])
  })

  it('la medida con su unidad y lo que no se dice queda fuera del borrador', async () => {
    const { proposal } = await propose([{ kind: 'measurement', weight: { value: 6300, unit: 'g' }, extra: 'nada' }])
    expect(proposal!.rows[0]).toMatchObject({ type: 'measurement', title: 'Peso · 6,30 kg' })
  })

  it('sin la ficha de la niña, «No hay nada apuntado» y ninguna propuesta', async () => {
    const { runWithoutChild } = await import('.')
    const r = runWithoutChild({ id: 'x', name: 'propose_entries', args: { items: [{ kind: 'note', text: 'Hola' }] } })
    expect(r.output?.proposal).toBeUndefined()
  })
})
