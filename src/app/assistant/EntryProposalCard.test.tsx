// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeProvider, type FakeScript } from '../../assistant/providers/fake'
import { activate } from '../../assistant/settings'
import { statusOf } from '../../assistant/tools'
import { changesSince } from '../../store/merge'
import { renderScreen, testServices } from '../../test/render'
import { Answer, PROPOSING_STATUS } from './Answer'
import { AssistantProvider } from './AssistantContext'
import { committedText, undoneText } from './EntryProposalCard'
import { useConversation, type Conversation, type Turn } from './useConversation'

/**
 * 006 P3 (H5, H7): la tarjeta de apuntar, A · Lista, montada con la conversación de verdad y el proveedor de mentira.
 * Cada fila como el Diario; la casilla marca y desmarca y el resto de la fila no hace nada; nada se escribe hasta
 * «Apuntar»; «Deshacer» la devuelve como estaba. Y sus cinco estados.
 */

/** Tres cosas que se apuntan sin aviso: una palabra, una medida y una nota. */
const THREE: FakeScript = [
  [
    {
      tool: 'propose_entries',
      args: {
        items: [
          { kind: 'word', word: 'aba', means: 'agua' },
          { kind: 'measurement', weight: { value: 8.3, unit: 'kg' }, at: { part: 'morning' } },
          { kind: 'note', text: 'Ha conocido a su prima Lucía', at: { part: 'morning' } },
        ],
      },
    },
  ],
  [{ text: 'Revisadlo antes:' }],
]

async function mount(script: FakeScript) {
  const ctx = await testServices({ name: 'Vera', ageDays: 200 })
  await activate(ctx.services.store, 'fake')
  const provider = fakeProvider(script)
  const ref: { current: Conversation | null } = { current: null }
  function Thread() {
    const c = useConversation({ load: async () => provider })
    ref.current = c
    return createElement(
      'div',
      null,
      c.turns.map((t) =>
        createElement(Answer, {
          key: t.id,
          turn: t,
          provider: 'Claude',
          childName: 'Vera',
          onRetry: c.retry,
          onSettings: () => undefined,
          onAcceptFact: () => undefined,
          onDeclineFact: () => undefined,
          proposalActions: {
            toggle: (pid, key) => c.toggleRow(t.id, pid, key),
            discard: (pid) => c.discardProposal(t.id, pid),
            commit: (pid) => c.commitProposal(t.id, pid),
            undo: (pid) => c.undoProposal(t.id, pid),
            correct: (pid, key) => c.correctRow(t.id, pid, key),
          },
        }),
      ),
    )
  }
  const r = renderScreen(createElement(AssistantProvider, null, createElement(Thread)), ctx)
  await waitFor(() => expect(ref.current?.provider).toBe('fake'))
  const store = ctx.services.store
  return { ...r, store, c: () => ref.current!, records: async () => (await changesSince(store)).records.length }
}

async function ask(m: Awaited<ReturnType<typeof mount>>, question: string) {
  act(() => m.c().send(question))
  await waitFor(() => expect(m.c().turns[0]?.phase).toMatch(/done|error|stopped/))
}

const card = () => document.querySelector<HTMLElement>('section.chat-entries[data-proposal]')!

