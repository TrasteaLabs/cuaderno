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
    expect(await screen.findByText('6,40')).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Percentil' })).toBeNull()
    expect(document.querySelector('.gc-band-outer')).toBeNull()
    expect(document.querySelector('.gc-dot')).not.toBeNull()
    expect(screen.queryByText(/Percentiles 3 a 97/)).toBeNull()
    expect(screen.queryByText(/^P\d+$/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Indicarlo en la Ficha' }))
    expect(r.nav()).toBe('#/ficha')
    vi.useRealTimers()
  })

  it.each([
    [[3.2, 4.3], ['3', '3,25', '3,5', '3,75', '4', '4,25', '4,5']],
    [[3.2, 3.4], ['3,2', '3,25', '3,3', '3,35', '3,4']],
    [[5], ['4,8', '5', '5,2']],
    [[3.2, 3.32], ['3,2', '3,25', '3,3', '3,35']],
    [[3.2, 3.21], ['3,2', '3,25']],
  ])('sin sexo, el eje con sus decimales y sin repetir, y una sola medida se ve: %j (028)', async (weights, marks) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 60, sex: null })
    for (const [i, weightKg] of weights.entries()) {
      await ctx.services.store.create({ type: 'measurement', childId: ctx.child.id, date: addDays(ctx.child.data.birthDate, i * 30), time: null, data: { weightKg, lengthCm: null, headCm: null, position: 'lying' } })
    }
    renderScreen(<GrowthScreen />, ctx)
    await screen.findByRole('columnheader', { name: 'kg' })
    expect([...document.querySelectorAll('.gc-tick[text-anchor="end"]')].map((t) => t.textContent)).toEqual(marks)
    for (const d of document.querySelectorAll('.gc-dot')) expect(Number.isFinite(Number(d.getAttribute('cy')))).toBe(true)
    vi.useRealTimers()
  })

  it('con niño, percentiles de niños y bandas; con su guía', async () => {
    await withMeasures('m')
    expect(await screen.findByRole('columnheader', { name: 'Percentil' })).toBeInTheDocument()
    expect(document.querySelector('.gc-band-outer')).not.toBeNull()
    expect(screen.getByRole('button', { name: /^Cómo leer las curvas/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Indicarlo en la Ficha' })).toBeNull()
    vi.useRealTimers()
  })

  it('una niña (como el cuaderno que ya existe, con sex f) se ve como antes', async () => {
    await withMeasures('f')
    expect(await screen.findByRole('columnheader', { name: 'Percentil' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Cómo leer las curvas/ })).toBeInTheDocument()
    expect(screen.getByText(/Percentiles 3 a 97/)).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('explica por qué puede no coincidir con el pediatra, con sus fuentes (028)', async () => {
    await withMeasures('f')
    fireEvent.click(await screen.findByRole('button', { name: /^Cómo leer las curvas/ }))
    expect(screen.getByText(/bebés sanos de su edad y sexo/)).toBeInTheDocument()
    expect(screen.getByText('Si no coincide con el del pediatra')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Fuentes/ }))
    expect(screen.getByRole('link', { name: /Pediatría Integral/ })).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('cada medida se abre también con el teclado, desde su fecha (028)', async () => {
    const r = await withMeasures('f')
    const table = await screen.findByRole('table')
    const open = [...table.querySelectorAll('button')]
    expect(open).toHaveLength(2)
    fireEvent.click(open[0])
    expect(r.nav()).toMatch(/^#\/registro\/|^#\/entrada\/|^#\/e\//)
    vi.useRealTimers()
  })
})
