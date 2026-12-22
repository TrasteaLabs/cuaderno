// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SleepTodayScreen } from './SleepTodayScreen'
import { renderScreen, testServices } from '../../test/render'

/** Deslizar hacia abajo sobre un nivel, como un dedo: de arriba (la pantalla está arriba del todo) a 120 px más abajo. */
function swipeDown(el: Element) {
  fireEvent.touchStart(el, { touches: [{ clientX: 200, clientY: 200 }] })
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: 200, clientY: 320 }] })
}

const arrow = () => document.querySelector('.sleep-now__more')!

describe('Sueño de hoy: la flecha sin el texto de «desliza»', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
  })

  it('en «Ahora», solo la flecha, que se llama «Ver el día» y lleva al día', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<SleepTodayScreen />, ctx)
    const more = await screen.findByRole('button', { name: 'Ver el día' })
    expect(document.body).not.toHaveTextContent(/desliza hacia abajo/i)
    expect(more.textContent).toBe('')
    fireEvent.click(more)
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/^Hoy 3 ene$/)
  })

  it('en el día, la flecha se llama «Volver a ahora», como los otros dos, y vuelve a «Ahora»', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<SleepTodayScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver el día' }))
    await screen.findByRole('heading', { level: 1 })
    expect(document.body).not.toHaveTextContent(/desliza hacia abajo/i)
    expect(screen.getAllByRole('button', { name: 'Volver a ahora' })).toHaveLength(3)
    const body = document.querySelector<HTMLElement>('.sleep-day-view__body')!
    fireEvent.click(within(body).getByRole('button', { name: 'Volver a ahora' }))
    expect(await screen.findByRole('button', { name: 'Ver el día' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })

  it('el gesto se hace al entrar en «Ahora»; en el día, la flecha está quieta', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<SleepTodayScreen />, ctx)
    await screen.findByRole('button', { name: 'Ver el día' })
    expect(arrow()).toHaveClass('is-hinting')
    fireEvent.click(screen.getByRole('button', { name: 'Ver el día' }))
    await screen.findByRole('heading', { level: 1 })
    expect(arrow()).not.toHaveClass('is-hinting')
    fireEvent.click(screen.getByRole('button', { name: /^Sábado 2/ }))
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/^Sábado 2 ene$/)
    expect(arrow()).not.toHaveClass('is-hinting')
    fireEvent.click(screen.getByRole('tab', { name: 'Lo apuntado, en lista' }))
    fireEvent.click(screen.getByRole('tab', { name: 'El arco del día' }))
    expect(arrow()).not.toHaveClass('is-hinting')
    fireEvent.click(screen.getAllByRole('button', { name: 'Volver a ahora' })[0])
    await screen.findByRole('button', { name: 'Ver el día' })
    expect(arrow()).toHaveClass('is-hinting')
  })

  it('tras pasar tres veces al día deslizando, el gesto ya no se hace', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<SleepTodayScreen />, ctx)
    await screen.findByRole('button', { name: 'Ver el día' })
    for (let i = 0; i < 3; i++) {
      expect(arrow()).toHaveClass('is-hinting')
      swipeDown(document.querySelector('.sleep-now')!)
      await screen.findByRole('heading', { level: 1 })
      // Tocar para volver no cuenta: es el botón, no el gesto que la flecha enseña.
      fireEvent.click(screen.getAllByRole('button', { name: 'Volver a ahora' })[0])
      await screen.findByRole('button', { name: 'Ver el día' })
    }
    expect(arrow()).not.toHaveClass('is-hinting')
  })

  it('volver a «Ahora» deslizando no cuenta: lo que se enseña es pasar al día', async () => {
    const ctx = await testServices({ ageDays: 69 })
    renderScreen(<SleepTodayScreen />, ctx)
    for (let i = 0; i < 3; i++) {
      fireEvent.click(await screen.findByRole('button', { name: 'Ver el día' }))
      await screen.findByRole('heading', { level: 1 })
      swipeDown(document.querySelector('.sleep-day-view')!)
    }
    await screen.findByRole('button', { name: 'Ver el día' })
    expect(arrow()).toHaveClass('is-hinting')
  })
})

describe('Su día: lo raro, marcado (013, D100)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.setSystemTime(new Date('2027-01-03T10:00:00'))
  })

  it('el mismo sueño apuntado dos veces sale en la lista con «Revisad este sueño»', async () => {
    const ctx = await testServices({ ageDays: 69 })
    const nap = (s: string, e: string) =>
      ctx.services.store.create({ type: 'sleep', childId: ctx.child.id, date: '2027-01-02', time: s.slice(11, 16), data: { start: new Date(s).toISOString(), end: new Date(e).toISOString(), kind: 'siesta', wakes: [] } })
    await nap('2027-01-02T12:00:00', '2027-01-02T14:00:00')
    await nap('2027-01-02T12:05:00', '2027-01-02T13:55:00')
    await nap('2027-01-02T16:00:00', '2027-01-02T16:45:00')
    renderScreen(<SleepTodayScreen />, ctx)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver el día' }))
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: /^Sábado 2/ }))
    fireEvent.click(screen.getByRole('tab', { name: 'Lo apuntado, en lista' }))
    const marked = await screen.findAllByRole('button', { name: /Revisad este sueño: se solapa con otro/ })
    expect(marked).toHaveLength(2)
    expect(document.querySelectorAll('.sleep-list__review')).toHaveLength(2)
    expect(screen.getByRole('button', { name: /de 16:00 a 16:45/ })).not.toHaveAccessibleName(/Revisad/)
  })
})