describe('EntryProposalCard (006 P3, H5)', { timeout: 20_000 }, () => {
  // «Esta mañana» es las 10:00 de hoy solo si ya es de día: con el reloj de madrugada caería en ayer.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 13, 15, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })
  it('pinta cada fila como el Diario: icono de su tipo, titular, día y hora completos y valores', async () => {
    const m = await mount(THREE)
    await ask(m, 'Ha dicho aba, pesa ocho trescientos y esta mañana ha conocido a su prima')
    const c = card()
    expect(within(c).getByRole('heading', { name: 'Para apuntar en el cuaderno' })).toBeInTheDocument()
    expect(c).toHaveTextContent('Nada se guarda hasta que toquéis «Apuntar».')
    const rows = c.querySelectorAll('li.chat-prow')
    expect(rows).toHaveLength(3)
    expect([...rows].map((r) => r.querySelector('.chat-prow__icon')?.className.match(/cat-(?!icon)\w+/)?.[0])).toEqual(['cat-memory', 'cat-growth', 'cat-memory'])
    expect([...rows].map((r) => r.querySelector('.chat-prow__icon [data-icon]')?.getAttribute('data-icon'))).toEqual(['chat', 'straighten', 'edit_note'])
    expect(rows[1]).toHaveTextContent('Peso · 8,30 kg')
    expect(rows[1].querySelector('.chat-prow__sub')!.textContent).toMatch(/^Hoy, \S+ \d{1,2} \S+ · 10:00/)
    expect(rows[0]).toHaveTextContent('Palabra · «agua»')
    // Lo que puso la app sin que se dijera, debajo.
    expect(rows[1]).toHaveTextContent(/No habéis dicho la hora/)
    expect(within(c).getByRole('button', { name: 'Apuntar 3' })).toBeEnabled()
  })

  it('cada fila lleva «Corregir» con su nombre, que abre su formulario de siempre (006 P4)', async () => {
    const m = await mount(THREE)
    await ask(m, 'Ha dicho aba…')
    expect(within(card()).getAllByRole('button', { name: /^Corregir / })).toHaveLength(3)
    fireEvent.click(within(card()).getByRole('button', { name: 'Corregir Medida: Peso · 8,30 kg' }))
    expect(m.nav()).toMatch(/^#\/nuevo\/measurement\?propuesta=\w+$/)
  })

  it('la casilla marca y desmarca; tocar el resto de la fila no hace nada', async () => {
    const m = await mount(THREE)
    await ask(m, 'Ha dicho aba…')
    const box = screen.getByRole('checkbox', { name: 'Apuntar Medida: Peso · 8,30 kg' })
    expect(box).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(box)
    expect(box).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('button', { name: 'Apuntar 2' })).toBeInTheDocument()
    fireEvent.click(screen.getByText('Peso · 8,30 kg'))
    fireEvent.click(box.closest('li')!)
    expect(box).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(box)
    expect(box).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('button', { name: 'Apuntar 3' })).toBeInTheDocument()
  })

  it('sin ninguna marcada, «Apuntar» desactivado y «Marcad lo que queráis apuntar.»', async () => {
    const m = await mount(THREE)
    await ask(m, 'Ha dicho aba…')
    for (const b of screen.getAllByRole('checkbox')) fireEvent.click(b)
    const commit = screen.getByRole('button', { name: 'Apuntar' })
    expect(commit).toBeDisabled()
    expect(card()).toHaveTextContent('Marcad lo que queráis apuntar.')
  })

  it('«Descartar» y salir con atrás no guardan nada', async () => {
    const m = await mount(THREE)
    const before = await m.records()
    await ask(m, 'Ha dicho aba…')
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(await screen.findByText('Descartado: no se ha apuntado nada.')).toBeInTheDocument()
    expect(card()).toBeNull()
    m.unmount()
    expect(await m.records()).toBe(before)

    const m2 = await mount(THREE)
    const before2 = await m2.records()
    await ask(m2, 'Ha dicho aba…')
    m2.unmount()
    expect(await m2.records()).toBe(before2)
  })

  it('«Apuntar 3» escribe, avisa con «Deshacer» y la tarjeta pasa a «Apuntado» con filas que abren su hoja (H7)', async () => {
    const m = await mount(THREE)
    const before = await m.records()
    await ask(m, 'Ha dicho aba…')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apuntar 3' })))
    const done = await screen.findByRole('heading', { name: /^Apuntado en el cuaderno · \d{2}:\d{2}$/ }, { timeout: 5000 })
    expect(await m.records()).toBe(before + 3)
    const snack = document.querySelector('.snackbar')!
    expect(snack).toHaveTextContent(committedText(['word', 'measurement', 'note']))
    expect(snack).toHaveTextContent('3 apuntes en el cuaderno: palabra, medida, momento')
    const section = done.closest('section')!
    const links = within(section).getAllByRole('button')
    expect(links).toHaveLength(3)
    const ids = m.c().turns[0].entries[m.c().turns[0].proposals[0].id].ids
    fireEvent.click(links[1])
    expect(m.nav()).toBe(`#/registro/${ids[1]}`)
  })

  it('«Deshacer» quita justo esos tres y devuelve la tarjeta como estaba', async () => {
    const m = await mount(THREE)
    const before = await m.records()
    await ask(m, 'Ha dicho aba…')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Apuntar Momento: Momento · Ha conocido a su prima Lucía' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apuntar 2' })))
    await screen.findByRole('heading', { name: /^Apuntado en el cuaderno/ }, { timeout: 5000 })
    expect(card()).toHaveTextContent('Sin apuntar: Momento · Ha conocido a su prima Lucía.')
    const live = async () => (await m.store.list({ types: ['word', 'measurement', 'note'] })).length
    const alive = await live()
    await act(async () => fireEvent.click(within(document.querySelector('.snackbar')!).getByRole('button', { name: 'Deshacer' })))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Para apuntar en el cuaderno' })).toBeInTheDocument())
    expect(await live()).toBe(alive - 2)
    // Lo borrado viaja (borrado lógico): hay dos cambios más, no menos.
    expect(await m.records()).toBe(before + 2)
    expect(screen.getByRole('button', { name: 'Apuntar 2' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Momento/ })).toHaveAttribute('aria-checked', 'false')
    await waitFor(() => expect(document.querySelector('.snackbar')).toHaveTextContent(undoneText(2)))
  })
})

