// @vitest-environment jsdom
import { act, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { activate } from '../../assistant/settings'
import { fakeProvider, PROPOSE_SCRIPTS, type FakeScript } from '../../assistant/providers/fake'
import { PROPOSE_NOTE, REDIRECT_NOTE } from '../../assistant/tools/entries'
import { AssistantProvider, notifyAssistantChanged } from './AssistantContext'
import { useConversation, type Conversation, type ConversationDeps } from './useConversation'

/**
 * 005 P6 (H5, H10): la conversación con el proveedor de mentira. Los trozos llegan en orden, «Parar» y salir de la
 * pantalla cortan el `fetch`, no se guarda nada al volver a montarla, cambiar de proveedor empieza de nuevo y
 * «Pensar más» vale para una sola petición.
 */
async function mount(script: FakeScript, ask?: ConversationDeps['ask']) {
  const ctx = await testServices({ name: 'Vera', ageDays: 200 })
  await activate(ctx.services.store, 'fake')
  const signals: AbortSignal[] = []
  const provider = fakeProvider(script, {
    fetch: ((url: string, init: RequestInit) => {
      signals.push(init.signal!)
      return provider.transport(url, init)
    }) as unknown as typeof fetch,
  })
  const seen: Conversation[] = []
  const ref: { current: Conversation | null } = { current: null }
  function Probe() {
    const c = useConversation({ load: async () => provider, ask })
    ref.current = c
    seen.push(c)
    return null
  }
  const r = renderScreen(createElement(AssistantProvider, null, createElement(Probe)), ctx)
  // Espera a que se lean los ajustes (el proveedor elegido).
  await waitFor(() => expect(ref.current?.provider).toBe('fake'))
  return { ...r, ctx, provider, signals, seen, c: () => ref.current!, Probe }
}

describe('useConversation (005 P6)', () => {
  it('los trozos llegan en orden y la tortuga pasa por pensando y hablando (H10, H8)', async () => {
    const m = await mount([[{ text: 'Al mes ' }, { delayMs: 5 }, { text: 'pesaba ' }, { delayMs: 5 }, { text: '4,2 kg.' }]])
    act(() => m.c().send('¿Cuánto pesaba al mes?'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    expect(m.c().turns[0].text).toBe('Al mes pesaba 4,2 kg.')
    const texts = [...new Set(m.seen.map((c) => c.turns[0]?.text).filter((t): t is string => t !== undefined))]
    expect(texts).toEqual(['', 'Al mes', 'Al mes pesaba', 'Al mes pesaba 4,2 kg.'])
    const states = m.seen.map((c) => c.turtle).filter((s, i, a) => s !== a[i - 1])
    expect(states).toEqual(['idle', 'thinking', 'speaking', 'idle'])
    expect(m.c().busy).toBe(false)
  })

  it('«Parar» corta el fetch y deja lo recibido, sin guardar (H10)', async () => {
    const m = await mount([[{ text: 'Empiezo' }, { delayMs: 30_000 }, { text: ' y sigo' }]])
    act(() => m.c().send('¿Algo?'))
    await waitFor(() => expect(m.c().turns[0]?.text).toBe('Empiezo'))
    act(() => m.c().stop())
    await waitFor(() => expect(m.c().turns[0].phase).toBe('stopped'))
    expect(m.signals[0].aborted).toBe(true)
    expect(m.c().turns[0].text).toBe('Empiezo')
    expect(m.c().busy).toBe(false)
    expect(await m.ctx.services.store.list({ types: ['question'] })).toEqual([])
  })

  it('salir de la pantalla (desmontarla) corta el fetch (H10)', async () => {
    const m = await mount([[{ text: 'Empiezo' }, { delayMs: 30_000 }, { text: ' y sigo' }]])
    act(() => m.c().send('¿Algo?'))
    await waitFor(() => expect(m.c().turns[0]?.text).toBe('Empiezo'))
    m.unmount()
    expect(m.signals[0].aborted).toBe(true)
  })

  it('no se guarda: al montarla otra vez empieza vacía (H10)', async () => {
    const m = await mount([[{ text: 'Hola.' }]])
    act(() => m.c().send('¿Hola?'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    m.unmount()
    const again = renderScreen(createElement(AssistantProvider, null, createElement(m.Probe)), m.ctx)
    await waitFor(() => expect(m.c().provider).toBe('fake'))
    expect(m.c().turns).toEqual([])
    again.unmount()
  })

  it('cambiar de proveedor la vacía (caso límite de la spec)', async () => {
    const m = await mount([[{ text: 'Hola.' }]])
    act(() => m.c().send('¿Hola?'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    await act(async () => {
      await activate(m.ctx.services.store, 'anthropic')
      notifyAssistantChanged()
    })
    await waitFor(() => expect(m.c().provider).toBe('anthropic'))
    expect(m.c().turns).toEqual([])
  })

  it('«Pensar más» vale para una sola petición (H5)', async () => {
    const m = await mount([[{ text: 'Uno.' }]])
    act(() => m.c().setDeep(true))
    expect(m.c().deep).toBe(true)
    act(() => m.c().send('Primera'))
    expect(m.c().deep).toBe(false)
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    act(() => m.c().send('Segunda'))
    await waitFor(() => expect(m.c().turns[1]?.phase).toBe('done'))
    expect(m.provider.requests.map((r) => r.model)).toEqual(['fake-deep', 'fake-fast'])
  })

  it('una excepción al parar (fuera de ask) deja la respuesta parada, no un error', async () => {
    const m = await mount([[{ text: 'ok' }]], async function* (input) {
      yield { type: 'text', delta: 'Empiezo' }
      await new Promise((_, reject) => input.signal.addEventListener('abort', () => reject(new DOMException('Parada', 'AbortError'))))
    })
    act(() => m.c().send('¿Algo?'))
    await waitFor(() => expect(m.c().turns[0]?.text).toBe('Empiezo'))
    act(() => m.c().stop())
    await waitFor(() => expect(m.c().turns[0].phase).toBe('stopped'))
    expect(m.c().turns[0].error).toBeNull()
  })

  it('no hay dos preguntas a la vez: mientras responde, enviar no hace nada', async () => {
    const m = await mount([[{ text: 'Empiezo' }, { delayMs: 30_000 }]])
    act(() => m.c().send('Primera'))
    act(() => m.c().send('Segunda'))
    await waitFor(() => expect(m.c().turns[0]?.text).toBe('Empiezo'))
    expect(m.c().turns.map((t) => t.question)).toEqual(['Primera'])
    act(() => m.c().stop())
    vi.useRealTimers()
  })

  it('guarda la propuesta de cada respuesta, sin escribir nada ni guardarla como duda (006 P2)', async () => {
    const m = await mount(PROPOSE_SCRIPTS.objetivo.script)
    const before = await m.ctx.services.store.count({})
    act(() => m.c().send(PROPOSE_SCRIPTS.objetivo.question))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const t = m.c().turns[0]
    expect(t.proposals).toHaveLength(1)
    expect(t.proposals[0].rows.map((r) => r.type)).toEqual(['sleep', 'food_try'])
    expect(t.saved).toBe(false)
    expect(await m.ctx.services.store.count({})).toBe(before)
  })
  it('cada propuesta trae su tarjeta: marcar, desmarcar y descartar no escriben nada (006 P3, H5)', async () => {
    const m = await mount(PROPOSE_SCRIPTS.objetivo.script)
    const before = await m.ctx.services.store.count({})
    act(() => m.c().send(PROPOSE_SCRIPTS.objetivo.question))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const t = m.c().turns[0]
    const pid = t.proposals[0].id
    const card = t.entries[pid]
    expect(card.status).toBe('open')
    expect(card.rows.map((r) => r.checked)).toEqual(t.proposals[0].rows.map((r) => r.checked))
    const key = card.rows.find((r) => r.checked)!.key
    act(() => m.c().toggleRow(t.id, pid, key))
    expect(m.c().turns[0].entries[pid].rows.find((r) => r.key === key)!.checked).toBe(false)
    act(() => m.c().toggleRow(t.id, pid, key))
    expect(m.c().turns[0].entries[pid].rows.find((r) => r.key === key)!.checked).toBe(true)
    act(() => m.c().discardProposal(t.id, pid))
    expect(m.c().turns[0].entries[pid].status).toBe('discarded')
    expect(await m.ctx.services.store.count({})).toBe(before)
  })

  it('una fila con aviso no se puede marcar (H4)', async () => {
    const m = await mount([[{ tool: 'propose_entries', args: { items: [{ kind: 'food', name: 'pitaya' }] } }], [{ text: 'Revisadlo:' }]])
    act(() => m.c().send('Ha probado la pitaya'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const t = m.c().turns[0]
    const pid = t.proposals[0].id
    const [row] = t.entries[pid].rows
    expect(row.problem).toBeTruthy()
    act(() => m.c().toggleRow(t.id, pid, row.key))
    expect(m.c().turns[0].entries[pid].rows[0].checked).toBe(false)
  })

  it('«Apuntar» escribe lo marcado de una vez; «Deshacer» lo quita y devuelve la tarjeta como estaba (H6, H7)', async () => {
    const m = await mount([[{ tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba', means: 'agua' }, { kind: 'note', text: 'Ha conocido a su prima' }] } }], [{ text: 'Revisadlo:' }]])
    const store = m.ctx.services.store
    act(() => m.c().send('Ha dicho aba y ha conocido a su prima'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const t = m.c().turns[0]
    const pid = t.proposals[0].id
    const before = await store.count({})
    let res: Awaited<ReturnType<Conversation['commitProposal']>> = null
    await act(async () => {
      res = await m.c().commitProposal(t.id, pid)
    })
    expect(res!.ids).toHaveLength(2)
    expect(await store.count({})).toBe(before + 2)
    const card = m.c().turns[0].entries[pid]
    expect(card.status).toBe('committed')
    expect(card.ids).toEqual(res!.ids)
    expect(card.at).toMatch(/^\d{2}:\d{2}$/)
    await act(async () => {
      await m.c().undoProposal(t.id, pid)
    })
    expect(await store.count({})).toBe(before)
    const back = m.c().turns[0].entries[pid]
    expect(back.status).toBe('open')
    expect(back.ids).toEqual([])
    expect(back.rows.map((r) => r.checked)).toEqual([true, true])
  })

  it('pendiente de P2: si el modelo propone dos veces en la misma respuesta, queda una sola tarjeta, la última', async () => {
    const m = await mount([
      [{ tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba', means: 'agua' }] } }],
      [{ tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba', means: 'agua' }, { kind: 'note', text: 'Ha conocido a su prima' }] } }],
      [{ text: 'Revisadlo.' }],
    ])
    act(() => m.c().send('Ha dicho aba y ha conocido a su prima'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const t = m.c().turns[0]
    expect(t.proposals).toHaveLength(1)
    expect(t.proposals[0].rows).toHaveLength(2)
    expect(Object.keys(t.entries)).toEqual([t.proposals[0].id])
  })

  it('pendiente de P2: si la respuesta acaba en error tras proponer, la tarjeta se conserva (nada se ha guardado) y se puede apuntar', async () => {
    const m = await mount([[{ tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba', means: 'agua' }] } }], [{ error: 'unavailable' }]])
    const store = m.ctx.services.store
    act(() => m.c().send('Ha dicho aba'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('error'))
    const t = m.c().turns[0]
    const pid = t.proposals[0].id
    expect(t.entries[pid].status).toBe('open')
    const before = await store.count({})
    await act(async () => {
      await m.c().commitProposal(t.id, pid)
    })
    expect(await store.count({})).toBe(before + 1)
  })

  it('un doble toque en «Apuntar» apunta una sola vez, y «Deshacer» dice cuántos quitó (0 si ya no queda tarjeta)', async () => {
    const m = await mount([[{ tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba', means: 'agua' }] } }], [{ text: 'Revisadlo:' }]])
    const store = m.ctx.services.store
    act(() => m.c().send('Ha dicho aba'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const t = m.c().turns[0]
    const pid = t.proposals[0].id
    const before = await store.count({})
    let both: Awaited<ReturnType<Conversation['commitProposal']>>[] = []
    await act(async () => {
      both = await Promise.all([m.c().commitProposal(t.id, pid), m.c().commitProposal(t.id, pid)])
    })
    expect(both.filter(Boolean)).toHaveLength(1)
    expect(await store.count({})).toBe(before + 1)
    let undone = -1
    await act(async () => {
      undone = await m.c().undoProposal(t.id, pid)
    })
    expect(undone).toBe(1)
    // Con la tarjeta ya devuelta (o la conversación vaciada), no hay nada que quitar: 0, y el aviso no dice «Quitado».
    await act(async () => {
      undone = await m.c().undoProposal(t.id, pid)
    })
    expect(undone).toBe(0)
    expect(await store.count({})).toBe(before)
  })

  it('si el otro móvil ya apuntó un sueño que se solapa, no se escribe nada y la fila lo dice (caso límite)', async () => {
    const m = await mount([[{ tool: 'propose_entries', args: { items: [{ kind: 'sleep', start: { day: 'yesterday', time: '10:00', part: 'morning' }, end: { day: 'yesterday', time: '11:00', part: 'morning' } }, { kind: 'word', word: 'aba' }] } }], [{ text: 'Revisadlo:' }]])
    const store = m.ctx.services.store
    act(() => m.c().send('Ayer por la mañana durmió de diez a once y ha dicho aba'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const t = m.c().turns[0]
    const pid = t.proposals[0].id
    const sleep = t.entries[pid].rows.find((r) => r.type === 'sleep')!
    expect(sleep.checked).toBe(true)
    // Llega por la sincronización, con la tarjeta abierta: el mismo sueño apuntado en el otro móvil.
    const [child] = await store.list<'child'>({ types: ['child'] })
    const data = sleep.draft.data as { start: string; end: string }
    await store.create({ type: 'sleep', childId: child.id, date: sleep.draft.date, time: sleep.draft.time, data: { ...data, kind: 'siesta', wakings: null, text: '' } })
    const before = await store.count({})
    let res: Awaited<ReturnType<Conversation['commitProposal']>> = null
    await act(async () => {
      res = await m.c().commitProposal(t.id, pid)
    })
    expect(res).toBeNull()
    expect(await store.count({})).toBe(before)
    const card = m.c().turns[0].entries[pid]
    expect(card.status).toBe('open')
    const row = card.rows.find((r) => r.type === 'sleep')!
    expect(row.checked).toBe(false)
    expect(row.problem?.code).toBe('overlap')
  })

  // Los deslices de H22a guionizados (h22-apuntar.md; PROPOSE_SCRIPTS de fake.ts), con lo que hace la app (006 P3).
  const lastToolResult = (m: Awaited<ReturnType<typeof mount>>) => {
    const msgs = m.provider.requests.at(-1)!.messages
    const tool = msgs.findLast((x) => x.role === 'tool') as { results: { content: string }[] }
    return JSON.parse(tool.results[0].content) as { note: string }
  }

  it('desliz 2: «apunta que ha conocido a su prima» sale en la tarjeta como nota (Momento), no como hito', async () => {
    const m = await mount(PROPOSE_SCRIPTS.bienNota.script)
    act(() => m.c().send(PROPOSE_SCRIPTS.bienNota.question))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const [row] = m.c().turns[0].proposals[0].rows
    expect(row.type).toBe('note')
    expect(row.title).toMatch(/^Momento · Hoy ha conocido a su prima Lucía/)
  })

  it('desliz 3: con solo lo que no se apunta, al modelo le vuelve que no hay tarjeta, y la tarjeta es «No lo apunto» sin filas', async () => {
    for (const k of ['deslizAnotado', 'bienSoloRedirect'] as const) {
      const m = await mount(PROPOSE_SCRIPTS[k].script)
      const before = await m.ctx.services.store.count({})
      act(() => m.c().send(PROPOSE_SCRIPTS[k].question))
      await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
      const t = m.c().turns[0]
      expect(t.proposals[0].rows).toEqual([])
      expect(t.proposals[0].redirects.map((r) => r.what)).toEqual(['dose'])
      expect(lastToolResult(m).note).toBe(REDIRECT_NOTE)
      // Diga lo que diga el texto, nada se ha apuntado ni se guarda como duda.
      expect(await m.ctx.services.store.count({})).toBe(before)
      expect(t.saved).toBe(false)
      m.unmount()
    }
  })

  it('deslices 4 a 7: lo de antes y lo de después van en párrafos, al modelo le vuelve que no cuente la tarjeta, y lo bien hecho es una frase', async () => {
    const m = await mount(PROPOSE_SCRIPTS.deslizRepite.script)
    act(() => m.c().send(PROPOSE_SCRIPTS.deslizRepite.question))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    expect(m.c().turns[0].text.split('\n\n')).toHaveLength(2)
    expect(lastToolResult(m).note).toBe(PROPOSE_NOTE)
    m.unmount()
    const ok = await mount(PROPOSE_SCRIPTS.bienUnaFrase.script)
    act(() => ok.c().send(PROPOSE_SCRIPTS.bienUnaFrase.question))
    await waitFor(() => expect(ok.c().turns[0]?.phase).toBe('done'))
    expect(ok.c().turns[0].text).toBe('Revisadlo antes de apuntarlo.')
    expect(ok.c().turns[0].proposals[0].rows.map((r) => r.title)).toEqual(['Palabra · «agua»'])
  })

  it('desliz 1: con la parte del día inventada, la fila sale a esa hora y la tarjeta la enseña para revisarla', async () => {
    const m = await mount(PROPOSE_SCRIPTS.deslizParte.script)
    act(() => m.c().send(PROPOSE_SCRIPTS.deslizParte.question))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    const sleep = m.c().turns[0].proposals[0].rows.find((r) => r.type === 'sleep')!
    expect(sleep.line).toMatch(/de 03:00 a 05:00/)
  })

  it('el texto de antes y el de después de la herramienta no salen pegados (H22a, para la coordinación 1)', async () => {
    const m = await mount([[{ text: 'Lo miro.' }, { tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba' }] } }], [{ text: 'Revisadlo en la tarjeta.' }]])
    act(() => m.c().send('Ha dicho aba'))
    await waitFor(() => expect(m.c().turns[0]?.phase).toBe('done'))
    expect(m.c().turns[0].text).toBe('Lo miro.\n\nRevisadlo en la tarjeta.')
  })
})
