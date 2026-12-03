// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { FeedbackProvider, useFeedback } from './feedback'
import { openLayers, useLayer } from './layers'

/**
 * Las capas (011, Cristal 1.4 §12): el foco entra, lo de detrás queda inert (el tabulador no se sale), Escape cierra
 * solo la de arriba y al cerrar el foco vuelve a donde estaba.
 */

function Layer({ name, onClose, children }: { name: string; onClose: () => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const veil = useRef<HTMLDivElement>(null)
  useLayer(true, [ref, veil], onClose)
  return createPortal(
    <>
      <div ref={veil} data-testid={`velo ${name}`} onClick={onClose} />
      <div ref={ref} role="dialog" aria-label={name}>
        <button onClick={onClose}>Cerrar {name}</button>
        {children}
      </div>
    </>,
    document.body,
  )
}

function Harness() {
  const [a, setA] = useState(false)
  const [b, setB] = useState(false)
  return (
    <main>
      <button onClick={() => setA(true)}>Abrir A</button>
      <button>Otro de detrás</button>
      {a && (
        <Layer name="A" onClose={() => setA(false)}>
          <button onClick={() => setB(true)}>Abrir B</button>
          {b && <Layer name="B" onClose={() => setB(false)} />}
        </Layer>
      )}
    </main>
  )
}

const isInert = (el: Element) => !!el.closest('[inert]')

afterEach(() => {
  expect(openLayers()).toBe(0)
  expect(document.querySelectorAll('[inert]')).toHaveLength(0)
})

describe('las capas (011)', () => {
  it('el foco entra en la capa, lo de detrás queda inert y su velo no', () => {
    const { unmount } = render(<Harness />)
    const open = screen.getByText('Abrir A')
    open.focus()
    fireEvent.click(open)
    expect(document.activeElement).toBe(screen.getByText('Cerrar A'))
    expect(isInert(screen.getByText('Otro de detrás'))).toBe(true)
    expect(isInert(screen.getByTestId('velo A'))).toBe(false)
    expect(isInert(screen.getByText('Abrir B'))).toBe(false)
    fireEvent.click(screen.getByText('Cerrar A'))
    unmount()
  })

  it('Escape cierra solo la de arriba y el foco vuelve a quien la abrió, capa a capa', () => {
    const { unmount } = render(<Harness />)
    const openA = screen.getByText('Abrir A')
    openA.focus()
    fireEvent.click(openA)
    const openB = screen.getByText('Abrir B')
    openB.focus()
    fireEvent.click(openB)
    expect(openLayers()).toBe(2)
    // Con B abierta, A (y su velo) quedan detrás.
    expect(isInert(openB)).toBe(true)
    expect(isInert(screen.getByTestId('velo A'))).toBe(true)

    act(() => void fireEvent.keyDown(window, { key: 'Escape' }))
    expect(screen.queryByRole('dialog', { name: 'B' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'A' })).toBeInTheDocument()
    expect(document.activeElement).toBe(openB)
    expect(isInert(openB)).toBe(false)
    // Lo de detrás de A sigue inert mientras A esté abierta.
    expect(isInert(screen.getByText('Otro de detrás'))).toBe(true)

    act(() => void fireEvent.keyDown(window, { key: 'Escape' }))
    expect(screen.queryByRole('dialog', { name: 'A' })).toBeNull()
    expect(document.activeElement).toBe(openA)
    expect(isInert(screen.getByText('Otro de detrás'))).toBe(false)
    unmount()
  })

  it('mientras la capa de arriba se va (su salida), un segundo Escape no cierra también la de debajo', () => {
    // Una capa que tarda en irse, como la cámara o «Mirar juntas»: Escape la manda cerrar y sigue arriba ~300 ms.
    const closes: string[] = []
    function Slow() {
      const [a, setA] = useState(true)
      return a ? (
        <Layer name="A" onClose={() => closes.push('A')}>
          <button onClick={() => setA(false)}>Irse</button>
        </Layer>
      ) : null
    }
    const { unmount } = render(<Slow />)
    const esc = (t: number) => act(() => void window.dispatchEvent(Object.defineProperty(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }), 'timeStamp', { value: t })))
    esc(1000)
    esc(1100)
    expect(closes).toEqual(['A'])
    // Si no se fue (preguntó «¿descartar?»), pasado el margen el siguiente Escape vuelve a contar.
    esc(2000)
    expect(closes).toEqual(['A', 'A'])
    fireEvent.click(screen.getByText('Irse'))
    unmount()
  })

  it('sin capas, Escape no hace nada', () => {
    const { unmount } = render(<Harness />)
    const e = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    window.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)
    unmount()
  })

  it('los avisos (data-layer-keep) se quedan al alcance', () => {
    const toast = document.createElement('div')
    toast.setAttribute('data-layer-keep', '')
    document.body.append(toast)
    const { unmount } = render(<Harness />)
    fireEvent.click(screen.getByText('Abrir A'))
    expect(toast.hasAttribute('inert')).toBe(false)
    fireEvent.click(screen.getByText('Cerrar A'))
    unmount()
    toast.remove()
  })
})

describe('el diálogo de confirmar (011)', () => {
  function Ask({ danger }: { danger: boolean }) {
    const { confirm } = useFeedback()
    const [answer, setAnswer] = useState<string>('')
    return (
      <>
        <button onClick={() => void confirm({ title: '¿Borrar la toma?', confirm: 'Borrar', danger }).then((v) => setAnswer(String(v)))}>Borrar algo</button>
        <output>{answer}</output>
      </>
    )
  }

  it('si borra, el foco empieza en la salida segura; Escape es «no» y el foco vuelve', async () => {
    const { unmount } = render(
      <FeedbackProvider>
        <Ask danger />
      </FeedbackProvider>,
    )
    const opener = screen.getByText('Borrar algo')
    opener.focus()
    fireEvent.click(opener)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' })), { timeout: 5000 })
    expect(isInert(opener)).toBe(true)
    act(() => void fireEvent.keyDown(window, { key: 'Escape' }))
    await waitFor(() => expect(document.querySelector('output')!.textContent).toBe('false'), { timeout: 5000 })
    expect(document.activeElement).toBe(opener)
    await waitFor(() => expect(document.querySelector('.dialog')).toBeNull(), { timeout: 5000 })
    unmount()
  })

  it('si no borra, el foco empieza en la acción', async () => {
    const { unmount } = render(
      <FeedbackProvider>
        <Ask danger={false} />
      </FeedbackProvider>,
    )
    fireEvent.click(screen.getByText('Borrar algo'))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Borrar' })), { timeout: 5000 })
    fireEvent.click(screen.getByRole('button', { name: 'Borrar' }))
    await waitFor(() => expect(document.querySelector('output')!.textContent).toBe('true'), { timeout: 5000 })
    await waitFor(() => expect(document.querySelector('.dialog')).toBeNull(), { timeout: 5000 })
    unmount()
  })
})
