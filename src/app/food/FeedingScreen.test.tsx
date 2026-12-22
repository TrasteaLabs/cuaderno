// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addDays, today } from '../../domain/dates'
import { renderScreen, testServices } from '../../test/render'
import { FeedingScreen } from './FeedingScreen'

describe('Buscar en Alimentación', { timeout: 15_000 }, () => {
  it('encuentra también un alimento propio ya probado y lleva a su último registro', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-20T12:00:00'))
    const ctx = await testServices({ ageDays: 250 })
    const { store } = ctx.services
    const own = await store.create({ type: 'food', data: { name: 'Membrillo casero', group: 'otros', allergen: null } })
    const tried = (days: number, reaction: 'ninguna' | 'algo') =>
      store.create({ type: 'food_try', childId: ctx.child.id, date: addDays(today(), -days), time: '13:00', data: { foodId: own.id, foodName: 'Membrillo casero', reaction, files: [] } })
    await tried(8, 'algo')
    const last = await tried(2, 'ninguna')
    const r = renderScreen(<FeedingScreen />, ctx)
    await screen.findByRole('tab', { name: 'Probados · 1' })
    fireEvent.change(screen.getByLabelText('Buscar un alimento'), { target: { value: 'membrillo' } })
    const row = await screen.findByRole('button', { name: /Membrillo casero/ })
    expect(row).toHaveTextContent('El 12 ene notasteis algo · después, 1 vez sin reacción')
    expect(screen.queryByText(/Ningún alimento/)).toBeNull()
    fireEvent.click(row)
    expect(r.nav()).toBe(`#/registro/${last.id}`)
  })
})
