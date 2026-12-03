// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { fakeProvider, type FakeScript } from '../../assistant/providers/fake'
import { activate } from '../../assistant/settings'
import { addDays, today } from '../../domain/dates'
import { changesSince } from '../../store/merge'
import { renderScreen, testServices } from '../../test/render'
import { EditorScreen } from '../editor/EditorScreen'
import { AssistantProvider } from './AssistantContext'
import { EntryProposalCard } from './EntryProposalCard'
import { useConversation, type Conversation } from './useConversation'

/**
 * 006 P4 (H5, H4): «Corregir» abre el formulario de siempre relleno, que guarda con su guardado de siempre (su `check`
 * incluido); la fila queda «Guardado desde su formulario» y sale de «Apuntar». Cerrar sin guardar no escribe nada. El
 * alimento que no está se elige o se crea en su formulario, nunca solo.
 */

const SCRIPT: FakeScript = [
  [
    {
      tool: 'propose_entries',
      args: {
        items: [
          { kind: 'sleep', start: { day: 'yesterday', time: '3:00', part: 'afternoon' }, end: { day: 'yesterday', time: '5:00', part: 'afternoon' } },
          { kind: 'word', word: 'aba', means: 'agua' },
          { kind: 'food', name: 'pitaya' },
        ],
      },
    },
  ],
  [{ text: 'Revisadlo antes:' }],
]

afterEach(() => cleanup())

async function mount(before?: (ctx: Awaited<ReturnType<typeof testServices>>) => Promise<void>, script: FakeScript = SCRIPT) {
  const ctx = await testServices({ name: 'Vera', ageDays: 200 })
  await before?.(ctx)
  await activate(ctx.services.store, 'fake')
  const provider = fakeProvider(script)
  const ref: { current: Conversation | null } = { current: null }
  function Thread() {
    const c = useConversation({ load: async () => provider })
    ref.current = c
    return createElement(
      'div',
      null,
      c.turns.flatMap((t) =>
        t.proposals.map((p) =>
          createElement(EntryProposalCard, {
            key: p.id,
            proposal: p,
            card: t.entries[p.id],
            onToggle: (key: string) => c.toggleRow(t.id, p.id, key),
            onDiscard: () => c.discardProposal(t.id, p.id),
            onCommit: () => c.commitProposal(t.id, p.id),
            onUndo: () => c.undoProposal(t.id, p.id),
            onCorrect: (key: string) => c.correctRow(t.id, p.id, key),
          }),
        ),
      ),
    )
  }
  const r = renderScreen(createElement(AssistantProvider, null, createElement(Thread)), ctx)
  await waitFor(() => expect(ref.current?.provider).toBe('fake'), { timeout: 5000 })
  act(() => ref.current!.send('Ayer durmió de tres a cinco, ha dicho aba y ha probado la pitaya'))
  await waitFor(() => expect(ref.current!.turns[0]?.phase).toBe('done'), { timeout: 5000 })
  const store = ctx.services.store
  const card = () => document.querySelector<HTMLElement>('section.chat-entries[data-proposal]')!
  return { ...r, ctx, store, card, c: () => ref.current!, changes: async () => (await changesSince(store)).records }
}