describe('EntryProposalCard: los cinco estados (H5)', () => {
  it('cargando: mientras prepara la propuesta, la línea de estado y el esqueleto de la tarjeta, oculto al lector', async () => {
    // El estado es el que da la conversación mientras corre `propose_entries` (lo pinta `Answer`, que no carga las herramientas).
    expect(PROPOSING_STATUS).toBe(statusOf('propose_entries'))
    const ctx = await testServices({ name: 'Vera', ageDays: 200 })
    const t = (status: string | null, proposals: Turn['proposals'] = []): Turn => ({
      id: 1,
      question: 'Ha dicho aba',
      tier: 'fast',
      alarm: null,
      ficha: [],
      status,
      text: '',
      cards: [],
      fact: null,
      proposals,
      entries: {},
      origin: null,
      saved: false,
      error: null,
      phase: 'thinking',
    })
    const noop = () => undefined
    const r = renderScreen(createElement(Answer, { turn: t(PROPOSING_STATUS), provider: 'Claude', childName: 'Vera', onRetry: noop, onSettings: noop, onAcceptFact: noop, onDeclineFact: noop }), ctx)
    const skel = document.querySelector('[data-proposal-skeleton]')!
    expect(skel).toHaveAttribute('aria-hidden', 'true')
    expect(skel.querySelectorAll('li.chat-prow')).toHaveLength(3)
    expect(screen.getByRole('status')).toHaveTextContent(PROPOSING_STATUS)
    // Con otra cosa en marcha (mirar sus medidas), sin esqueleto.
    r.unmount()
    renderScreen(createElement(Answer, { turn: t('Mirando sus medidas'), provider: 'Claude', childName: 'Vera', onRetry: noop, onSettings: noop, onAcceptFact: noop, onDeclineFact: noop }), ctx)
    expect(document.querySelector('[data-proposal-skeleton]')).toBeNull()
  })

  it('vacía: todo con aviso, nada marcado y «Apuntar» desactivado', async () => {
    const m = await mount([[{ tool: 'propose_entries', args: { items: [{ kind: 'food', name: 'pitaya' }] } }], [{ text: 'Revisadlo:' }]])
    await ask(m, 'Ha probado la pitaya')
    const c = card()
    expect(c).toHaveTextContent(/no está en el catálogo/)
    expect(c.querySelector('.chat-prow__warn [data-icon="error"]')).not.toBeNull()
    expect(within(c).queryAllByRole('checkbox')).toHaveLength(0)
    expect(within(c).getByRole('button', { name: 'Apuntar' })).toBeDisabled()
    expect(c).toHaveTextContent('Marcad lo que queráis apuntar.')
  })

  it('nada que se pueda apuntar: «No lo apunto» y adónde ir', async () => {
    const m = await mount([[{ tool: 'propose_entries', args: { items: [{ kind: 'other', what: 'vaccine', said: 'la vacuna' }] } }], [{ text: 'Eso va en Vacunas.' }]])
    await ask(m, 'Le han puesto la vacuna')
    const c = card()
    expect(within(c).getByRole('heading', { name: 'No lo apunto' })).toBeInTheDocument()
    expect(within(c).queryByRole('button', { name: /^Apuntar/ })).toBeNull()
    fireEvent.click(within(c).getByRole('button', { name: /Ir a Vacunas/ }))
    expect(m.nav()).toBe('#/vacunas')
  })

  it('cada cosa que no se apunta sale en el bloque hundido con su frase y su enlace (006 P4, H2 y H8)', async () => {
    const kinds = [
      ['vaccine', /La vacuna no se apunta hablando/, 'Ir a Vacunas', '#/vacunas'],
      ['visit', /La visita no se apunta hablando/, 'Apuntar la visita', '#/nuevo/health'],
      ['medication', /La medicina no se apunta hablando/, 'Ir a Medicación', '#/medicacion'],
      ['allergy', /La alergia no se apunta hablando/, 'Ir a la Ficha', '#/ficha'],
      ['paper', /El papel no se apunta hablando/, 'Ir a Papeles', '#/papeles'],
      ['sleep_start', /se pone en marcha en Hoy/, 'Ir a Hoy', '#/'],
    ] as const
    const m = await mount([
      [{ tool: 'propose_entries', args: { items: [{ kind: 'word', word: 'agua' }, ...kinds.map(([what]) => ({ kind: 'other', what, said: what }))] } }],
      [{ text: 'Revisadlo antes:' }],
    ])
    await ask(m, 'Ha dicho agua, y lo demás')
    const c = card()
    // Con algo que apuntar, la tarjeta es la de siempre y el bloque va al pie, después de las filas.
    expect(within(c).getByRole('heading', { name: 'Para apuntar en el cuaderno' })).toBeInTheDocument()
    const nope = c.querySelector<HTMLElement>('.chat-entries__nope')!
    expect(c.querySelector('.chat-entries__list')!.compareDocumentPosition(nope) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const links = within(nope).getAllByRole('button')
    expect(links).toHaveLength(kinds.length)
    kinds.forEach(([, text, go, hash], i) => {
      expect(links[i]).toHaveTextContent(text)
      expect(links[i]).toHaveTextContent(go)
      fireEvent.click(links[i])
      expect(m.nav()).toBe(hash)
    })
  })

  it('con solo lo que no se apunta, la tarjeta se titula «No lo apunto», sin casillas ni «Apuntar»', async () => {
    const m = await mount([
      [{ tool: 'propose_entries', args: { items: [{ kind: 'other', what: 'vaccine', said: 'la vacuna' }, { kind: 'other', what: 'dose', said: 'la toma' }] } }],
      [{ text: 'Eso no se apunta hablando.' }],
    ])
    await ask(m, 'Le han puesto la vacuna y le he dado la toma')
    const c = card()
    expect(within(c).getByRole('heading', { name: 'No lo apunto' })).toBeInTheDocument()
    expect(within(c).queryByRole('checkbox')).toBeNull()
    expect(within(c).queryByRole('button', { name: /^Apuntar|Descartar/ })).toBeNull()
    expect(within(c).getAllByRole('button')).toHaveLength(2)
    expect(c).toHaveTextContent('La toma no se apunta hablando: se marca en Medicación.')
  })

  it('error y sin conexión: la tarjeta de problema de la casa, lo dicho a la vista y nada apuntado', async () => {
    for (const [kind, title] of [
      ['unavailable', 'Claude no contesta'],
      ['offline', 'Sin conexión'],
    ] as const) {
      const m = await mount([[{ error: kind }]])
      const before = await m.records()
      await ask(m, 'Ha dicho aba y pesa ocho trescientos')
      expect(screen.getByRole('alert')).toHaveTextContent(title)
      expect(m.c().turns[0].question).toBe('Ha dicho aba y pesa ocho trescientos')
      expect(card()).toBeNull()
      expect(await m.records()).toBe(before)
      m.unmount()
    }
  })

  it('normal sin nada que apuntar: la respuesta de siempre, sin tarjeta', async () => {
    const m = await mount([[{ text: 'Vaya día.' }]])
    await ask(m, 'Qué día más largo')
    expect(card()).toBeNull()
    expect(screen.getByText('Vaya día.')).toBeInTheDocument()
  })
})
