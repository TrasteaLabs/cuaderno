// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GrowthScreen } from './GrowthScreen'
import { renderScreen, testServices } from '../../test/render'
import { addDays, today } from '../../domain/dates'

// jsdom no trae ResizeObserver (la gráfica lo usa para su ancho): uno que no hace nada.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

async function withMeasures(sex: 'f' | 'm' | null) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-03T10:00:00'))
  const ctx = await testServices({ ageDays: 120, sex })
  const birth = ctx.child.data.birthDate
  await ctx.services.store.create({ type: 'measurement', childId: ctx.child.id, date: birth, time: null, data: { weightKg: 3.3, lengthCm: 50, headCm: 34.5, position: 'lying' } })
  await ctx.services.store.create({ type: 'measurement', childId: ctx.child.id, date: addDays(today(), -2), time: null, data: { weightKg: 6.4, lengthCm: 62, headCm: 41, position: 'lying' } })
  return renderScreen(<GrowthScreen />, ctx)
}

describe('Crecimiento según el sexo (016)', () => {
  it('sin sexo, sus medidas sin percentiles ni bandas, y una línea que lleva a la Ficha', async () => {
    const r = await withMeasures(null)
    expect(await screen.findByText('6,4')).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Percentil' })).toBeNull()
    expect(document.querySelector('.gc-band-outer')).toBeNull()
    expect(document.querySelector('.gc-dot')).not.toBeNull()
    expect(screen.queryByText(/Referencia OMS/)).toBeNull()
    expect(screen.queryByText(/^p\d+$/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Decid en la Ficha si es niña o niño' }))
    expect(r.nav()).toBe('#/ficha')
    vi.useRealTimers()
  })

  it('con niño, percentiles de niños y bandas; con su guía', async () => {
    await withMeasures('m')
    expect(await screen.findByRole('columnheader', { name: 'Percentil' })).toBeInTheDocument()
    expect(document.querySelector('.gc-band-outer')).not.toBeNull()
    expect(screen.getByText(/bebés sanos de su edad y sexo/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Decid en la Ficha si es niña o niño' })).toBeNull()
    vi.useRealTimers()
  })

  it('una niña (como el cuaderno que ya existe, con sex f) se ve como antes', async () => {
    await withMeasures('f')
    expect(await screen.findByRole('columnheader', { name: 'Percentil' })).toBeInTheDocument()
    expect(screen.getByText(/bebés sanos de su edad y sexo/)).toBeInTheDocument()
    expect(screen.getByText(/Referencia OMS/)).toBeInTheDocument()
    vi.useRealTimers()
  })
})
