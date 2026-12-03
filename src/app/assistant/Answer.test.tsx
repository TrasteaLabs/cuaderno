// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderScreen } from '../../test/render'
import { memoryStore } from '../../test/memoryStore'
import { memoryFileStore } from '../../store/files'
import { activate } from '../../assistant/settings'
import { fakeProvider } from '../../assistant/providers/fake'
import { testNotebook } from '../../assistant/testNotebook'
import { to } from '../../domain/paths'
import type { Services } from '../services'
import { AssistantProvider } from './AssistantContext'
import { Answer } from './Answer'
import { ConversationScreen } from './ConversationScreen'
import type { Proposal } from '../../domain/spoken'
import type { Turn } from './useConversation'

/**
 * 005 P6: lo que va dentro de una respuesta. Cada registro citado, una tarjeta que lo abre; uno borrado no rompe nada
 * (H16); la foto con su día abre el recuerdo y sus bytes no salen (H15); el HTML o Markdown del modelo es texto y una
 * dirección que escriba no es un enlace (H17).
 */
async function notebook() {
  const store = await memoryStore()
  const mem = memoryFileStore()
  const services: Services = { notebook: 'prueba', store, files: Object.assign(mem, { clearAll: async () => mem.files.clear() }), sync: null }
  const nb = await testNotebook(store)
  return { ctx: { services, child: nb.child }, nb }
}

const turn = (over: Partial<Turn>): Turn => ({
  id: 1,
  question: '¿Algo?',
  tier: 'fast',
  alarm: null,
  ficha: [],
  status: null,
  text: '',
  cards: [],
  fact: null,
  proposals: [],
  entries: {},
  origin: [{ kind: 'notebook' }],
  saved: false,
  error: null,
  phase: 'done',
  ...over,
})
const noop = () => undefined
const show = (t: Turn, ctx: Awaited<ReturnType<typeof notebook>>['ctx']) =>
  renderScreen(<Answer turn={t} provider="Claude" childName="Vera" onRetry={noop} onSettings={noop} onAcceptFact={noop} onDeclineFact={noop} />, ctx)

