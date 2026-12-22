// @vitest-environment jsdom
import { act, configure, fireEvent, getConfig, screen, waitFor, within } from '@testing-library/react'
import { useEffect, useState } from 'react'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fakeRecognizer, overrideRecognizer } from '../../native/voice'
import { renderScreen, testServices } from '../../test/render'
import { memoryStore } from '../../test/memoryStore'
import { memoryFileStore } from '../../store/files'
import type { Services } from '../services'
import { activate } from '../../assistant/settings'
import { fakeProvider, type FakeScript } from '../../assistant/providers/fake'
import { testNotebook } from '../../assistant/testNotebook'
import { AssistantProvider, useAssistant } from './AssistantContext'
import { ConversationScreen, EXAMPLES } from './ConversationScreen'

/**
 * 005 P6: la pantalla «Preguntar» con el proveedor de mentira. Los cinco estados (H11), cada error con su texto y su
 * salida (H12), la alarma antes que nada (H19), «¿Lo apunto?» (H24), «Guardada en Dudas» (H22), la línea de pensando,
 * la tortuga del campo (H8) y la pregunta de la burbuja en el campo sin enviarla (H7).
 */
async function mount(script: FakeScript, opts: { enabled?: boolean; ageDays?: number; draft?: string } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: opts.ageDays ?? 200 })
  const { store } = ctx.services
  if (opts.enabled !== false) await activate(store, 'fake')
  const provider = fakeProvider(script)
  const deps = { load: async () => provider }
  function WithDraft() {
    const { setDraft, draft } = useAssistant()
    const [ready, setReady] = useState(!opts.draft)
    useEffect(() => {
      if (opts.draft) {
        setDraft(opts.draft)
        setReady(true)
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez, como la burbuja antes de abrir la conversación
    }, [])
    return (
      <>
        <output data-testid="draft">{draft}</output>
        {ready && <ConversationScreen deps={deps} />}
      </>
    )
  }
  const r = renderScreen(
    <AssistantProvider>
      <WithDraft />
    </AssistantProvider>,
    ctx,
  )
  return { ...r, ctx, provider }
}

const field = () => screen.getByRole('textbox', { name: 'Vuestra pregunta' })
async function ask(q: string) {
  // Espera a que se lean los ajustes antes de preguntar.
  await act(() => new Promise((r) => setTimeout(r, 20)))
  fireEvent.change(field(), { target: { value: q } })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
}
const perchTurtle = () => document.querySelector('.chat-perch .turtle')!

