// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import type { Entry, MedicationData } from '../../domain/types'
import { EditorScreen } from '../editor/EditorScreen'
import { HoyScreen } from '../hoy/HoyScreen'
import { EntryScreen } from '../screens/EntryScreen'
import { MedicationsScreen } from './MedicationsScreen'

/**
 * La medicina de principio a fin, como la usa la familia: apuntarla, darla, corregir la pauta, dejarla y volver a
 * empezar. Lo que no puede pasar es que pida otra vez una toma ya dada.
 */

const WAIT = { timeout: 5000 }
type Ctx = Awaited<ReturnType<typeof testServices>>
const at = (s: string) => vi.setSystemTime(new Date(s))

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

async function setup(now: string, date: string, time: string | null, data: Partial<MedicationData>, visit = false) {
  at(now)
  const ctx = await testServices({ ageDays: 70 })
  const { store } = ctx.services
  const parent = visit ? await store.create({ type: 'health', childId: ctx.child.id, date, time: '09:00', data: { kind: 'enfermedad', title: 'Otitis', text: '', files: [] } }) : null
  const med = await store.create({ type: 'medication', childId: ctx.child.id, parentId: parent?.id ?? null, date, time, data: { name: 'Amoxicilina', dose: '2 ml', everyHours: 8, days: 7, endDate: null, ...data } })
  return { ctx, med, visit: parent }
}

const row = () => document.querySelector('.med-now')
const get = async (ctx: Ctx, med: Entry) => (await ctx.services.store.get<'medication'>(med.id))!
const doses = (ctx: Ctx) => ctx.services.store.list<'dose'>({ types: ['dose'], order: 'asc' })

/** «Dada» en Hoy; con `sheet`, la opción de la hoja. */
async function give(ctx: Ctx, sheet?: RegExp) {
  const before = (await doses(ctx)).length
  renderScreen(<HoyScreen />, ctx)
  fireEvent.click(await screen.findByRole('button', { name: /Apuntar una toma/ }, WAIT))
  if (sheet) fireEvent.click(await screen.findByText(sheet, undefined, WAIT))
  await waitFor(async () => expect(await doses(ctx)).toHaveLength(before + 1), WAIT)
  cleanup()
}

/** Editar en su formulario. */
async function edit(ctx: Ctx, id: string, changes: () => void) {
  const before = (await ctx.services.store.get(id))!.hlc
  renderScreen(<EditorScreen />, ctx, { params: { id } })
  await screen.findByLabelText('Medicina', undefined, WAIT)
  changes()
  fireEvent.click(document.querySelector<HTMLButtonElement>('.topbar__save')!)
  await waitFor(async () => expect((await ctx.services.store.get(id))!.hlc).not.toBe(before), WAIT)
  cleanup()
}
const setTime = (value: string) => () => fireEvent.change(screen.getByLabelText('A las'), { target: { value } })

async function expectHoy(ctx: Ctx, text: RegExp | null) {
  renderScreen(<HoyScreen />, ctx)
  await waitFor(() => expect(document.querySelector('.hoy__body')).not.toHaveAttribute('aria-busy'), WAIT)
  if (text) await waitFor(() => expect(row()).toHaveTextContent(text), WAIT)
  else expect(row()).toBeNull()
  cleanup()
}

