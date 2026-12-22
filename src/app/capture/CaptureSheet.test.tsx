// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { CaptureSheet } from './CaptureSheet'
import { renderScreen, testServices } from '../../test/render'
import { addDays, today } from '../../domain/dates'
import type { Services } from '../services'

/** Las losetas, de izquierda a derecha, por su nombre. */
const tiles = async () => within(await screen.findByRole('group', { name: 'Lo más a mano' })).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)

/** Seis visitas y cinco medidas en el último mes: lo más apuntado deja de ser el hito y el sueño. */
async function medicalMonth(services: Services, childId: string) {
  const { store } = services
  for (let i = 1; i <= 6; i++) await store.create({ type: 'health', childId, date: addDays(today(), -i), time: null, data: { kind: 'revision', title: `Revisión ${i}`, files: [] } })
  for (let i = 1; i <= 5; i++) await store.create({ type: 'measurement', childId, date: addDays(today(), -i), time: null, data: { weightKg: 5 + i / 10 } })
}

describe('La hoja «+»', () => {
  it('cerrada no cuenta nada', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const count = vi.spyOn(ctx.services.store, 'count')
    const list = vi.spyOn(ctx.services.store, 'list')
    renderScreen(<CaptureSheet open={false} onClose={() => undefined} />, ctx)
    // Cuando ya ha mirado si hay un sueño en marcha, sus efectos han corrido: y no ha contado.
    await waitFor(() => expect(list).toHaveBeenCalled())
    expect(count).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('abierta y sin nada apuntado (a los 2 meses, nunca un sueño), las de siempre: foto, hito y «Se ha dormido» a la derecha', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Hito', 'Se ha dormido'])
    expect(screen.getByRole('button', { name: 'Se ha dormido' })).toHaveAttribute('aria-pressed', 'false')
    // A los 2 meses no se apunta un alimento.
    expect(screen.queryByRole('button', { name: /^Alimento/ })).toBeNull()
  })

  it('con un mes de visitas y medidas, esas son las losetas, y el hito y el sueño pasan a filas', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    await medicalMonth(ctx.services, ctx.child.id)
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Visita al médico', 'Medida'])
    // Cada fila, en la lista de su grupo, que se anuncia con su nombre.
    expect(within(screen.getByRole('list', { name: 'Recuerdos y papeles' })).getByRole('button', { name: /^Hito/ })).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Día a día' })).getByRole('button', { name: /^Se ha dormido/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('con la hoja abierta, lo que llega no mueve las losetas; al volver a abrirla, sí', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const { store } = ctx.services
    renderScreen(<OpenAndClose />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Hito', 'Se ha dormido'])
    const count = vi.spyOn(store, 'count')
    await act(async () => {
      await medicalMonth(ctx.services, ctx.child.id)
      store.emit(['sleep'])
    })
    // Ha vuelto a contar (una sincronización) y aun así las losetas siguen donde estaban.
    await waitFor(() => expect(count).toHaveBeenCalled())
    await act(async () => undefined)
    expect(await tiles()).toEqual(['Foto o momento', 'Hito', 'Se ha dormido'])
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir «+»' }))
    await waitFor(async () => expect(await tiles()).toEqual(['Foto o momento', 'Visita al médico', 'Medida']))
  })

  it('con el cronómetro en marcha, «Se ha despertado» es loseta aunque lo más apuntado sea otra cosa', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    await medicalMonth(ctx.services, ctx.child.id)
    const start = new Date(Date.now() - 40 * 60_000)
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: today(), time: '09:20', data: { start: start.toISOString(), end: null, kind: 'siesta' } })
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Visita al médico', 'Se ha despertado'])
    expect(screen.getByRole('button', { name: 'Se ha despertado' })).toHaveAttribute('aria-pressed', 'true')
    // 003 P2: «despertado» no cabe entera a 360 dp y se parte antes que las demás; «Foto o momento», no.
    expect(screen.getByRole('button', { name: 'Se ha despertado' })).toHaveClass('capture-tile--long')
    expect(screen.getByRole('button', { name: 'Foto o momento' })).not.toHaveClass('capture-tile--long')
  })

  it('si no se puede contar, las de siempre, y todo se puede apuntar igual', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    vi.spyOn(ctx.services.store, 'count').mockRejectedValue(new Error('sin base de datos'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Hito', 'Se ha dormido'])
    expect(screen.getByRole('button', { name: /^Visita al médico/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Sueño pasado/ })).toBeInTheDocument()
  })

  it('de noche, «Se ha despertado» abre un despertar dentro de la noche, como en Hoy', async () => {
    vi.setSystemTime(new Date('2027-01-03T03:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const start = new Date('2027-01-02T21:30:00')
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: '2027-01-02', time: '21:30', data: { start: start.toISOString(), end: null, kind: 'noche' } })
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Hito', 'Se ha despertado'])
    fireEvent.click(screen.getByRole('button', { name: 'Se ha despertado' }))
    expect(await screen.findByRole('dialog', { name: 'Un despertar' })).toBeInTheDocument()
  })

  it('despierta a mitad de la noche, la loseta vuelve a ser «Se ha dormido» y sin pulsar', async () => {
    vi.setSystemTime(new Date('2027-01-03T03:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    const start = new Date('2027-01-02T21:30:00')
    const wake = new Date('2027-01-03T02:40:00')
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: '2027-01-02', time: '21:30', data: { start: start.toISOString(), end: null, kind: 'noche', wakes: [{ start: wake.toISOString(), end: null }] } })
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Hito', 'Se ha dormido'])
    expect(screen.getByRole('button', { name: 'Se ha dormido' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('después de abrir la app, la primera vez salen las losetas de la última vez, no las de siempre', async () => {
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
    const ctx = await testServices({ ageDays: 69 })
    await medicalMonth(ctx.services, ctx.child.id)
    const first = renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Visita al médico', 'Medida'])
    first.unmount()
    // La app vuelve a abrirse y la cuenta tarda: mientras, no cambian de sitio.
    vi.spyOn(ctx.services.store, 'count').mockReturnValue(new Promise(() => undefined))
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Visita al médico', 'Medida'])
  })

  it('a los 2 años sin sueño en 40 días y sin nada en el mes, el sueño deja su loseta: foto, hito y alimento', async () => {
    vi.setSystemTime(new Date('2028-10-26T10:00:00'))
    const ctx = await testServices({ ageDays: 730 })
    const start = new Date(`${addDays(today(), -40)}T13:00:00`)
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: addDays(today(), -40), time: '13:00', data: { start: start.toISOString(), end: new Date(start.getTime() + 3_600_000).toISOString(), kind: 'siesta' } })
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Hito', 'Alimento'])
    // El sueño sigue a mano, en su fila.
    expect(within(screen.getByRole('list', { name: 'Día a día' })).getByRole('button', { name: /^Se ha dormido/ })).toBeInTheDocument()
  })

  it('antes de nacer, la carta es loseta y no hay día a día', async () => {
    vi.setSystemTime(new Date('2026-10-06T10:00:00'))
    const ctx = await testServices({ born: false, ageDays: -20 })
    renderScreen(<CaptureSheet open onClose={() => undefined} />, ctx)
    expect(await tiles()).toEqual(['Foto o momento', 'Hito', 'Una carta'])
    expect(screen.queryByText('Día a día')).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Una carta/ })).toHaveLength(1)
  })
})

/** La hoja como en `Shell`: abierta al empezar, se cierra con su X y se vuelve a abrir con «+». */
function OpenAndClose() {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir «+»</button>
      <CaptureSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}
