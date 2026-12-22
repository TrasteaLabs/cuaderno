// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfileScreen } from './ProfileScreen'
import { renderScreen, testServices } from '../../test/render'
import { addDays, today } from '../../domain/dates'

describe('Perfil', () => {
  it('nacido, no guarda una fecha de nacimiento futura', async () => {
    const ctx = await testServices()
    renderScreen(<ProfileScreen />, ctx)
    const date = screen.getByLabelText('Fecha de nacimiento')
    expect(date).toHaveAttribute('max', today())
    fireEvent.change(date, { target: { value: addDays(today(), 1) } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Esa fecha aún no ha llegado')).toBeInTheDocument()
    expect((await ctx.services.store.get<'child'>(ctx.child.id))!.data.birthDate).toBe(ctx.child.data.birthDate)
  })
})