describe('Answer (005 P6)', () => {
  it('un rechazo del modelo sale como aviso propio con Reintentar, sin marca de origen ni «Guardada en Dudas»', async () => {
    const { ctx } = await notebook()
    let retried = 0
    renderScreen(
      <Answer turn={turn({ phase: 'error', error: 'refused', origin: null })} provider="Claude" childName="Vera" onRetry={() => retried++} onSettings={noop} onAcceptFact={noop} onDeclineFact={noop} />,
      ctx,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('El asistente no ha querido responder a esto')
    expect(alert).toHaveTextContent(/de otra forma/)
    expect(screen.queryByRole('button', { name: 'Ir a Ajustes' })).toBeNull()
    expect(screen.queryByText('Guardada en Dudas')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(retried).toBe(1)
  })

  it('un registro citado sale como tarjeta y abre su hoja (H16)', async () => {
    const { ctx, nb } = await notebook()
    const id = nb.ids.measurements[1]
    const r = show(turn({ text: 'Al mes pesaba 4,18 kg.', cards: [{ kind: 'record', id }] }), ctx)
    const row = await waitFor(() => {
      const el = document.querySelector<HTMLButtonElement>('.chat-records button.row')
      expect(el).not.toBeNull()
      return el!
    })
    fireEvent.click(row)
    expect(r.nav()).toContain(to.entry(id))
  })

  it('un registro borrado sale «Este registro ya no existe», sin acción y sin romper (H16)', async () => {
    const { ctx, nb } = await notebook()
    await ctx.services.store.remove(nb.ids.note)
    show(turn({ text: 'En la playa.', cards: [{ kind: 'record', id: nb.ids.note }, { kind: 'record', id: 'no-existe' }] }), ctx)
    expect(await screen.findAllByText('Este registro ya no existe')).toHaveLength(2)
    expect(document.querySelector('.chat-records button')).toBeNull()
    expect(screen.getByText('En la playa.')).toBeInTheDocument()
  })

  it('la foto sale con su día y abre el recuerdo (H15)', async () => {
    const { ctx, nb } = await notebook()
    const r = show(turn({ text: 'Con 4 días.', cards: [{ kind: 'photo', recordId: nb.ids.daily5, fileId: 'f-dia-5', day: '2026-03-07', exact: true }] }), ctx)
    const photo = await screen.findByRole('button', { name: /Recuerdo del .*7 de marzo de 2026/ })
    await waitFor(() => expect(photo).toHaveTextContent('Primer baño en casa'))
    expect(photo).toHaveTextContent(/tenía 4 días/)
    fireEvent.click(photo)
    expect(r.nav()).toContain(to.entry(nb.ids.daily5))
  })

  it('pedir la foto no envía sus bytes ni su fichero: al modelo solo le llega la fecha (H15)', async () => {
    const { ctx } = await notebook()
    await activate(ctx.services.store, 'fake')
    const provider = fakeProvider([[{ tool: 'photos', args: { ageDays: 4 } }], [{ text: 'Con 4 días guardasteis este recuerdo.' }]])
    renderScreen(
      <AssistantProvider>
        <ConversationScreen deps={{ load: async () => provider, now: () => new Date('2026-11-12T12:00:00') }} />
      </AssistantProvider>,
      ctx,
    )
    await act(() => new Promise((r) => setTimeout(r, 20)))
    fireEvent.change(screen.getByRole('textbox', { name: 'Vuestra pregunta' }), { target: { value: 'Enséñame la foto de cuando tenía 4 días' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByRole('button', { name: /Recuerdo del/ })).toBeInTheDocument()
    const sent = JSON.stringify(provider.requests)
    expect(sent).not.toMatch(/f-dia-|\.jpg|base64|data:image/)
    expect(sent).toMatch(/2026-03-0\d/)
  })

  it('el HTML del modelo se pinta como texto; de Markdown solo la negrita y las listas; una dirección no es un enlace (H17)', async () => {
    const { ctx } = await notebook()
    const text = '<b>Hola</b> <img src=x onerror="alert(1)"> **fuerte** [aquí](https://malo.example) https://malo.example/x\n\n- uno\n- dos'
    show(turn({ text, origin: [{ kind: 'ai' }] }), ctx)
    const answer = document.querySelector('.chat-answer')!
    expect(answer.textContent).toContain('<b>Hola</b> <img src=x onerror="alert(1)"> fuerte aquí (https://malo.example) https://malo.example/x')
    expect(answer.textContent).not.toContain('**')
    expect(document.querySelector('.chat-answer b, .chat-answer img')).toBeNull()
    expect([...document.querySelectorAll('.chat-answer strong')].map((s) => s.textContent)).toEqual(['fuerte'])
    expect([...document.querySelectorAll('.chat-answer li')].map((s) => s.textContent)).toEqual(['uno', 'dos'])
    expect(document.querySelectorAll('.chat-answer a')).toHaveLength(0)
  })

  it('la tarjeta local de la Ficha va encima del texto del modelo (H28; H31 pregunta 13)', async () => {
    const { ctx } = await notebook()
    show(turn({ text: 'Os la enseño en la app.', ficha: [{ label: 'NUHSA', value: 'AN0123456789', field: 'ids' }] }), ctx)
    const number = screen.getByText('AN0123456789')
    const text = screen.getByText('Os la enseño en la app.')
    expect(number.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('la tarjeta local de la Ficha, con su número y la nota de que no se envía (H28)', async () => {
    const { ctx } = await notebook()
    show(turn({ ficha: [{ label: 'NUHSA', value: 'AN0123456789', field: 'ids' }] }), ctx)
    expect(screen.getByText('NUHSA de Vera')).toBeInTheDocument()
    expect(screen.getByText('AN0123456789')).toBeInTheDocument()
    expect(screen.getByText(/Los números de la Ficha no se envían al asistente/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument()
  })
})

describe('Answer: la tarjeta de lo propuesto (006 P3; antes, la vista previa en texto de P2)', () => {
  const PROPOSAL: Proposal = {
    id: 'propuesta-1',
    rows: [
      {
        key: 'sleep-1',
        type: 'sleep',
        draft: { type: 'sleep', date: '2026-11-12', time: '15:00', data: { start: '', end: '', kind: 'siesta' } } as Proposal['rows'][number]['draft'],
        title: 'Siesta · 2 h',
        line: 'Hoy, jue 12 nov · de 15:00 a 17:00',
        checked: false,
        problem: { code: 'overlap', text: 'Se solapa con la siesta de 14:05 a 15:10, ya apuntada.' },
      },
      {
        key: 'food_try-2',
        type: 'food_try',
        draft: { type: 'food_try', date: '2026-11-12', time: '17:30', data: {} } as Proposal['rows'][number]['draft'],
        title: 'Plátano',
        line: 'Hoy, jue 12 nov · 17:30',
        checked: true,
        note: 'No habéis dicho la hora: pongo la de ahora.',
      },
    ],
    redirects: [{ what: 'vaccine', text: 'La vacuna no se apunta hablando: va en su formulario, en Vacunas.', path: '/vacunas' }],
  }

  it('con propuesta, la tarjeta en lugar de la vista previa: cada titular, su línea, su aviso, su nota y adónde ir', async () => {
    const { ctx } = await notebook()
    const entries = { [PROPOSAL.id]: { rows: PROPOSAL.rows, status: 'open' as const, ids: [], keys: [], saved: {}, at: null } }
    show(turn({ text: 'Os lo dejo preparado para apuntar. Revisadlo antes:', proposals: [PROPOSAL], entries, origin: [{ kind: 'ai' }] }), ctx)
    const card = document.querySelector('.chat-answer section.chat-entries[data-proposal]')!
    expect(card).not.toBeNull()
    const text = card.textContent!
    for (const t of ['Siesta · 2 h', 'Hoy, jue 12 nov · de 15:00 a 17:00', 'Se solapa con la siesta de 14:05 a 15:10, ya apuntada.', 'Plátano', 'Hoy, jue 12 nov · 17:30', 'No habéis dicho la hora: pongo la de ahora.', 'La vacuna no se apunta hablando: va en su formulario, en Vacunas.']) {
      expect(text).toContain(t)
    }
    // Dice que aún no se ha apuntado nada; lo marcado y lo dudoso se distinguen sin depender del color (casilla e icono).
    expect(text).toContain('Nada se guarda hasta que toquéis «Apuntar».')
    expect(screen.getByRole('checkbox', { name: 'Apuntar Alimento: Plátano' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByRole('checkbox', { name: /Siesta/ })).toBeNull()
    expect(card.querySelector('.chat-prow__warn [data-icon="error"]')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Apuntar 1' })).toBeInTheDocument()
    // Sin las acciones de la conversación, «Apuntar» no escribe nada.
    expect(document.querySelector('[data-proposal]:not(section)')).toBeNull()
  })

  it('una propuesta sin el estado de su tarjeta no pinta nada', async () => {
    const { ctx } = await notebook()
    show(turn({ text: 'Revisadlo:', proposals: [PROPOSAL], origin: [{ kind: 'ai' }] }), ctx)
    expect(document.querySelector('[data-proposal]')).toBeNull()
  })

  it('sin propuesta, la respuesta de siempre («qué día más largo»)', async () => {
    const { ctx } = await notebook()
    show(turn({ text: 'Vaya día. Si queréis apuntar algo, contádmelo.', origin: [{ kind: 'ai' }] }), ctx)
    expect(document.querySelector('[data-proposal]')).toBeNull()
    expect(screen.getByText('Vaya día. Si queréis apuntar algo, contádmelo.')).toBeInTheDocument()
  })

  it('«prepárame lo del pediatra»: una fila «Para el pediatra» que lleva a /pediatra, una sola aunque llegue dos veces (006 P6, H16)', async () => {
    const { ctx } = await notebook()
    const r = show(turn({ text: 'Os lo tengo preparado.', cards: [{ kind: 'pediatrician' }, { kind: 'pediatrician' }] }), ctx)
    const rows = screen.getAllByRole('button', { name: /Para el pediatra/ })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveTextContent(/Lo calcula la app con lo apuntado/)
    fireEvent.click(rows[0])
    expect(r.nav()).toBe(`#${to.pediatrician()}`)
  })
})
