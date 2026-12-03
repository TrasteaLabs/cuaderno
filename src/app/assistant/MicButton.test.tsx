// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { fakeRecognizer, overrideRecognizer, type FakeDictation } from '../../native/voice'
import { AssistantProvider } from './AssistantContext'
import { Composer } from './Composer'

/**
 * 006 P5 · H10–H13: el micrófono dentro del campo (A · En el campo). Sin dictado en el móvil, no hay botón y el campo
 * recupera su ancho; el permiso se pide en el primer toque; negado, `mic_off` y la nota, y el campo sigue sirviendo;
 * escuchando, «Parar el dictado», la tortuga escuchando y «Escuchando» en una región `role="status"`.
 */
afterEach(() => overrideRecognizer(null))

async function mount(script: FakeDictation) {
  const fake = fakeRecognizer({ stepMs: 1, ...script })
  overrideRecognizer(fake)
  const ctx = await testServices({ name: 'Vera', ageDays: 200 })
  const onSend = vi.fn()
  const r = renderScreen(
    <AssistantProvider>
      <Composer busy={false} deep={false} turtle="idle" onDeep={() => {}} onSend={onSend} onStop={() => {}} />
    </AssistantProvider>,
    ctx,
  )
  await act(() => new Promise((res) => setTimeout(res, 20)))
  return { ...r, fake, onSend }
}
const field = () => screen.getByRole('textbox', { name: 'Vuestra pregunta' }) as HTMLTextAreaElement
const mic = () => screen.queryByRole('button', { name: /^(Dictar|Parar el dictado)/ })
const pause = (ms = 30) => act(() => new Promise((r) => setTimeout(r, ms)))

describe('MicButton (H10–H13)', () => {
  it('con unsupported (la web) no hay botón y el campo recupera su ancho', async () => {
    const { container } = await mount({ availability: { state: 'unsupported' } })
    expect(mic()).toBeNull()
    expect(container.querySelector('.chat-field')).not.toHaveAttribute('data-mic')
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeInTheDocument()
  })

  it('sin idioma tampoco hay botón', async () => {
    const { container } = await mount({ availability: { state: 'no_language', canDownload: true } })
    expect(mic()).toBeNull()
    expect(container.querySelector('.chat-field')).not.toHaveAttribute('data-mic')
  })

  it('con dictado: «Dictar» dentro del campo, en contorno, y el permiso no se pide hasta el primer toque', async () => {
    const { container, fake } = await mount({ availability: { state: 'ready' }, permission: 'prompt', words: ['hola'] })
    const b = mic()!
    expect(b).toHaveAccessibleName('Dictar')
    expect(b).toHaveAttribute('aria-pressed', 'false')
    expect(container.querySelector('.chat-field')).toHaveAttribute('data-mic')
    expect(container.querySelector('.chat-field')!.contains(b)).toBe(true)
    expect(b.querySelector('.icon')).toHaveAttribute('data-icon', 'mic')
    expect(b.querySelector('.icon--filled')).toBeNull()
    expect(fake.permissionAsked).toBe(0)
    fireEvent.click(b)
    await pause()
    expect(fake.permissionAsked).toBe(1)
  })

  it('escuchando: «Parar el dictado», la tortuga escuchando, «Escuchando» en role=status, sin «Pensar más»; al parar no se envía', async () => {
    const { container, onSend } = await mount({ availability: { state: 'ready' }, words: ['ha', 'comido', 'pera'] })
    fireEvent.click(mic()!)
    await pause()
    const b = mic()!
    expect(b).toHaveAccessibleName('Parar el dictado')
    expect(b).toHaveAttribute('aria-pressed', 'true')
    expect(container.querySelector('.chat-perch .turtle')).toHaveAttribute('data-state', 'listening')
    expect(screen.getByRole('status')).toHaveTextContent('Escuchando')
    expect(screen.queryByRole('switch', { name: /Pensar más/ })).toBeNull()
    expect(container.querySelector('.chat-field')).toHaveAttribute('data-listening')
    expect(field().value).toBe('ha comido pera')
    expect(field()).toHaveClass('is-partial')
    // Escuchando, el campo es del dictado: no se teclea a la vez (se perdería con el siguiente parcial).
    expect(field()).toHaveAttribute('readonly')
    fireEvent.click(b)
    await pause()
    expect(field().value).toBe('ha comido pera')
    expect(field()).not.toHaveClass('is-partial')
    expect(field()).not.toHaveAttribute('readonly')
    expect(field()).toHaveFocus()
    expect(onSend).not.toHaveBeenCalled()
    expect(container.querySelector('.chat-perch .turtle')).toHaveAttribute('data-state', 'idle')
    expect(screen.getByRole('switch', { name: /Pensar más/ })).toBeInTheDocument()
    // Y se envía solo cuando se toca «Enviar».
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(onSend).toHaveBeenCalledWith('ha comido pera')
  })

  it('permiso negado: mic_off, la nota con «Abrir los ajustes del sistema», y el campo sigue sirviendo', async () => {
    const { fake, onSend } = await mount({ availability: { state: 'ready' }, permission: 'denied' })
    fireEvent.click(mic()!)
    await pause()
    const b = mic()!
    expect(b).toHaveAccessibleName('Dictar (sin permiso del micrófono)')
    expect(b.querySelector('.icon')).toHaveAttribute('data-icon', 'mic_off')
    expect(screen.getByText(/Cuaderno no tiene permiso para el micrófono/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir los ajustes del sistema' }))
    await waitFor(() => expect(fake.calls).toContain('openSettings:permission'))
    fireEvent.change(field(), { target: { value: 'a mano' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(onSend).toHaveBeenCalledWith('a mano')
  })
})
