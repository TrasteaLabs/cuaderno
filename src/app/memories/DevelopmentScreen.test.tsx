// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { DevelopmentScreen } from './DevelopmentScreen'
import { PLAY_BANDS } from '../../domain/play'

// El contenido real no trae ideas «orientativo» (todas tienen fuente de primer orden): para probar la etiqueta, la
// primera idea del tramo 0–2 se vuelve orientativa solo en este fichero.
vi.mock('../../content/play.json', async () => {
  const real = (await vi.importActual<{ default: { bands: { ideas: { strength: string }[] }[] } }>('../../content/play.json')).default
  const copy = structuredClone(real)
  copy.bands[0].ideas[0].strength = 'orientativo'
  return { default: copy }
})

const NOW = new Date('2026-11-24T10:00:00')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

const open = async (opts: Parameters<typeof testServices>[0]) => {
  const ctx = await testServices(opts)
  renderScreen(<DevelopmentScreen />, ctx)
  await screen.findByRole('heading', { level: 1, name: 'Su desarrollo' }, { timeout: 5000 })
  return ctx
}

describe('Su desarrollo: «Ideas para jugar» (H12)', () => {
  it('a 40 días: el bloque con las ideas del tramo 0–2, dentro de una guía general con fuentes', async () => {
    await open({ ageDays: 40 })
    const title = await screen.findByRole('heading', { level: 3, name: 'Ideas para jugar' }, { timeout: 5000 })
    const block = title.closest('aside')!
    expect(within(block).getByText('Guía general')).toBeTruthy()
    expect(within(block).getByText('Para su edad, de 0 a 2 meses. Ideas de las guías, no una lista que cumplir.')).toBeTruthy()
    // 015: tres a la vista; las demás, en «Más ideas», tal cual y en su orden.
    expect(within(block).getAllByRole('listitem')).toHaveLength(3)
    expect(within(block).getAllByRole('listitem')[1].textContent).toContain(PLAY_BANDS[0].ideas[1].text.slice(0, 30))
    fireEvent.click(within(block).getByRole('button', { name: /Más ideas/ }))
    const items = within(block).getAllByRole('listitem')
    expect(items).toHaveLength(PLAY_BANDS[0].ideas.length)
    expect(items.at(-1)!.textContent).toContain(PLAY_BANDS[0].ideas.at(-1)!.text.slice(0, 30))
    expect(within(block).getByRole('button', { name: /Fuentes · revisado el/ })).toBeTruthy()
  })

  it('una idea orientativa lleva «· orientativo» y las demás no', async () => {
    await open({ ageDays: 40 })
    const block = (await screen.findByRole('heading', { name: 'Ideas para jugar' }, { timeout: 5000 })).closest('aside')!
    expect(within(block).getAllByText(/· orientativo/)).toHaveLength(1)
  })

  it('va antes de «Al llegar a los…» en el documento', async () => {
    await open({ ageDays: 40 })
    const play = await screen.findByRole('heading', { name: 'Ideas para jugar' }, { timeout: 5000 })
    const next = screen.getByText(/Al llegar a los/i)
    expect(play.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('antes de nacer no sale', async () => {
    await open({ ageDays: -20, born: false })
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Ideas para jugar' })).toBeNull(), { timeout: 5000 })
  })

  it('a 37 meses no sale', async () => {
    await open({ ageDays: 37 * 31 })
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Ideas para jugar' })).toBeNull(), { timeout: 5000 })
  })
})
