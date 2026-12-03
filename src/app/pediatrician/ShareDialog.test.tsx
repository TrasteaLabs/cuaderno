// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackProvider } from '../../ui/feedback'
import { ShareButton } from './ShareDialog'

/**
 * 006 P7 (H20, diseño §20, D32): «Compartir» pasa cada vez por el diálogo que dice que sale sin cifrar; «Ahora no» no
 * comparte; «Compartir» manda el texto por el menú del sistema (`Share.share`, espiado) y, sin él, lo copia y lo dice.
 */

const native = vi.hoisted(() => ({ on: true }))
const share = vi.hoisted(() => vi.fn(async (_o: { text: string }) => ({ activityType: '' })))
vi.mock('@capacitor/core', async (orig) => {
  const real = await orig<typeof import('@capacitor/core')>()
  return { ...real, Capacitor: { ...real.Capacitor, isNativePlatform: () => native.on } }
})
vi.mock('@capacitor/share', () => ({ Share: { share } }))

const TEXT = 'Vera · 8 meses\n\nHecho con Cuaderno desde el móvil de la familia.'

function mount() {
  return render(
    <FeedbackProvider>
      <ShareButton getText={() => TEXT} />
    </FeedbackProvider>,
  )
}

beforeEach(() => {
  native.on = true
  share.mockClear()
})
afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'share')
})

const dialog = () => screen.findByRole('alertdialog', { name: 'Compartir como texto' })

describe('Compartir', () => {
  it('sale el diálogo cada vez, con lo que pasa al compartir', async () => {
    mount()
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
      const d = await dialog()
      expect(d).toHaveTextContent('Sale sin cifrar, a la app que elijáis. Sin fotos ni Ficha.')
      fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    }
  })

  it('«Ahora no» no comparte', async () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    await dialog()
    fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(share).not.toHaveBeenCalled()
  })

  it('«Compartir» abre el menú del sistema con el texto', async () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    const d = await dialog()
    fireEvent.click(d.querySelector('.btn--primary')!)
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1))
    expect(share.mock.calls[0][0]).toMatchObject({ text: TEXT })
  })

  it('en la web sin menú de compartir, lo copia y lo dice', async () => {
    native.on = false
    const write = vi.fn(async (_t: string) => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true })
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    fireEvent.click((await dialog()).querySelector('.btn--primary')!)
    await waitFor(() => expect(write).toHaveBeenCalledWith(TEXT))
    expect(share).not.toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent('Copiado: pegadlo donde queráis mandarlo.')
  })

  it('si el menú falla (Safari sin el gesto, el plugin sin descargar), lo copia y lo dice; cerrarlo sin elegir no copia', async () => {
    const write = vi.fn(async (_t: string) => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true })
    share.mockRejectedValueOnce(new Error('Share canceled'))
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    fireEvent.click((await dialog()).querySelector('.btn--primary')!)
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(write).not.toHaveBeenCalled()
    native.on = false
    Object.defineProperty(navigator, 'share', { value: vi.fn(async () => Promise.reject(new DOMException('Sin gesto', 'NotAllowedError'))), configurable: true })
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    fireEvent.click((await dialog()).querySelector('.btn--primary')!)
    await waitFor(() => expect(write).toHaveBeenCalledWith(TEXT))
    expect(await screen.findByRole('status')).toHaveTextContent('Copiado: pegadlo donde queráis mandarlo.')
  })

  it('en la web con menú de compartir, usa el del navegador', async () => {
    native.on = false
    const webShare = vi.fn(async (_d: ShareData) => undefined)
    Object.defineProperty(navigator, 'share', { value: webShare, configurable: true })
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    fireEvent.click((await dialog()).querySelector('.btn--primary')!)
    await waitFor(() => expect(webShare).toHaveBeenCalledWith({ text: TEXT }))
    expect(share).not.toHaveBeenCalled()
  })
})
