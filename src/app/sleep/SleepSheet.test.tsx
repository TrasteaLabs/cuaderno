// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderScreen, testServices } from '../../test/render'
import { useSleepSheet } from './SleepSheet'

function Opener() {
  const sheet = useSleepSheet()
  return <button onClick={() => sheet.open({ step: 'past' })}>Sueño pasado</button>
}

const ago = (min: number) => new Date(Date.now() - min * 60_000)

describe('La hoja del sueño (encargo 001)', () => {
  it('no deja «Guardar» si la hora no cuadra, y lo dice en la línea de debajo', async () => {
    const ctx = await testServices({ ageDays: 69 })
    // Una siesta de hace 2 h a hace 30 min: «Sueño pasado» propone de hace 1 h a ahora, y se solapa.
    const start = ago(120)
    const end = ago(30)
    await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: start.toISOString().slice(0, 10), time: '00:00', data: { start: start.toISOString(), end: end.toISOString(), kind: 'siesta', wakes: [] } })
    renderScreen(<Opener />, ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Sueño pasado' }))
    const dialog = await screen.findByRole('dialog')
    const save = await screen.findByRole('button', { name: 'Guardar' })
    expect(dialog).toContainElement(save)
    expect(save).toBeDisabled()
    expect(dialog.querySelector('.sleep-sheet__hint')).toHaveTextContent(/Se solapa con la siesta de/)
  })

  it('con la hora buena, «Guardar» está activo y la hora se cambia con −1 min / +1 min, sin rueda', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<Opener />, ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Sueño pasado' }))
    const save = await screen.findByRole('button', { name: 'Guardar' })
    expect(save).toBeEnabled()
    expect(screen.getAllByRole('button', { name: 'Un minuto antes' })).toHaveLength(2)
    expect(screen.getAllByRole('spinbutton')).toHaveLength(2)
    expect(document.querySelector('input[type="time"]')).toBeNull()
    // Es de noche solo por dentro: el cuerpo de la hoja lleva el ámbito.
    expect(document.querySelector('.sleep-sheet__night')).toHaveAttribute('data-night')
  })
})

describe('La noche que se dejó abierta al levantarse (D115)', () => {
  it('apuntar la siesta la cierra a la hora en que se despertó', async () => {
    const ctx = await testServices({ ageDays: 200 })
    const start = ago(14 * 60)
    const wake = ago(4 * 60)
    const night = await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: start.toISOString().slice(0, 10), time: '00:00', data: { start: start.toISOString(), end: null, kind: 'noche', wakes: [{ start: wake.toISOString(), end: null }] } })
    renderScreen(<Opener />, ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Sueño pasado' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect((await ctx.services.store.list<'sleep'>({ types: ['sleep'], childId: ctx.child.id })).length).toBe(2), { timeout: 5000 })
    expect((await ctx.services.store.get<'sleep'>(night.id))!.data).toMatchObject({ end: wake.toISOString(), wakes: [] })
  })

  it('corregir el final para antes de un despertar avisa de que se quita lo de después', async () => {
    const ctx = await testServices({ ageDays: 200 })
    const start = ago(16 * 60)
    const wakes = [{ start: ago(90).toISOString(), end: ago(62).toISOString() }]
    const e = await ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: start.toISOString().slice(0, 10), time: '00:00', data: { start: start.toISOString(), end: ago(60).toISOString(), kind: 'noche', wakes } })
    function End() {
      const sheet = useSleepSheet()
      return <button onClick={() => sheet.open({ step: 'end', id: e.id })}>Final</button>
    }
    renderScreen(<End />, ctx)
    fireEvent.click(screen.getByRole('button', { name: 'Final' }))
    const dialog = await screen.findByRole('dialog')
    await screen.findByRole('button', { name: 'Guardar' })
    const hint = () => dialog.querySelector('.sleep-sheet__hint')
    expect(hint()).not.toHaveTextContent('se quita')
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Un minuto antes' }))
    expect(hint()).toHaveTextContent('Lo que durmió después se quita')
  })
})
