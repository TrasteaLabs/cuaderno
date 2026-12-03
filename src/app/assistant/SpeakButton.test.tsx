// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { fakeRecognizer, fakeSpeaker, overrideRecognizer, overrideSpeaker, type FakeSpeaker } from '../../native/voice'
import { fakeProvider, type FakeScript } from '../../assistant/providers/fake'
import { activate, setSpeak } from '../../assistant/settings'
import { renderScreen, testServices } from '../../test/render'
import { ScreenContext } from '../router'
import { AssistantProvider } from './AssistantContext'
import { Answer } from './Answer'
import { ConversationScreen } from './ConversationScreen'
import { SpeakButton, spokenText } from './SpeakButton'
import type { Turn } from './useConversation'

/**
 * 006 P8 · H15: leer en voz alta. Un botón al pie de cada respuesta la lee con la voz del propio móvil (sin red) y solo
 * lee el texto: ni las marcas, ni las tarjetas, ni el origen. Lo para tocarlo de nuevo, salir de la conversación y tocar
 * el micrófono; mientras lee, la tortuga del campo está hablando. Sin voz local, o con «Leer en voz alta» apagado en
 * Ajustes, no hay botón.
 */
afterEach(() => {
  overrideSpeaker(null)
  overrideRecognizer(null)
})

const pause = (ms = 20) => act(() => new Promise((r) => setTimeout(r, ms)))
const read = () => screen.queryByRole('button', { name: /^(Leer en voz alta|Parar la lectura)$/ })

async function ctxFor(opts: { speak?: boolean } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: 200 })
  await activate(ctx.services.store, 'fake')
  if (opts.speak === false) await setSpeak(ctx.services.store, false)
  return ctx
}

async function mountButton(text: string, opts: { speak?: boolean; speaker?: FakeSpeaker } = {}) {
  const fake = opts.speaker ?? fakeSpeaker()
  overrideSpeaker(fake)
  const ctx = await ctxFor(opts)
  const readings: boolean[] = []
  const r = renderScreen(
    <AssistantProvider>
      <SpeakButton text={text} onReading={(on) => readings.push(on)} />
    </AssistantProvider>,
    ctx,
  )
  await pause()
  return { ...r, fake, readings }
}

describe('spokenText (H15)', () => {
  it('solo el texto: sin negritas ni guiones, con cada frase y cada punto de la lista cerrados', () => {
    expect(spokenText('**Pesaba** 4,18 kg al mes.\n\nHoy:\n- 7,2 kg\n- 66 cm\n\n[Fuente](https://x.org)')).toBe('Pesaba 4,18 kg al mes. Hoy: 7,2 kg. 66 cm. Fuente (https://x.org).')
    expect(spokenText('')).toBe('')
    expect(spokenText('   \n\n')).toBe('')
  })
})

describe('SpeakButton (H15)', () => {
  it('sin voz local en el móvil, no hay botón', async () => {
    await mountButton('Pesaba 4,18 kg.', { speaker: fakeSpeaker({ available: false }) })
    expect(read()).toBeNull()
  })

  it('sin texto que leer, no hay botón', async () => {
    await mountButton('   ')
    expect(read()).toBeNull()
  })

  it('con «Leer en voz alta» apagado en Ajustes, no hay botón', async () => {
    await mountButton('Pesaba 4,18 kg.', { speak: false })
    expect(read()).toBeNull()
  })

  it('tocar lee solo el texto de la respuesta y pasa a «Parar la lectura», en un botón de icono', async () => {
    const { fake, readings } = await mountButton('**Pesaba** 4,18 kg al mes.\n\n- Mide 54 cm')
    const b = read()!
    expect(b).toHaveAccessibleName('Leer en voz alta')
    expect(b).toHaveAttribute('aria-pressed', 'false')
    expect(b.querySelector('.icon')).toHaveAttribute('data-icon', 'volume_up')
    fireEvent.click(b)
    await pause()
    expect(fake.spoken).toEqual(['Pesaba 4,18 kg al mes. Mide 54 cm.'])
    const on = read()!
    expect(on).toHaveAccessibleName('Parar la lectura')
    expect(on).toHaveAttribute('aria-pressed', 'true')
    expect(on.querySelector('.icon')).toHaveAttribute('data-icon', 'stop')
    expect(on.querySelector('.icon--filled')).not.toBeNull()
    expect(readings).toEqual([true])
  })

  it('no lee nada solo: sin tocar, el lector no recibe ni una palabra', async () => {
    const { fake } = await mountButton('Pesaba 4,18 kg.')
    await pause(50)
    expect(fake.spoken).toEqual([])
    expect(fake.calls).toEqual([])
  })

  it('tocarlo de nuevo la para; al acabar sola, vuelve a «Leer en voz alta»', async () => {
    const { fake, readings } = await mountButton('Pesaba 4,18 kg.')
    fireEvent.click(read()!)
    await pause()
    fireEvent.click(read()!)
    await pause()
    expect(fake.calls).toEqual(['speak', 'stop'])
    expect(read()).toHaveAccessibleName('Leer en voz alta')
    fireEvent.click(read()!)
    await pause()
    expect(read()).toHaveAccessibleName('Parar la lectura')
    act(() => fake.end())
    expect(read()).toHaveAccessibleName('Leer en voz alta')
    expect(readings).toEqual([true, false, true, false])
  })

  it('al salir (desmontarse) mientras lee, se para', async () => {
    const { fake, unmount } = await mountButton('Pesaba 4,18 kg.')
    fireEvent.click(read()!)
    await pause()
    unmount()
    expect(fake.calls).toEqual(['speak', 'stop'])
  })

  it('al salir sin estar leyendo, no toca el lector (otra respuesta puede estar leyendo)', async () => {
    const { fake, unmount } = await mountButton('Pesaba 4,18 kg.')
    unmount()
    expect(fake.calls).toEqual([])
  })
})

