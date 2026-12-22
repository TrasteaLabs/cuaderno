// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react'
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