describe('ConversationScreen (005 P6)', { timeout: 30_000 }, () => {
  // Con margen: con el PC cargado (otras sesiones, Gradle) las respuestas tardan más de 1 s en pintarse.
  let prevTimeout = 1000
  beforeAll(() => {
    prevTimeout = getConfig().asyncUtilTimeout
    configure({ asyncUtilTimeout: 5000 })
  })
  afterAll(() => configure({ asyncUtilTimeout: prevTimeout }))

  it('vacía: la pregunta, qué hace, cuatro ejemplos y qué sale; sin tortuga grande, solo la del campo (H11)', async () => {
    await mount([[{ text: 'ok' }]])
    expect(await screen.findByRole('heading', { name: '¿Qué queréis saber de Vera?' })).toBeInTheDocument()
    for (const q of EXAMPLES) expect(screen.getByRole('button', { name: q })).toBeInTheDocument()
    expect(screen.getByText(/Solo sale del móvil lo que pide la pregunta; nunca las fotos ni los números de la Ficha\./)).toBeInTheDocument()
    expect(document.querySelectorAll('.turtle')).toHaveLength(1)
    expect(perchTurtle()).toHaveAttribute('data-state', 'idle')
    expect(perchTurtle().closest('[data-flight-target]')).not.toBeNull()
    // P7: «Empezar de nuevo» pasa al menú `more_horiz`; vacía, deshabilitado.
    fireEvent.click(screen.getByRole('button', { name: 'Más opciones' }))
    expect(screen.getByRole('menuitem', { name: 'Empezar de nuevo' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('pensando: la línea dice qué mira, con role="status", y el botón pasa a «Parar» (H11)', async () => {
    await mount([[{ delayMs: 30_000 }]])
    await ask('¿Algo?')
    const status = await screen.findByText('Leyendo vuestra pregunta')
    expect(status).toHaveAttribute('role', 'status')
    expect(screen.getByRole('button', { name: 'Parar la respuesta' })).toBeInTheDocument()
    expect(perchTurtle()).toHaveAttribute('data-state', 'thinking')
    fireEvent.click(screen.getByRole('button', { name: 'Parar la respuesta' }))
    expect(await screen.findByText('Respuesta cortada · no se ha guardado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('respuesta con datos: la tarjeta del registro, «Del cuaderno», sin «Guardada en Dudas»; la tortuga, idle → thinking → speaking → idle (H8, H16, H17, H22)', async () => {
    // El cuaderno de prueba del asistente (Vera, 7 meses), solo: sin la niña de testServices.
    const store = await memoryStore()
    const mem = memoryFileStore()
    const services: Services = { notebook: 'prueba', store, files: Object.assign(mem, { clearAll: async () => mem.files.clear() }), sync: null }
    const nb = await testNotebook(store)
    const ctx = { services, child: nb.child }
    const id = nb.ids.measurements[1]
    await activate(ctx.services.store, 'fake')
    const provider = fakeProvider([[{ tool: 'growth', args: { indicator: 'weight', ageMonths: 1 } }], [{ text: 'Al mes pesaba 4,18 kg. ' }, { delayMs: 300 }, { text: `(registro ${id})` }]])
    // 300 ms entre trozos (antes 10): con el PC cargado, «speaking» y «idle» llegaban en el mismo pintado y el
    // observador no veía el primero (014).
    renderScreen(
      <AssistantProvider>
        <ConversationScreen deps={{ load: async () => provider, now: () => new Date('2026-11-12T12:00:00') }} />
      </AssistantProvider>,
      ctx,
    )
    const states: string[] = []
    await waitFor(() => expect(perchTurtle()).toBeTruthy())
    const obs = new MutationObserver(() => states.push(perchTurtle().getAttribute('data-state')!))
    obs.observe(document.querySelector('.chat-perch')!, { subtree: true, attributes: true, attributeFilter: ['data-state'] })
    await ask('¿Cuánto pesaba al mes?')
    expect(await screen.findByText('Del cuaderno')).toBeInTheDocument()
    expect(screen.getByText(/Al mes pesaba 4,18 kg/)).toBeInTheDocument()
    await waitFor(() => expect(document.querySelector('.chat-records .row')).not.toBeNull())
    expect(screen.queryByText('Guardada en Dudas')).toBeNull()
    // El cuaderno de prueba ya trae sus dos dudas «para el pediatra» (006): no se ha guardado ninguna más.
    expect((await ctx.services.store.list({ types: ['question'] })).map((q) => q.id).sort()).toEqual([...nb.ids.doubts].sort())
    obs.disconnect()
    expect(states.filter((s, i, a) => s !== a[i - 1])).toEqual(['thinking', 'speaking', 'idle'])
    expect(perchTurtle()).toHaveAttribute('data-state', 'idle')
  })

  it('una respuesta de crianza (IA sin revisar) dice «Guardada en Dudas» y queda guardada (H22)', async () => {
    const m = await mount([[{ text: 'Los despertares de noche son frecuentes a esta edad.' }]])
    await ask('¿Es normal que se despierte tanto?')
    expect(await screen.findByText('Guardada en Dudas')).toBeInTheDocument()
    expect(screen.getByText('Respuesta de IA, sin revisar')).toBeInTheDocument()
    const saved = await m.ctx.services.store.list<'question'>({ types: ['question'] })
    expect(saved.map((q) => q.data.question)).toEqual(['¿Es normal que se despierte tanto?'])
  })

  const ERRORS: { name: string; script: FakeScript; enabled?: boolean; text: RegExp; settings: boolean }[] = [
    { name: 'sin clave', script: [[{ text: 'no llega' }]], enabled: false, text: /Falta la clave/, settings: true },
    { name: 'clave rechazada', script: [[{ error: 'auth' }]], text: /no acepta la clave/, settings: true },
    { name: 'sin saldo', script: [[{ error: 'quota' }]], text: /no tiene saldo/, settings: false },
    { name: 'sin conexión', script: [[{ error: 'offline' }]], text: /El asistente necesita internet para responder/, settings: false },
    { name: 'caído', script: [[{ error: 'unavailable' }]], text: /no contesta/, settings: false },
  ]
  for (const e of ERRORS) {
    it(`error ${e.name}: su texto en español, la pregunta conservada y «Reintentar» (H12)`, async () => {
      await mount(e.script, { enabled: e.enabled })
      await ask('¿Cuánto pesaba al mes?')
      const card = await screen.findByRole('alert')
      expect(card).toHaveTextContent(e.text)
      expect(within(card).getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
      expect(!!within(card).queryByRole('button', { name: 'Ir a Ajustes' })).toBe(e.settings)
      expect(document.querySelector('.chat-ask')).toHaveTextContent('¿Cuánto pesaba al mes?')
    })
  }

  it('cortada: lo recibido, «Respuesta cortada · no se ha guardado» y «Reintentar», que vuelve a preguntar (H12)', async () => {
    const m = await mount([[{ text: 'Con 8 meses y lo que ya ha probado' }, { error: 'cut' }], [{ text: 'Ahora sí.' }]])
    await ask('¿Qué alimento le puedo dar hoy?')
    expect(await screen.findByText('Respuesta cortada · no se ha guardado')).toBeInTheDocument()
    expect(screen.getByText('Con 8 meses y lo que ya ha probado')).toBeInTheDocument()
    expect(await m.ctx.services.store.list({ types: ['question'] })).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Ahora sí.')).toBeInTheDocument()
    expect(document.querySelectorAll('.chat-ask')).toHaveLength(1)
  })

  it('la alarma sale antes que el texto, y también sin conexión (H19)', async () => {
    await mount([[{ error: 'offline' }]], { ageDays: 20 })
    await ask('Tiene fiebre de 38,5')
    const alerts = await screen.findAllByRole('alert')
    expect(alerts[0]).toHaveClass('chat-alarm')
    expect(alerts[0]).toHaveTextContent(/Aviso de Cuaderno, no del asistente/)
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2))
    const [alarm, problem] = screen.getAllByRole('alert')
    expect(problem).toHaveTextContent(/Sin conexión/)
    expect(alarm.compareDocumentPosition(problem) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('con texto, el aviso va antes que las palabras del modelo (H19)', async () => {
    await mount([[{ text: 'Mientras vais, apuntad la temperatura.' }]], { ageDays: 20 })
    await ask('Tiene fiebre de 38,5')
    const text = await screen.findByText('Mientras vais, apuntad la temperatura.')
    const alarm = document.querySelector('.chat-alarm')!
    expect(alarm.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('«¿Lo apunto?» → «Apuntar» lo guarda (H24)', async () => {
    const m = await mount([[{ tool: 'propose_fact', args: { text: 'Vera duerme con la luz encendida' } }], [{ text: 'Lo tendré en cuenta.' }]])
    await ask('Duerme con la luz encendida, ¿pasa algo?')
    fireEvent.click(await screen.findByRole('button', { name: 'Apuntar' }))
    expect(await screen.findByText('Apuntado en «Lo que sabe de vosotros»')).toBeInTheDocument()
    const facts = await m.ctx.services.store.list<'family_fact'>({ types: ['family_fact'] })
    expect(facts.map((f) => f.data.text)).toEqual(['Vera duerme con la luz encendida'])
  })

  it('«¿Lo apunto?» → «No» no guarda nada (H24)', async () => {
    const m = await mount([[{ tool: 'propose_fact', args: { text: 'Vera duerme con la luz encendida' } }], [{ text: 'Lo tendré en cuenta.' }]])
    await ask('Duerme con la luz encendida, ¿pasa algo?')
    expect(await screen.findByText('Vera duerme con la luz encendida')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'No' }))
    expect(screen.queryByText('Vera duerme con la luz encendida')).toBeNull()
    expect(await m.ctx.services.store.list({ types: ['family_fact'] })).toEqual([])
  })

  it('la pregunta de la burbuja llega escrita al campo, no se envía y `draft` se vacía (H7)', async () => {
    const m = await mount([[{ text: 'ok' }]], { draft: '¿Cuánto ha crecido este mes?' })
    await waitFor(() => expect(field()).toHaveValue('¿Cuánto ha crecido este mes?'))
    await waitFor(() => expect(screen.getByTestId('draft')).toHaveTextContent(''))
    await act(() => new Promise((r) => setTimeout(r, 30)))
    expect(m.provider.requests).toEqual([])
    expect(document.querySelector('.chat-ask')).toBeNull()
    expect(screen.getByRole('heading', { name: '¿Qué queréis saber de Vera?' })).toBeInTheDocument()
  })

  it('un ejemplo se envía al tocarlo, y «Empezar de nuevo» vuelve a la vacía', async () => {
    await mount([[{ text: 'Al mes pesaba 4,18 kg.' }]])
    await act(() => new Promise((r) => setTimeout(r, 20)))
    fireEvent.click(screen.getByRole('button', { name: EXAMPLES[0] }))
    expect(await screen.findByText('Al mes pesaba 4,18 kg.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Más opciones' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Empezar de nuevo' }))
    expect(await screen.findByRole('heading', { name: '¿Qué queréis saber de Vera?' })).toBeInTheDocument()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  // P7: el menú `more_horiz` de la barra (diseno.md › «La conversación»).
  it('el menú lleva a las dudas guardadas y a los ajustes del asistente, y se cierra con Escape', async () => {
    const r = await mount([[{ text: 'ok' }]])
    const more = screen.getByRole('button', { name: 'Más opciones' })
    expect(more).toHaveAttribute('aria-haspopup', 'menu')
    expect(more).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(more)
    expect(more).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Empezar de nuevo', 'Dudas guardadas', 'Ajustes del asistente'])
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.click(more)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Dudas guardadas' }))
    expect(r.nav()).toBe('#/dudas')
    fireEvent.click(more)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ajustes del asistente' }))
    expect(r.nav()).toBe('#/ajustes/asistente')
  })

  // 006 P5 (H10, H11, H13): lo dictado cae en el campo, la tortuga del campo escucha, y no se envía solo. Al enviarlo, a
  // la petición solo llega el texto del campo: ningún campo de audio.
  it('el dictado: la tortuga escucha, el texto cae en el campo sin enviarse y la petición lleva solo texto', async () => {
    overrideRecognizer(fakeRecognizer({ availability: { state: 'ready' }, words: ['ha', 'dormido', 'dos', 'horas'], stepMs: 1 }))
    try {
      const { provider } = await mount([[{ text: 'Vale.' }]])
      await act(() => new Promise((r) => setTimeout(r, 20)))
      fireEvent.click(screen.getByRole('button', { name: 'Dictar' }))
      await act(() => new Promise((r) => setTimeout(r, 30)))
      expect(perchTurtle()).toHaveAttribute('data-state', 'listening')
      fireEvent.click(screen.getByRole('button', { name: 'Parar el dictado' }))
      await act(() => new Promise((r) => setTimeout(r, 30)))
      expect(field()).toHaveValue('ha dormido dos horas')
      expect(perchTurtle()).toHaveAttribute('data-state', 'idle')
      expect(provider.requests).toHaveLength(0)
      fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
      await waitFor(() => expect(provider.requests).toHaveLength(1))
      const sent = JSON.stringify(provider.requests[0].messages)
      expect(sent).toContain('ha dormido dos horas')
      expect(sent).not.toMatch(/audio|buffer|base64|"wav"|"pcm"/i)
    } finally {
      overrideRecognizer(null)
    }
  })
})