const turn = (over: Partial<Turn>): Turn => ({
  id: 1,
  question: '¿Algo?',
  tier: 'fast',
  alarm: null,
  ficha: [],
  status: null,
  text: 'Pesaba 4,18 kg al mes.',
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

describe('el botón al pie de la respuesta (H15)', () => {
  async function show(t: Turn) {
    const fake = fakeSpeaker()
    overrideSpeaker(fake)
    const ctx = await ctxFor()
    const r = renderScreen(
      <AssistantProvider>
        <Answer turn={t} provider="Claude" childName="Vera" onRetry={noop} onSettings={noop} onAcceptFact={noop} onDeclineFact={noop} />
      </AssistantProvider>,
      ctx,
    )
    await pause()
    return { ...r, fake }
  }

  it('al pie de una respuesta hecha, después de la marca de origen y lo demás, y lee solo el texto (sin origen ni tarjetas)', async () => {
    const { fake, container } = await show(turn({ text: 'Al mes pesaba **4,18 kg**.', cards: [{ kind: 'record', id: 'no-existe' }], saved: true }))
    const answer = container.querySelector('.chat-answer')!
    const b = read()!
    expect(answer.lastElementChild!.contains(b)).toBe(true)
    expect(answer.textContent).toContain('Del cuaderno')
    fireEvent.click(b)
    await pause()
    expect(fake.spoken).toEqual(['Al mes pesaba 4,18 kg.'])
    expect(fake.spoken[0]).not.toMatch(/Del cuaderno|Guardada en Dudas/)
  })

  it('no hay botón mientras piensa o habla, ni en un error, ni cortada', async () => {
    for (const phase of ['thinking', 'speaking', 'error', 'stopped'] as const) {
      const { unmount } = await show(turn({ phase, error: phase === 'error' ? 'offline' : null }))
      expect(read(), phase).toBeNull()
      unmount()
    }
  })
})

describe('en la conversación (H15)', () => {
  const SCRIPT: FakeScript = [[{ text: 'Al mes pesaba 4,18 kg.' }]]

  async function conversation(opts: { speaker?: FakeSpeaker } = {}) {
    const fake = opts.speaker ?? fakeSpeaker()
    overrideSpeaker(fake)
    const rec = fakeRecognizer({ stepMs: 1, availability: { state: 'ready' }, words: ['ha', 'comido'] })
    overrideRecognizer(rec)
    const ctx = await ctxFor()
    const provider = fakeProvider(SCRIPT)
    const r = renderScreen(
      <AssistantProvider>
        <ConversationScreen deps={{ load: async () => provider }} />
      </AssistantProvider>,
      ctx,
    )
    await pause(30)
    fireEvent.change(screen.getByRole('textbox', { name: 'Vuestra pregunta' }), { target: { value: '¿Cuánto pesaba?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(read()).not.toBeNull())
    return { ...r, fake, rec }
  }
  const perch = () => document.querySelector('.chat-perch .turtle')!

  it('mientras lee, la tortuga del campo está hablando; al pararla, vuelve a estar quieta', async () => {
    const { fake } = await conversation()
    expect(perch()).toHaveAttribute('data-state', 'idle')
    fireEvent.click(read()!)
    await waitFor(() => expect(perch()).toHaveAttribute('data-state', 'speaking'))
    expect(fake.spoken).toEqual(['Al mes pesaba 4,18 kg.'])
    fireEvent.click(read()!)
    await waitFor(() => expect(perch()).toHaveAttribute('data-state', 'idle'))
  })

  it('al pasar de leer una respuesta a leer otra, la tortuga sigue hablando', async () => {
    const fake = fakeSpeaker()
    overrideSpeaker(fake)
    overrideRecognizer(fakeRecognizer({ availability: { state: 'ready' } }))
    const ctx = await ctxFor()
    const provider = fakeProvider([[{ text: 'Al mes pesaba 4,18 kg.' }], [{ text: 'Y a los dos meses, 5,3 kg.' }]])
    renderScreen(
      <AssistantProvider>
        <ConversationScreen deps={{ load: async () => provider }} />
      </AssistantProvider>,
      ctx,
    )
    await pause(30)
    for (const q of ['¿Cuánto pesaba?', '¿Y después?']) {
      fireEvent.change(screen.getByRole('textbox', { name: 'Vuestra pregunta' }), { target: { value: q } })
      fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
      await waitFor(() => expect(screen.getAllByRole('button', { name: 'Leer en voz alta' }).length).toBe(q === '¿Y después?' ? 2 : 1))
    }
    const [one, two] = screen.getAllByRole('button', { name: 'Leer en voz alta' })
    fireEvent.click(one)
    await waitFor(() => expect(perch()).toHaveAttribute('data-state', 'speaking'))
    fireEvent.click(two)
    await pause(30)
    expect(fake.spoken).toEqual(['Al mes pesaba 4,18 kg.', 'Y a los dos meses, 5,3 kg.'])
    expect(perch()).toHaveAttribute('data-state', 'speaking')
    fireEvent.click(screen.getByRole('button', { name: 'Parar la lectura' }))
    await waitFor(() => expect(perch()).toHaveAttribute('data-state', 'idle'))
  })

  it('al tocar el micrófono, la lectura se para y se dicta (la tortuga escucha)', async () => {
    const { fake } = await conversation()
    fireEvent.click(read()!)
    await waitFor(() => expect(read()).toHaveAccessibleName('Parar la lectura'))
    fireEvent.click(screen.getByRole('button', { name: 'Dictar' }))
    await waitFor(() => expect(fake.calls).toEqual(['speak', 'stop']))
    await waitFor(() => expect(read()).toHaveAccessibleName('Leer en voz alta'))
    await waitFor(() => expect(perch()).toHaveAttribute('data-state', 'listening'))
  })

  it('al salir de la conversación a mitad de lectura, se para', async () => {
    const { fake, unmount } = await conversation()
    fireEvent.click(read()!)
    await waitFor(() => expect(fake.calls).toEqual(['speak']))
    unmount()
    expect(fake.calls).toEqual(['speak', 'stop'])
  })

  it('si la pantalla deja de estar delante (Ajustes, Dudas, «Para el pediatra» encima), la lectura se para', async () => {
    const fake = fakeSpeaker()
    overrideSpeaker(fake)
    const ctx = await ctxFor()
    function Harness() {
      const [active, set] = useState(true)
      return (
        <>
          <button onClick={() => set((a) => !a)}>delante</button>
          <ScreenContext.Provider value={{ params: {}, active }}>
            <AssistantProvider>
              <SpeakButton text="Primera." onReading={() => undefined} />
            </AssistantProvider>
          </ScreenContext.Provider>
        </>
      )
    }
    renderScreen(<Harness />, ctx)
    await pause()
    fireEvent.click(read()!)
    await pause()
    expect(fake.calls).toEqual(['speak'])
    fireEvent.click(screen.getByRole('button', { name: 'delante' }))
    await pause()
    expect(fake.calls).toEqual(['speak', 'stop'])
    // Sin lectura en marcha, irse no para nada.
    fireEvent.click(screen.getByRole('button', { name: 'delante' }))
    fireEvent.click(screen.getByRole('button', { name: 'delante' }))
    await pause()
    expect(fake.calls).toEqual(['speak', 'stop'])
  })

  it('suena una a la vez: leer otra respuesta corta la anterior', async () => {
    const fake = fakeSpeaker()
    overrideSpeaker(fake)
    const ctx = await ctxFor()
    renderScreen(
      <AssistantProvider>
        <SpeakButton text="Primera." />
        <SpeakButton text="Segunda." />
      </AssistantProvider>,
      ctx,
    )
    await pause()
    const [one, two] = screen.getAllByRole('button', { name: 'Leer en voz alta' })
    fireEvent.click(one)
    await pause()
    fireEvent.click(two)
    await pause()
    expect(fake.spoken).toEqual(['Primera.', 'Segunda.'])
    const buttons = screen.getAllByRole('button', { name: /^(Leer en voz alta|Parar la lectura)$/ })
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
  })
})
