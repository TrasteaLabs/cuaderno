// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ConsultationsScreen } from './ConsultationsScreen'
import { renderScreen, testServices } from '../../test/render'

describe('Consultas', () => {
  it('sin ninguna, dice dónde empieza su historial y ofrece apuntar una visita', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const r = renderScreen(<ConsultationsScreen />, ctx)
    expect(await screen.findByText('Su historial empieza aquí')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apuntar una visita' }))
    expect(r.nav()).toBe('#/nuevo/health')
    expect(screen.getByRole('button', { name: 'Apuntar una visita al médico' })).toBeInTheDocument()
  })
})