/** Lo que abre «Corregir»: el tipo y la clave de `?propuesta=`. */
function opened(hash: string) {
  const m = hash.match(/^#\/nuevo\/(\w+)\?propuesta=([^&]+)$/)
  expect(m, hash).not.toBeNull()
  return { type: m![1], key: decodeURIComponent(m![2]) }
}

/** El formulario de siempre, montado con el borrador de la fila (`/nuevo/<tipo>?propuesta=<clave>`). */
function openEditor(m: Awaited<ReturnType<typeof mount>>, to: { type: string; key: string }) {
  const host = document.createElement('div')
  host.dataset.editor = ''
  document.body.appendChild(host)
  const r = renderScreen(createElement(EditorScreen), m.ctx, { params: { type: to.type, propuesta: to.key }, strict: true })
  return r
}

describe('«Corregir» (006 P4, H5)', { timeout: 30000 }, () => {
  it('abre /nuevo/<tipo>?propuesta=… y el formulario sale relleno con los datos de la fila', async () => {
    const m = await mount()
    const row = m.c().turns[0].entries[m.c().turns[0].proposals[0].id].rows.find((r) => r.type === 'word')!
    fireEvent.click(within(m.card()).getByRole('button', { name: 'Corregir Palabra: Palabra · «agua»' }))
    const to = opened(m.nav())
    expect(to.type).toBe('word')
    const before = (await m.changes()).length
    const ed = openEditor(m, to)
    // El campo de la palabra lleva lo dicho: es el borrador de la fila, no uno vacío.
    await waitFor(() => expect(within(ed.container).getByDisplayValue('aba')).toBeInTheDocument(), { timeout: 5000 })
    expect(within(ed.container).getByDisplayValue('agua')).toBeInTheDocument()
    expect((await m.changes()).length).toBe(before)
    expect(row.draft.type).toBe('word')
  })

  it('cerrar sin guardar no escribe nada y la fila sigue como estaba', async () => {
    const m = await mount()
    const before = await m.changes()
    const box = screen.getByRole('checkbox', { name: 'Apuntar Palabra: Palabra · «agua»' })
    expect(box).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(m.card()).getByRole('button', { name: 'Corregir Palabra: Palabra · «agua»' }))
    const ed = openEditor(m, opened(m.nav()))
    await waitFor(() => expect(within(ed.container).getByDisplayValue('aba')).toBeInTheDocument(), { timeout: 5000 })
    ed.unmount()
    expect(await m.changes()).toEqual(before)
    expect(box).toHaveAttribute('aria-checked', 'true')
    expect(within(m.card()).queryByText('Guardado desde su formulario')).toBeNull()
    expect(within(m.card()).getByRole('button', { name: 'Apuntar 2' })).toBeInTheDocument()
  })

  it('guardar allí crea un registro con su guardado de siempre; la fila queda «Guardado desde su formulario», sin casilla y fuera de «Apuntar»', async () => {
    const m = await mount()
    expect(within(m.card()).getByRole('button', { name: 'Apuntar 2' })).toBeInTheDocument()
    fireEvent.click(within(m.card()).getByRole('button', { name: 'Corregir Palabra: Palabra · «agua»' }))
    const ed = openEditor(m, opened(m.nav()))
    const field = await within(ed.container).findByDisplayValue('agua')
    fireEvent.change(field, { target: { value: 'agua del vaso' } })
    fireEvent.click(ed.container.querySelector<HTMLButtonElement>('.topbar__save')!)
    await waitFor(() => expect(within(m.card()).getByText('Guardado desde su formulario')).toBeInTheDocument(), { timeout: 5000 })
    const words = (await m.changes()).filter((r) => r.type === 'word' && !r.deletedAt)
    expect(words).toHaveLength(1)
    expect(words[0].data).toMatchObject({ word: 'aba', means: 'agua del vaso' })
    const li = m.card().querySelector('li.chat-prow[data-saved]')!
    expect(within(li as HTMLElement).queryByRole('checkbox')).toBeNull()
    expect(within(li as HTMLElement).queryByRole('button', { name: /^Corregir/ })).toBeNull()
    // Queda solo el sueño para «Apuntar»; la palabra no se apunta dos veces.
    fireEvent.click(within(m.card()).getByRole('button', { name: 'Apuntar 1' }))
    await waitFor(() => expect(m.card()).toHaveTextContent(/Apuntado en el cuaderno/), { timeout: 20000 })
    const after = (await m.changes()).filter((r) => !r.deletedAt)
    expect(after.filter((r) => r.type === 'word')).toHaveLength(1)
    expect(after.filter((r) => r.type === 'sleep')).toHaveLength(1)
    // En «Apuntado», las dos filas abren su hoja: la apuntada y la guardada desde su formulario.
    expect(within(m.card()).getByRole('button', { name: /Palabra · «agua»/ })).toBeInTheDocument()
  })

  it('si todo se guarda desde su formulario, la tarjeta pasa a «Apuntado en el cuaderno» con la fila que abre su hoja', async () => {
    const m = await mount(undefined, [[{ tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'aba', means: 'agua' }] } }], [{ text: 'Revisadlo antes:' }]])
    fireEvent.click(within(m.card()).getByRole('button', { name: 'Corregir Palabra: Palabra · «agua»' }))
    const ed = openEditor(m, opened(m.nav()))
    await within(ed.container).findByDisplayValue('aba')
    fireEvent.click(ed.container.querySelector<HTMLButtonElement>('.topbar__save')!)
    await waitFor(() => expect(within(m.card()).getByRole('heading', { name: 'Apuntado en el cuaderno' })).toBeInTheDocument(), { timeout: 5000 })
    expect(within(m.card()).queryByRole('button', { name: /^Apuntar/ })).toBeNull()
    const id = (await m.changes()).find((r) => r.type === 'word')!.id
    fireEvent.click(within(m.card()).getByRole('button', { name: /Palabra · «agua»/ }))
    expect(m.nav()).toBe(`#/registro/${id}`)
  })

  it('el solape del sueño lo frena el formulario con su comprobación: no se escribe nada', async () => {
    const yesterday = addDays(today(), -1)
    const m = await mount(async ({ services, child }) => {
      await services.store.create({ type: 'sleep', childId: child.id, date: yesterday, time: '15:30', data: { kind: 'siesta', start: new Date(`${yesterday}T15:30:00`).toISOString(), end: new Date(`${yesterday}T16:30:00`).toISOString() } })
    })
    const sleepRow = m.card().querySelector('li.chat-prow[data-key^="sleep"]') as HTMLElement
    expect(sleepRow).toHaveTextContent(/Se solapa/)
    const before = await m.changes()
    fireEvent.click(within(sleepRow).getByRole('button', { name: /^Corregir Sueño/ }))
    const ed = openEditor(m, opened(m.nav()))
    await waitFor(() => expect(ed.container.querySelector('.topbar__save')).not.toBeNull(), { timeout: 5000 })
    fireEvent.click(ed.container.querySelector<HTMLButtonElement>('.topbar__save')!)
    await waitFor(() => expect(within(ed.container).getByRole('alert')).toBeInTheDocument(), { timeout: 5000 })
    expect(await m.changes()).toEqual(before)
    expect(within(m.card()).queryByText('Guardado desde su formulario')).toBeNull()
  })
})

