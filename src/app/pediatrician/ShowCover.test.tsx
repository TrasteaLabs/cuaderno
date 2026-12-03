// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleBack } from '../../ui/back'
import { ShowCover } from './ShowCover'

/**
 * 006 P7 (H20, diseño §19): «Enseñar». Una cubierta opaca con el resumen en letra grande, que se cierra con la cruz y con
 * atrás, y que mantiene la pantalla encendida mientras está abierta (`Screen.keepOn`, espiado).
 */

const keepOn = vi.hoisted(() => vi.fn(async (_on: boolean) => undefined))
vi.mock('../../native/screen', () => ({ Screen: { keepOn } }))

const TEXT = [
  'Vera · 8 meses y 9 días (nació el 3 mar de 2026)',
  'Para el pediatra · desde el 4 sep hasta el 12 nov de 2026',
  '',
  'Os traemos lo apuntado desde la revisión.',
  '(Redactado por IA y revisado por nosotros)',
  '',
  'Medidas',
  '- Peso: 8,14 kg (11 nov · percentil 38); +0,62 kg desde el 4 sep (7,52 kg)',
  '  Percentiles de la OMS.',
  '',
  'Dudas',
  '- ¿Cuándo se puede dar el huevo entero?',
  '',
  'Hecho con Cuaderno desde el móvil de la familia.',
].join('\n')

beforeEach(() => keepOn.mockClear())
afterEach(() => vi.restoreAllMocks())

describe('ShowCover («Enseñar»)', () => {
  it('enseña el resumen a pantalla completa: nombre, periodo, el párrafo con su marca y los apartados', () => {
    render(<ShowCover text={TEXT} onClose={() => undefined} />)
    const dlg = screen.getByRole('dialog', { name: 'Para el pediatra, a pantalla completa' })
    expect(dlg).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('heading', { level: 2, name: 'Vera · 8 meses y 9 días (nació el 3 mar de 2026)' })).toBeInTheDocument()
    expect(screen.getByText('Para el pediatra · desde el 4 sep hasta el 12 nov de 2026')).toBeInTheDocument()
    expect(screen.getByText('Os traemos lo apuntado desde la revisión.')).toBeInTheDocument()
    expect(screen.getByText('Redactado por IA y revisado por nosotros')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Medidas', 'Dudas'])
    // Las cifras, en su peso (600): cada una en su <b>.
    expect([...dlg.querySelectorAll('b')].map((b) => b.textContent)).toEqual(expect.arrayContaining(['8,14 kg', '+0,62 kg', '7,52 kg']))
    expect(screen.getByText('¿Cuándo se puede dar el huevo entero?')).toBeInTheDocument()
  })

  it('al abrir, la pantalla se queda encendida; al cerrar con la cruz, se suelta', async () => {
    const onClose = vi.fn()
    const { unmount } = render(<ShowCover text={TEXT} onClose={onClose} />)
    expect(keepOn).toHaveBeenCalledWith(true)
    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    unmount()
    expect(keepOn).toHaveBeenLastCalledWith(false)
  })

  it('lo de detrás queda inerte mientras está abierta', () => {
    const behind = document.createElement('main')
    document.body.appendChild(behind)
    const { unmount } = render(<ShowCover text={TEXT} onClose={() => undefined} />)
    expect(behind).toHaveAttribute('inert')
    expect(screen.getByRole('dialog')).not.toHaveAttribute('inert')
    unmount()
    expect(behind).not.toHaveAttribute('inert')
    behind.remove()
  })

  it('se cierra con atrás', async () => {
    const onClose = vi.fn()
    render(<ShowCover text={TEXT} onClose={onClose} />)
    act(() => {
      expect(handleBack()).toBe(true)
    })
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })
})