describe('Corregir la pauta con tomas ya dadas', { timeout: 30_000 }, () => {
  it('poner la hora a la que se dio no vuelve a pedir esa toma', async () => {
    const { ctx, med } = await setup('2026-12-22T16:10', '2026-12-22', '17:00', {})
    at('2026-12-22T16:50')
    await give(ctx)
    await edit(ctx, med.id, setTime('16:50'))
    at('2026-12-22T16:58')
    await expectHoy(ctx, /Dada a las 16:50 · la siguiente, mañana a las 00:50/)
  })

  it('tampoco si la hora nueva es algo más tarde', async () => {
    const { ctx, med } = await setup('2026-12-22T16:10', '2026-12-22', '17:00', {})
    at('2026-12-22T17:00')
    await give(ctx)
    await edit(ctx, med.id, setTime('17:30'))
    at('2026-12-22T17:10')
    await expectHoy(ctx, /Dada a las 17:00 · la siguiente, mañana a la 01:30/)
  })

  it('con el horario ya movido, la hora corregida no se corre dos veces', async () => {
    const { ctx, med } = await setup('2026-12-22T09:10', '2026-12-22', '10:00', {})
    at('2026-12-22T11:00')
    await give(ctx, /Se la acabo de dar/)
    await edit(ctx, med.id, setTime('11:00'))
    at('2026-12-22T11:10')
    await expectHoy(ctx, /Dada a las 11:00 · la siguiente, a las 19:00/)
  })

  it('una hora anterior no adelanta la siguiente toma', async () => {
    const { ctx, med } = await setup('2026-12-22T09:10', '2026-12-22', '17:00', {})
    at('2026-12-22T17:00')
    await give(ctx)
    await edit(ctx, med.id, setTime('15:00'))
    await expectHoy(ctx, /Dada a las 17:00 · la siguiente, mañana a la 01:00/)
  })

  it('en una de una vez al día, la hora nueva vale ya al día siguiente', async () => {
    const { ctx, med } = await setup('2026-12-22T09:10', '2026-12-22', '10:00', { everyHours: 24 })
    at('2026-12-22T10:00')
    await give(ctx)
    await edit(ctx, med.id, setTime('08:00'))
    await expectHoy(ctx, /Dada a las 10:00 · la siguiente, mañana a las 08:00/)
  })

  it.each([['21:00', '09:00', /mañana a las 09:00/], ['10:00', '06:00', /mañana a las 06:00/], ['10:00', '20:00', /mañana a las 20:00/]])('una de una vez al día pasada de las %s a las %s sigue a la hora nueva', async (from, to, text) => {
    const { ctx, med } = await setup('2026-12-22T05:00', '2026-12-22', from, { everyHours: 24, days: null })
    at(`2026-12-22T${from}`)
    await give(ctx)
    at('2026-12-22T21:05')
    await edit(ctx, med.id, setTime(to))
    await expectHoy(ctx, text)
    at('2026-12-26T00:30')
    await expectHoy(ctx, new RegExp(`a las ${to}`))
  })

  it('con una última toma de hace días, la hora corregida manda', async () => {
    const { ctx, med } = await setup('2026-12-18T09:10', '2026-12-18', '17:00', {})
    at('2026-12-18T17:00')
    await give(ctx)
    at('2026-12-22T11:30')
    await edit(ctx, med.id, setTime('15:00'))
    await expectHoy(ctx, /la siguiente, a las 15:00/)
  })

  it('de cada 8 h a cada 12 h, la siguiente cuenta desde la última que se dio', async () => {
    const { ctx, med } = await setup('2026-12-22T07:00', '2026-12-22', '08:00', {})
    at('2026-12-22T08:00')
    await give(ctx)
    at('2026-12-22T16:00')
    await give(ctx)
    await edit(ctx, med.id, () => fireEvent.click(screen.getByText('Cada 12 h')))
    await expectHoy(ctx, /Dada a las 16:00 · la siguiente, mañana a las 04:00/)
  })

  it('lo mismo al editarla desde su visita', async () => {
    const { ctx, visit } = await setup('2026-12-22T16:10', '2026-12-22', '17:00', {}, true)
    at('2026-12-22T16:50')
    await give(ctx)
    await edit(ctx, visit!.id, setTime('15:00'))
    await expectHoy(ctx, /Dada a las 16:50 · la siguiente, mañana a las 00:50/)
  })

  it('cambiar solo la dosis no toca el horario movido', async () => {
    const { ctx, med } = await setup('2026-12-22T09:10', '2026-12-22', '10:00', {})
    at('2026-12-22T11:00')
    await give(ctx, /Se la acabo de dar/)
    const { shifts } = (await get(ctx, med)).data
    await edit(ctx, med.id, () => fireEvent.change(screen.getByLabelText('Cuánto cada vez'), { target: { value: '3 ml' } }))
    expect((await get(ctx, med)).data).toMatchObject({ dose: '3 ml', shifts })
  })

  it('quitar la toma que movió el horario lo devuelve a su sitio, y «Deshacer» lo vuelve a mover', async () => {
    const { ctx, med } = await setup('2026-12-22T09:10', '2026-12-22', '10:00', {})
    at('2026-12-22T11:00')
    await give(ctx, /Se la acabo de dar/)
    renderScreen(<EntryScreen />, ctx, { params: { id: med.id } })
    fireEvent.click(await screen.findByRole('button', { name: 'Quitar esta toma' }, WAIT))
    await waitFor(() => expect(row()).toHaveTextContent(/Toca ahora, la de las 10:00/), WAIT)
    fireEvent.click(await screen.findByRole('button', { name: 'Deshacer' }, WAIT))
    await waitFor(() => expect(row()).toHaveTextContent(/Dada a las 11:00 · la siguiente, a las 19:00/), WAIT)
  })
})

describe('El final de una medicina', { timeout: 30_000 }, () => {
  it('una que se dejó vuelve a estar en marcha al ponerle otra primera toma', async () => {
    const { ctx, med } = await setup('2026-12-01T09:00', '2026-12-01', '10:00', { stoppedAt: new Date('2026-12-03T10:00').toISOString() })
    at('2026-12-22T09:45')
    await edit(ctx, med.id, () => fireEvent.change(screen.getByLabelText('Primera toma'), { target: { value: '2026-12-22' } }))
    expect((await get(ctx, med)).data.stoppedAt ?? null).toBeNull()
    await expectHoy(ctx, /Toca a las 10:00/)
  })

  it('corregirla sin empezar de nuevo la deja como estaba, dejada', async () => {
    const stoppedAt = new Date('2026-12-03T10:00').toISOString()
    const { ctx, med } = await setup('2026-12-01T09:00', '2026-12-01', '10:00', { stoppedAt })
    at('2026-12-22T09:45')
    await edit(ctx, med.id, setTime('11:00'))
    expect((await get(ctx, med)).data.stoppedAt).toBe(stoppedAt)
  })

  it('la última toma de la noche se puede apuntar pasada la medianoche', async () => {
    const { ctx } = await setup('2026-12-22T23:50', '2026-12-18', '07:00', { days: null, endDate: '2026-12-22' })
    at('2026-12-23T00:05')
    await expectHoy(ctx, /Toca ahora, la de las 23:00/)
    renderScreen(<MedicationsScreen />, ctx)
    await waitFor(() => expect(row()).toHaveTextContent(/Toca ahora/), WAIT)
    expect(screen.queryByText('Anteriores')).toBeNull()
    cleanup()
    await give(ctx, /Se la di a su hora/)
    await expectHoy(ctx, null)
  })

  it('al terminar con la app abierta, se va de Hoy sin tener que cerrarla', async () => {
    const { ctx } = await setup('2026-12-22T21:00', '2026-12-17', '22:00', { days: 5 })
    renderScreen(<HoyScreen />, ctx)
    await waitFor(() => expect(row()).toHaveTextContent(/Era la última/), WAIT)
    at('2026-12-23T09:00')
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(row()).toBeNull(), WAIT)
    expect(screen.queryByText('Terminada')).toBeNull()
  })
})