describe('El alimento que no está (006 P4, H4)', () => {
  it('«Elegirlo o crearlo» abre su formulario con el buscador del catálogo; nada se crea solo', async () => {
    const m = await mount()
    const foodRow = m.card().querySelector('li.chat-prow[data-key^="food"]') as HTMLElement
    expect(foodRow).toHaveTextContent('«Pitaya» no está en el catálogo ni entre los vuestros.')
    expect(within(foodRow).queryByRole('checkbox')).toBeNull()
    const before = await m.changes()
    fireEvent.click(within(foodRow).getByRole('button', { name: 'Elegirlo o crearlo' }))
    const to = opened(m.nav())
    expect(to.type).toBe('food_try')
    const ed = openEditor(m, to)
    const search = await screen.findByPlaceholderText(/Buscar/)
    // Abrir el formulario y el buscador no crea el alimento ni el registro.
    expect(await m.changes()).toEqual(before)
    fireEvent.change(search, { target: { value: 'pitaya' } })
    fireEvent.click(await screen.findByRole('button', { name: /Añadir «pitaya»/ }))
    // Lo crea la familia, con su toque, como en el formulario de siempre; y luego lo guarda.
    await waitFor(async () => expect((await m.changes()).filter((r) => r.type === 'food')).toHaveLength(1), { timeout: 5000 })
    expect((await m.changes()).filter((r) => r.type === 'food_try')).toHaveLength(0)
    fireEvent.click(ed.container.querySelector<HTMLButtonElement>('.topbar__save')!)
    await waitFor(() => expect(within(foodRow).getByText('Guardado desde su formulario')).toBeInTheDocument(), { timeout: 5000 })
    const tries = (await m.changes()).filter((r) => r.type === 'food_try')
    expect(tries).toHaveLength(1)
    expect(tries[0].data).toMatchObject({ foodName: 'Pitaya' })
  })
})
