// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CalendarScreen } from './CalendarScreen'
import { renderScreen, testServices } from '../../test/render'

const WAIT = { timeout: 5000 }
const heading = () => document.querySelector('.cal-day h2')?.textContent
/** Vuelve a la app a la mañana siguiente. */
const nextMorning = () => {
  vi.setSystemTime(new Date('2026-04-01T08:00:00'))
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
}

describe('El calendario abierto de un día para otro', { timeout: 20_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-03-31T22:00:00'))
  })

  it('«Hoy» pasa al día nuevo, y la cita se apunta en él', async () => {
    const r = renderScreen(<CalendarScreen />, await testServices({ ageDays: 200 }))
    expect(heading()).toMatch(/^Hoy, 31 de marzo/)
    nextMorning()
    await waitFor(() => expect(heading()).toMatch(/^Hoy, 1 de abril/), WAIT)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Abril 2026')
    fireEvent.click(screen.getByRole('button', { name: /Apuntar una cita hoy/ }))
    await waitFor(() => expect(r.nav()).toContain('date=2026-04-01'), WAIT)
  })

  it('si se miraba otro día, se queda en él', async () => {
    renderScreen(<CalendarScreen />, await testServices({ ageDays: 200 }))
    fireEvent.click(screen.getByRole('button', { name: /^domingo 15/ }))
    nextMorning()
    await waitFor(() => expect(document.querySelector('.cal__day.is-today')).toBeNull(), WAIT)
    expect(heading()).toMatch(/^Domingo, 15 de marzo/)
  })
})
