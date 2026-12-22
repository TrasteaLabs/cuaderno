// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { activate } from '../../assistant/settings'
import { DRAFT_SCRIPTS, fakeProvider } from '../../assistant/providers/fake'
import type { FakeScript } from '../../assistant/providers/fake'
import { renderScreen, testServices } from '../../test/render'
import { AssistantProvider } from '../assistant/AssistantContext'
import { DraftBlock, setDraftProvider } from './DraftBlock'

/**
 * 006 P7 (H19, diseño §18 y «Estados» › Redactar): el bloque de «Redactar con la tortuga». Redactando, la línea de
 * estado y la tortuga pensando; redactado, el párrafo editable con su marca y «Quitar»; con una cifra inventada, «No os
 * lo enseño…» y «Volver a redactar»; sin conexión, su texto y «Reintentar»; con el asistente apagado, no existe.
 */

const TEXT = 'Vera · 8 meses\n\nMedidas\n- Peso: 8,14 kg (11 nov · percentil 38)\n\nHecho con Cuaderno desde el móvil de la familia.'

function Host({ onBusy }: { onBusy?: (b: boolean) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const [text, setText] = useState(TEXT)
  return (
    <>
      <DraftBlock text={text} draft={draft} onDraft={setDraft} onBusy={onBusy} />
      <button type="button" onClick={() => setText(`${TEXT}\n- Peso: 8,20 kg`)}>
        Apuntar algo
      </button>
      <div data-testid="draft">{draft ?? ''}</div>
    </>
  )
}

async function mount(script: FakeScript | null, opts: { enabled?: boolean; onBusy?: (b: boolean) => void } = {}) {
  const ctx = await testServices({ name: 'Vera', ageDays: 250 })
  if (opts.enabled !== false) await activate(ctx.services.store, 'fake')
  const provider = script ? fakeProvider(script) : null
  setDraftProvider(provider ? () => provider : null)
  const r = renderScreen(
    <AssistantProvider>
      <Host onBusy={opts.onBusy} />
    </AssistantProvider>,
    ctx,
  )
  await act(() => new Promise((res) => setTimeout(res, 30)))
  return { ...r, provider }
}

const go = () => fireEvent.click(screen.getByRole('button', { name: /^(Redactar con la tortuga|Volver a redactar|Reintentar)$/ }))

afterEach(() => {
  setDraftProvider(null)
  vi.restoreAllMocks()
})

describe('DraftBlock (H19)', () => {
  it('con el asistente apagado, no existe', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
    await mount(DRAFT_SCRIPTS.sinCifras, { enabled: false })
    expect(screen.queryByText(/Redactar/)).toBeNull()
    expect(document.querySelector('.ped-draft')).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it('sin redactar: qué hace y qué envía, y el botón', async () => {
    await mount(DRAFT_SCRIPTS.sinCifras)
    expect(screen.getByRole('heading', { name: 'Un párrafo para leerlo de un vistazo' })).toBeInTheDocument()
    expect(screen.getByText(/Envía las cifras de abajo a El asistente de prueba, sin fotos ni Ficha\. Podéis cambiarlo antes de compartir\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Redactar con la tortuga' })).toBeInTheDocument()
  })

  it('redactando: la línea de estado y la tortuga pensando (onBusy)', async () => {
    const onBusy = vi.fn()
    await mount(DRAFT_SCRIPTS.lento, { onBusy })
    go()
    expect(await screen.findByRole('status')).toHaveTextContent('Redactando con las cifras de abajo')
    expect(document.querySelectorAll('.ped-draft .skeleton').length).toBe(4)
    expect(onBusy).toHaveBeenLastCalledWith(true)
  })

  it('una región viva montada siempre, que dice cada cambio', async () => {
    await mount([[{ delayMs: 80 }, ...DRAFT_SCRIPTS.cifra[0]]])
    const live = screen.getByRole('status')
    expect(live).toBeEmptyDOMElement()
    go()
    await waitFor(() => expect(live).toHaveTextContent('Redactando con las cifras de abajo'))
    await waitFor(() => expect(live).toHaveTextContent(/^No se muestra/))
    expect(screen.getByRole('status')).toBe(live)
  })

  it('si cambia el texto del resumen mientras redacta, el párrafo que llega no se enseña', async () => {
    await mount([[{ delayMs: 120 }, ...DRAFT_SCRIPTS.sinCifras[0]]])
    go()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Redactando'))
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar algo' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Redactar con la tortuga' })).toBeInTheDocument())
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByTestId('draft')).toBeEmptyDOMElement()
  })

  it('al desmontarse a mitad, la tortuga deja de pensar', async () => {
    const onBusy = vi.fn()
    const { unmount } = await mount(DRAFT_SCRIPTS.lento, { onBusy })
    go()
    await screen.findByRole('status')
    unmount()
    expect(onBusy).toHaveBeenLastCalledWith(false)
  })

  it('redactado: el párrafo editable, con la marca de IA y «Quitar»; lo que se escribe es el párrafo', async () => {
    const onBusy = vi.fn()
    const { provider } = await mount(DRAFT_SCRIPTS.sinCifras, { onBusy })
    go()
    const area = (await screen.findByRole('textbox', { name: 'Para leerlo de un vistazo' })) as HTMLTextAreaElement
    expect(area.value).toMatch(/^Desde la última revisión os traemos sus medidas/)
    await waitFor(() => expect(onBusy).toHaveBeenLastCalledWith(false), { timeout: 5000 })
    expect(screen.getByText('Redactado por IA, revisadlo')).toBeInTheDocument()
    // El bloque sigue teniendo su título, y es el nombre del campo.
    expect(screen.getByRole('heading', { level: 2, name: 'Para leerlo de un vistazo' })).toBeInTheDocument()
    expect(provider!.requests[0].messages).toEqual([{ role: 'user', text: TEXT }])
    fireEvent.change(area, { target: { value: 'Nuestro párrafo.' } })
    expect(screen.getByTestId('draft')).toHaveTextContent('Nuestro párrafo.')
    fireEvent.click(screen.getByRole('button', { name: 'Quitar' }))
    expect(screen.getByTestId('draft')).toBeEmptyDOMElement()
    expect(screen.getByRole('button', { name: 'Redactar con la tortuga' })).toBeInTheDocument()
  })

  it('con la cifra inventada: no se enseña, se dice cuál y «Volver a redactar»', async () => {
    await mount(DRAFT_SCRIPTS.cifra)
    go()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No se muestra: el párrafo traía una cifra que no está en el resumen (9,2 kg). El resumen de abajo está completo sin este párrafo.'))
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByTestId('draft')).toBeEmptyDOMElement()
    expect(screen.getByRole('button', { name: 'Volver a redactar' })).toBeInTheDocument()
  })

  it('sin conexión: su texto y «Reintentar», que vuelve a pedirlo', async () => {
    const { provider } = await mount([[{ error: 'offline' }], ...DRAFT_SCRIPTS.sinCifras])
    go()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Sin conexión: para redactar hace falta internet. El resumen de abajo está completo sin este párrafo.'))
    go()
    expect(await screen.findByRole('textbox', { name: 'Para leerlo de un vistazo' })).toBeInTheDocument()
    expect(provider!.requests).toHaveLength(2)
  })

  it('los demás fallos, con los textos del 005', async () => {
    await mount([[{ error: 'unavailable' }]])
    go()
    // Visible en el bloque y, además, dicho por la región viva.
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('El asistente de prueba no contesta'))
    expect(screen.getAllByText('El asistente de prueba no contesta')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  // 006 P8 · H22 (h22-resumen.md): una redacción cortada no es «No entiendo lo que ha respondido»: eso no es verdad.
  it('cortada a medias (max_tokens): su propio aviso, no «No entiendo lo que ha respondido», y «Reintentar»', async () => {
    const { provider } = await mount([...DRAFT_SCRIPTS.pensoDemasiado, ...DRAFT_SCRIPTS.sinCifras])
    go()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Se ha cortado antes de acabar el párrafo. Probad otra vez: el resumen de abajo está completo sin este párrafo.'))
    expect(screen.queryByText(/No entiendo/)).toBeNull()
    expect(screen.getAllByText('Se ha cortado antes de acabar el párrafo. Probad otra vez: el resumen de abajo está completo sin este párrafo.')).toHaveLength(2)
    expect(screen.queryByRole('textbox')).toBeNull()
    go()
    expect(await screen.findByRole('textbox', { name: 'Para leerlo de un vistazo' })).toBeInTheDocument()
    expect(provider!.requests).toHaveLength(2)
  })

  it('al salir de la pantalla a mitad, la petición se corta', async () => {
    const { unmount, provider } = await mount(DRAFT_SCRIPTS.lento)
    go()
    await screen.findByRole('status')
    await waitFor(() => expect(provider!.requests).toHaveLength(1))
    const abort = vi.spyOn(AbortController.prototype, 'abort')
    unmount()
    expect(abort).toHaveBeenCalled()
  })
})
