// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { shortOrg } from './ageGuide'
import { SleepScreen } from './SleepScreen'
import { useSleepSheet, type SleepStep } from './SleepSheet'
import { SleepTodayScreen } from './SleepTodayScreen'
import { TimeNudge } from './TimeNudge'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-03-20T12:00:00'))
})
afterEach(() => vi.useRealTimers())

function Opener({ step }: { step: SleepStep }) {
  const sheet = useSleepSheet()
  return <button onClick={() => sheet.open(step)}>Abrir</button>
}

const nap = async (ctx: Awaited<ReturnType<typeof testServices>>, date: string, from: string, to: string) =>
  ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date, time: from, data: { start: new Date(`${date}T${from}`).toISOString(), end: new Date(`${date}T${to}`).toISOString(), kind: 'siesta', wakes: [] } })

describe('La hoja del sueño al corregir', () => {
  it('«Se despertó» de un sueño terminado abre con su hora, y guardar sin tocar no la cambia', async () => {
    const ctx = await testServices({ ageDays: 120 })
    const entry = await nap(ctx, '2027-03-20', '08:40', '09:23')
    renderScreen(<Opener step={{ step: 'end', id: entry.id }} />, ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(await screen.findByRole('dialog', { name: 'Corregir cuándo se despertó' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton').querySelector('.nudge__clock')).toHaveTextContent('09:23')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), { timeout: 5000 })
    expect((await ctx.services.store.get<'sleep'>(entry.id))!.data.end).toBe(new Date('2027-03-20T09:23').toISOString())
  })
})

describe('Sueño de hoy y Tendencias', () => {
  it('un día pasado sin nada apuntado lo dice, sin ceros', async () => {
    const ctx = await testServices({ ageDays: 120 })
    renderScreen(<SleepTodayScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver el día' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Viernes 19/ }))
    fireEvent.click(screen.getByRole('tab', { name: 'El resumen del día' }))
    expect(await screen.findByText('Nada apuntado')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('Todo el sueño')
  })

  it('con sueño de hace más de 9 semanas no dice que no haya ninguno', async () => {
    const ctx = await testServices({ ageDays: 200 })
    await nap(ctx, '2026-12-01', '10:00', '11:00')
    renderScreen(<SleepScreen />, ctx)
    expect(await screen.findByText('Sin sueños apuntados en las últimas 9 semanas')).toBeInTheDocument()
  })

  it('la sigla de quien publica la guía', () => {
    expect(shortOrg('AAP – HealthyChildren.org')).toBe('AAP')
    expect(shortOrg('OMS / WHO')).toBe('OMS')
    expect(shortOrg('National Sleep Foundation (EE. UU.)')).toBe('NSF')
  })

  it('a dos días o más, la hora dice el día en corto', () => {
    render(<TimeNudge value={new Date('2027-03-18T10:00:00')} max={new Date('2027-03-20T12:00:00')} onChange={() => undefined} />)
    expect(document.querySelector('.nudge__day')).toHaveTextContent('18 mar')
  })
})
