// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react'
import { Activity, useState, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useNow, useToday } from './clock'

function Tab({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true)
  return (
    <>
      <button onClick={() => setVisible((v) => !v)}>cambiar</button>
      <Activity mode={visible ? 'visible' : 'hidden'}>{children}</Activity>
    </>
  )
}
function Day() {
  return <p>día {useToday()}</p>
}
function Clock() {
  const now = useNow()
  return <p>hora {String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')}</p>
}

describe('La hora y el día de una pestaña oculta', () => {
  it('al volver a una pestaña al día siguiente, el día ya es el de hoy (no el de cuando se ocultó)', async () => {
    vi.setSystemTime(new Date('2027-01-03T23:58:00'))
    render(
      <Tab>
        <Day />
      </Tab>,
    )
    expect(screen.getByText('día 2027-01-03')).toBeInTheDocument()
    act(() => screen.getByRole('button', { name: 'cambiar' }).click())
    vi.setSystemTime(new Date('2027-01-04T08:00:00'))
    act(() => screen.getByRole('button', { name: 'cambiar' }).click())
    await waitFor(() => expect(screen.getByText('día 2027-01-04')).toBeInTheDocument())
  })

  it('y al volver la app (visibilitychange), también', async () => {
    vi.setSystemTime(new Date('2027-01-03T23:58:00'))
    render(<Day />)
    vi.setSystemTime(new Date('2027-01-04T08:00:00'))
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(screen.getByText('día 2027-01-04')).toBeInTheDocument())
  })

  it('la hora no espera al siguiente tic al volver a enseñarse', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    render(
      <Tab>
        <Clock />
      </Tab>,
    )
    expect(screen.getByText('hora 10:00')).toBeInTheDocument()
    act(() => screen.getByRole('button', { name: 'cambiar' }).click())
    vi.setSystemTime(new Date('2027-01-03T10:20:00'))
    act(() => screen.getByRole('button', { name: 'cambiar' }).click())
    await waitFor(() => expect(screen.getByText('hora 10:20')).toBeInTheDocument())
  })
})
