// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AlbumScreen } from './AlbumScreen'
import { AlbumsScreen } from './AlbumsScreen'
import { renderScreen, testServices } from '../../test/render'

// 014: con el móvil cargado, el inventario de transiciones vio entrar un álbum vacío mientras leía.
describe('Los álbumes mientras se leen (014)', { timeout: 15000 }, () => {
  it('Álbumes entra con la forma de sus filas y después enseña los recomendados', async () => {
    const ctx = await testServices({ ageDays: 120 })
    renderScreen(<AlbumsScreen />, ctx)
    expect(screen.getByLabelText('Llegando')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByRole('heading', { name: 'Recomendados' }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByLabelText('Llegando')).toBeNull()
  })

  it('un álbum entra con la forma de su título y su primera página, no vacío; si ya no existe, lo dice', async () => {
    const ctx = await testServices({ ageDays: 120 })
    renderScreen(<AlbumScreen />, ctx, { params: { rec: 'no-existe' } })
    expect(screen.getByLabelText('Llegando')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByText('Este álbum ya no existe', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByLabelText('Llegando')).toBeNull()
  })
})
