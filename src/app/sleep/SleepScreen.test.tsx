// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { addDays } from '../../domain/dates'
import type { SleepWake } from '../../domain/types'
import { SleepScreen } from './SleepScreen'

/** Sueño (D115): una pantalla con Día, Semana y Evolución, y el mismo control de fechas en las tres. */

const TODAY = '2027-03-20'
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T12:00:00`))
})
afterEach(() => vi.useRealTimers())

type Ctx = Awaited<ReturnType<typeof testServices>>
const iso = (date: string, hm: string) => new Date(`${date}T${hm}`).toISOString()
const sleep = (ctx: Ctx, from: [string, string], to: [string, string] | null, kind: 'siesta' | 'noche', wakes: SleepWake[] = []) =>
  ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: from[0], time: from[1], data: { start: iso(...from), end: to && iso(...to), kind, wakes } })

/** Los `n` días que acaban ayer: noche de 20:00 a 07:00 y dos siestas (45 min y 1 h 30). 13 h 15 al día. */
async function days(ctx: Ctx, n: number) {
  await sleep(ctx, [addDays(TODAY, -n - 1), '20:00'], [addDays(TODAY, -n), '07:00'], 'noche')
  for (let i = n; i > 0; i--) {
    const d = addDays(TODAY, -i)
    await sleep(ctx, [d, '09:00'], [d, '09:45'], 'siesta')
    await sleep(ctx, [d, '13:00'], [d, '14:30'], 'siesta')
    await sleep(ctx, [d, '20:00'], [addDays(d, 1), '07:00'], 'noche')
  }
}
const period = () => document.querySelector('.sleep-period__label')!.textContent
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))

describe('Sueño: Día', () => {
  it('el de ahora, con sus botones y lo apuntado; las flechas van a los demás y «Volver a hoy» vuelve', async () => {
    const ctx = await testServices({ ageDays: 120 })
    await days(ctx, 3)
    await sleep(ctx, [TODAY, '09:00'], [TODAY, '09:45'], 'siesta')
    renderScreen(<SleepScreen />, ctx)
    expect(await screen.findByRole('button', { name: 'Se ha dormido' })).toBeInTheDocument()
    expect(period()).toBe('Hoy, 20 mar')
    expect(screen.getByText('Lleva sin dormir')).toBeInTheDocument()
    expect(screen.getByText('2 h 15')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Día siguiente' })).toBeDisabled()
    expect(document.querySelector('.sleep-rows')).toHaveTextContent('Primera siesta45 min09:00–09:45')
    expect(document.querySelector('.sleep-rows')).toHaveTextContent('Se levantó07:00')

    fireEvent.click(screen.getByRole('button', { name: 'Día anterior' }))
    expect(await screen.findByText('noche y siestas')).toBeInTheDocument()
    expect(period()).toBe('Ayer, 19 mar')
    expect(screen.getByText('13 h 15')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Se ha dormido' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Volver a hoy' }))
    expect(await screen.findByRole('button', { name: 'Se ha dormido' })).toBeInTheDocument()
  })

  it('deslizar a los lados hace lo mismo que las flechas', async () => {
    const ctx = await testServices({ ageDays: 120 })
    await days(ctx, 3)
    renderScreen(<SleepScreen />, ctx)
    await screen.findByRole('button', { name: 'Se ha dormido' })
    const swipe = (from: number, to: number) => {
      const panel = document.querySelector('.sleep-panel')!
      fireEvent.touchStart(panel, { touches: [{ clientX: from, clientY: 100 }] })
      fireEvent.touchEnd(panel, { changedTouches: [{ clientX: to, clientY: 110 }] })
    }
    swipe(80, 260)
    await waitFor(() => expect(period()).toMatch(/^Ayer/))
    swipe(260, 80)
    await waitFor(() => expect(period()).toMatch(/^Hoy/))
    // Más allá de ahora no hay nada.
    swipe(260, 80)
    expect(period()).toMatch(/^Hoy/)
  })

  it('un día sin nada apuntado lo dice una vez, sin ceros ni lista', async () => {
    const ctx = await testServices({ ageDays: 120 })
    renderScreen(<SleepScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: 'Día anterior' }))
    expect(await screen.findByRole('button', { name: 'Volver a hoy' })).toBeInTheDocument()
    expect(screen.getAllByText('Nada apuntado')).toHaveLength(1)
    expect(document.querySelector('.sleep-rows')).toBeNull()
    expect(document.querySelector('.sleep-sums')).toBeNull()
  })

  it('el mismo sueño apuntado dos veces sale en la lista con «Revisad este sueño»', async () => {
    const ctx = await testServices({ ageDays: 120 })
    await days(ctx, 1)
    await sleep(ctx, [TODAY, '09:00'], [TODAY, '10:00'], 'siesta')
    await sleep(ctx, [TODAY, '09:05'], [TODAY, '09:55'], 'siesta')
    renderScreen(<SleepScreen />, ctx)
    expect(await screen.findAllByText(/Revisad este sueño, se solapa con otro/)).toHaveLength(2)
  })

  it('«Se levantó» y los trozos de un sueño partido abren su registro', async () => {
    const ctx = await testServices({ ageDays: 120 })
    // La noche se dejó abierta al levantarse a las 07:00, y se siguió con «Se ha dormido» a las 10:00.
    await sleep(ctx, ['2027-03-19', '20:00'], [TODAY, '11:00'], 'noche', [{ start: iso(TODAY, '07:00'), end: iso(TODAY, '10:00') }])
    renderScreen(<SleepScreen />, ctx)
    const rows = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.sleep-rows')
      expect(el).not.toBeNull()
      return el!
    })
    expect(rows).toHaveTextContent('Primera siesta1 h10:00–11:00')
    fireEvent.click(within(rows).getByText('Primera siesta'))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Se durmió20:00')
    expect(dialog).toHaveTextContent('Despertar07:00–10:00')
  })
})

describe('Sueño: el día que nace', () => {
  it('ni la noche de la víspera ni una semana al revés', async () => {
    const ctx = await testServices({ ageDays: 0 })
    vi.setSystemTime(new Date(`${TODAY}T03:00:00`))
    renderScreen(<SleepScreen />, ctx)
    await waitFor(() => expect(period()).toBe('Hoy, 20 mar'))
    tab('Semana')
    await waitFor(() => expect(period()).toBe('20 mar'))
  })
})

describe('Sueño: Semana', () => {
  it('los siete últimos días enteros, su media, cada día y lo habitual; tocar un día lo abre', async () => {
    const ctx = await testServices({ ageDays: 120 })
    await days(ctx, 9)
    const r = renderScreen(<SleepScreen />, ctx)
    await screen.findByRole('button', { name: 'Se ha dormido' })
    tab('Semana')
    expect(await screen.findByText('de sueño al día')).toBeInTheDocument()
    expect(period()).toBe('13–19 mar')
    expect(document.querySelector('.sleep-card__head')).toHaveTextContent('13 h 15')
    expect(document.querySelectorAll('.sleep-week__day')).toHaveLength(7)
    const usual = screen.getByText('Siestas al día').parentElement!
    expect(usual).toHaveTextContent('Siestas al día2')
    // Sin despertares apuntados no se sabe si no hubo.
    expect(screen.queryByText('Despertares por noche')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /15 mar.*Ver el día/ }))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Día' })).toHaveAttribute('aria-selected', 'true'))
    expect(period()).toMatch(/15 mar/)
    // El día tocado ya no está: el foco va a las fechas, no se pierde.
    await waitFor(() => expect(document.activeElement).toBe(document.querySelector('.sleep-period__label')))
    r.unmount()
  })

  it('con un día a medias, la media y sus partes salen de los mismos días, igual que en Evolución', async () => {
    const ctx = await testServices({ ageDays: 200 })
    await days(ctx, 15)
    // Una noche sin apuntar: ese día no está entero, y sus siestas no cuentan en el reparto.
    const nights = await ctx.services.store.list<'sleep'>({ types: ['sleep'], childId: ctx.child.id, from: '2027-03-16', to: '2027-03-16' })
    await ctx.services.store.remove(nights.find((s) => s.data.kind === 'noche')!.id)
    await sleep(ctx, ['2027-03-16', '16:00'], ['2027-03-16', '18:00'], 'siesta')
    renderScreen(<SleepScreen />, ctx)
    await screen.findByRole('button', { name: 'Se ha dormido' })
    tab('Semana')
    expect(await screen.findByText('de sueño al día')).toBeInTheDocument()
    const card = document.querySelector('.sleep-card')!
    expect(card).toHaveTextContent('13 h 15')
    expect(card).toHaveTextContent('11 h de noche')
    expect(card).toHaveTextContent('2 h 15 de siestas')
    expect(screen.getByText('— Falta algo por apuntar')).toBeInTheDocument()
    tab('Evolución')
    const chart = await screen.findByRole('img', { name: /^Duerme al día/ })
    expect(chart.getAttribute('aria-label')).toMatch(/13 mar, 13 h 15, 11 h de noche y 2 h 15 de siestas$/)
  })

  it('con menos de tres días enteros dice cuántos hacen falta, sin media', async () => {
    const ctx = await testServices({ ageDays: 120 })
    await days(ctx, 2)
    renderScreen(<SleepScreen />, ctx)
    await screen.findByRole('button', { name: 'Se ha dormido' })
    tab('Semana')
    expect(await screen.findByText('Aún sin media')).toBeInTheDocument()
    expect(screen.getByText(/Saldrá con 3 días enteros/)).toBeInTheDocument()
    expect(screen.queryByText('de sueño al día')).toBeNull()
  })

  it('sin nada esos días lo dice, y las de antes siguen a una flecha', async () => {
    const ctx = await testServices({ ageDays: 200 })
    for (const d of ['2027-03-08', '2027-03-09', '2027-03-10']) await sleep(ctx, [d, '10:00'], [d, '11:00'], 'siesta')
    renderScreen(<SleepScreen />, ctx)
    await screen.findByRole('tab', { name: 'Semana' })
    tab('Semana')
    expect(await screen.findByText('Nada apuntado, 13–19 mar')).toBeInTheDocument()
    // El de la cabecera y el del vacío.
    expect(screen.getAllByRole('button', { name: 'Apuntar un sueño pasado' })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Semana anterior' }))
    await waitFor(() => expect(document.querySelectorAll('.sleep-week__day')).toHaveLength(7))
  })
})

describe('Sueño: Evolución', () => {
  it('una barra por semana con su media, desde la primera con datos', async () => {
    const ctx = await testServices({ ageDays: 200 })
    await days(ctx, 21)
    renderScreen(<SleepScreen />, ctx)
    await screen.findByRole('button', { name: 'Se ha dormido' })
    tab('Evolución')
    const chart = await screen.findByRole('img', { name: /^Duerme al día, por semanas/ })
    expect(chart.querySelectorAll('.sleep-bars__bar')).toHaveLength(3)
    expect(chart.getAttribute('aria-label')).toContain('13 h 15')
    expect(screen.getByText('Aguanta sin dormir')).toBeInTheDocument()
    // Ni despertares ni tomas apuntados: sus gráficas no salen.
    expect(screen.queryByText('Despertares por noche')).toBeNull()
    expect(screen.queryByText('Tomas por noche')).toBeNull()
  })

  it('con una sola semana no hay con qué comparar, y lo dice', async () => {
    const ctx = await testServices({ ageDays: 120 })
    await days(ctx, 5)
    renderScreen(<SleepScreen />, ctx)
    await screen.findByRole('button', { name: 'Se ha dormido' })
    tab('Evolución')
    expect(await screen.findByText('Aún no hay con qué comparar')).toBeInTheDocument()
    // Hacia atrás no hay nada que esperar: lo dice y vuelve.
    fireEvent.click(screen.getByRole('button', { name: 'Ocho semanas antes' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Volver a las últimas' }))
    expect(await screen.findByText('Aún no hay con qué comparar')).toBeInTheDocument()
  })
})
