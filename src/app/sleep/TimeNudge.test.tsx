// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FAST_PX_PER_S, TimeNudge, nudgeStep } from './TimeNudge'

// Sin `max`, la hoja compara con «ahora»: se fija el reloj en el día de los datos del test
// (si no, el test pasaba solo el 8/11/2026 y al día siguiente la hora salía con «, ayer»).
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-08T23:00:00'))
})
afterEach(() => vi.useRealTimers())

const at = (hhmm: string) => new Date(`2026-11-08T${hhmm}:00`)

/** Con estado, como en la hoja: lo que cambia se ve en la hora. */
function Harness({ start, min, max, spy }: { start: Date; min?: Date; max?: Date; spy?: (d: Date) => void }) {
  const [v, setV] = useState(start)
  return <TimeNudge label="Se durmió a las" value={v} min={min} max={max} onChange={(d) => (spy?.(d), setV(d))} />
}
const clock = () => screen.getByRole('spinbutton').querySelector('.nudge__clock')!.textContent
/** Pasa el tiempo entre un movimiento y otro: la velocidad del dedo decide el paso (003 P2). */
const later = (ms: number) => vi.setSystemTime(new Date(Date.now() + ms))

describe('TimeNudge (la hora de la hoja del sueño)', () => {
  it('«+1 min» y «−1 min» mueven la hora de un minuto en un minuto', () => {
    render(<Harness start={at('14:20')} />)
    fireEvent.click(screen.getByRole('button', { name: 'Un minuto después' }))
    expect(clock()).toBe('14:21')
    fireEvent.click(screen.getByRole('button', { name: 'Un minuto antes' }))
    fireEvent.click(screen.getByRole('button', { name: 'Un minuto antes' }))
    expect(clock()).toBe('14:19')
  })

  it('los botones miden 64 px y no hay rueda ni reloj del sistema', () => {
    const { container } = render(<Harness start={at('14:20')} />)
    expect(container.querySelector('input')).toBeNull()
    const css = readCss()
    expect(css).toMatch(/\.nudge__step\s*\{[^}]*width: 64px;[^}]*height: 64px;/)
  })

  // Encargo 002 (C5): el arrastre de la hora es suyo; la hoja que lo contiene no lo toma para bajarse.
  it('la hora lleva data-gesture y se desplaza en vertical sin robar el arrastre lateral', () => {
    render(<Harness start={at('14:20')} />)
    expect(screen.getByRole('spinbutton')).toHaveAttribute('data-gesture')
    expect(readCss()).toMatch(/\.nudge__time\s*\{[^}]*touch-action: pan-y;/)
  })

  it('deslizar a la derecha avanza minuto a minuto y a la izquierda retrocede', () => {
    const seen: number[] = []
    render(<Harness start={at('14:20')} spy={(d) => seen.push(d.getMinutes())} />)
    const time = screen.getByRole('spinbutton')
    fireEvent.pointerDown(time, { clientX: 100, pointerId: 1 })
    later(100)
    fireEvent.pointerMove(time, { clientX: 110, pointerId: 1 })
    expect(clock()).toBe('14:21')
    later(200)
    fireEvent.pointerMove(time, { clientX: 130, pointerId: 1 })
    expect(clock()).toBe('14:23')
    // Pasa por cada minuto, no salta.
    later(400)
    fireEvent.pointerMove(time, { clientX: 90, pointerId: 1 })
    expect(clock()).toBe('14:19')
    fireEvent.pointerUp(time, { pointerId: 1 })
    // Sin dedo no se mueve más.
    fireEvent.pointerMove(time, { clientX: 300, pointerId: 1 })
    expect(clock()).toBe('14:19')
  })

  it('no pasa de los límites, ni con botones, ni deslizando, ni con las flechas', () => {
    render(<Harness start={at('14:20')} min={at('14:19')} max={at('14:21')} />)
    const time = screen.getByRole('spinbutton')
    fireEvent.click(screen.getByRole('button', { name: 'Un minuto después' }))
    expect(clock()).toBe('14:21')
    expect(screen.getByRole('button', { name: 'Un minuto después' })).toBeDisabled()
    fireEvent.keyDown(time, { key: 'ArrowUp' })
    expect(clock()).toBe('14:21')
    fireEvent.pointerDown(time, { clientX: 0, pointerId: 1 })
    later(2000)
    fireEvent.pointerMove(time, { clientX: 500, pointerId: 1 })
    expect(clock()).toBe('14:21')
    later(10)
    fireEvent.pointerMove(time, { clientX: -500, pointerId: 1 })
    expect(clock()).toBe('14:19')
    fireEvent.pointerUp(time, { pointerId: 1 })
    expect(screen.getByRole('button', { name: 'Un minuto antes' })).toBeDisabled()
  })

  // 003 P2 (puerta 2, la hora B): deprisa, de 5 en 5 minutos y encajada en múltiplos de 5; despacio, de minuto en minuto.
  it('nudgeStep: por encima de 600 px/s, pasos de 5 min; hasta ahí, de 1', () => {
    expect(FAST_PX_PER_S).toBe(600)
    expect(nudgeStep(0)).toBe(1)
    expect(nudgeStep(300)).toBe(1)
    expect(nudgeStep(600)).toBe(1)
    expect(nudgeStep(601)).toBe(5)
    expect(nudgeStep(2500)).toBe(5)
    expect(nudgeStep(-2500)).toBe(5)
  })

  it('deslizar deprisa avanza de 5 en 5, encajado en múltiplos de 5, y despacio vuelve a ir de 1 en 1', () => {
    render(<Harness start={at('14:23')} />)
    const time = screen.getByRole('spinbutton')
    fireEvent.pointerDown(time, { clientX: 0, pointerId: 1 })
    // 20 px en 10 ms (2000 px/s): 10 minutos, y encaja en el múltiplo de 5 más cercano.
    later(10)
    fireEvent.pointerMove(time, { clientX: 20, pointerId: 1 })
    expect(clock()).toBe('14:35')
    later(10)
    fireEvent.pointerMove(time, { clientX: 30, pointerId: 1 })
    expect(clock()).toBe('14:40')
    // Hacia atrás, igual de deprisa.
    later(10)
    fireEvent.pointerMove(time, { clientX: 10, pointerId: 1 })
    expect(clock()).toBe('14:30')
    // Despacio (10 px en 100 ms): de minuto en minuto, sin encajar.
    later(100)
    fireEvent.pointerMove(time, { clientX: 20, pointerId: 1 })
    expect(clock()).toBe('14:31')
    later(100)
    fireEvent.pointerMove(time, { clientX: 30, pointerId: 1 })
    expect(clock()).toBe('14:32')
    fireEvent.pointerUp(time, { pointerId: 1 })
  })

  it('una hora cabe en una pasada deprisa: 120 px a 2500 px/s son 60 minutos', () => {
    render(<Harness start={at('21:40')} />)
    const time = screen.getByRole('spinbutton')
    fireEvent.pointerDown(time, { clientX: 300, pointerId: 1 })
    for (let x = 290; x >= 180; x -= 10) {
      later(4)
      fireEvent.pointerMove(time, { clientX: x, pointerId: 1 })
    }
    expect(clock()).toBe('20:40')
    fireEvent.pointerUp(time, { pointerId: 1 })
  })

  // Revisión de P2: a 120 Hz cada evento trae unos 4–8 px. Con cada paso encajado y descontado, «+2 min» volvía al mismo
  // múltiplo de 5 y se perdía: 160 dp daban unos 70 minutos en el móvil de pruebas, no 80.
  it('deprisa a pasos pequeños (4 px cada 6 ms, unos 670 px/s) no pierde minutos: 160 px son 80 minutos', () => {
    render(<Harness start={at('21:40')} />)
    const time = screen.getByRole('spinbutton')
    fireEvent.pointerDown(time, { clientX: 400, pointerId: 1 })
    for (let x = 396; x >= 240; x -= 4) {
      later(6)
      fireEvent.pointerMove(time, { clientX: x, pointerId: 1 })
    }
    expect(clock()).toBe('20:20')
    fireEvent.pointerUp(time, { pointerId: 1 })
  })

  it('despacio, un tramo suelto muy corto (1 px en 1 ms) no lo vuelve rápido: la velocidad es la de los últimos 80 ms', () => {
    render(<Harness start={at('14:20')} />)
    const time = screen.getByRole('spinbutton')
    fireEvent.pointerDown(time, { clientX: 100, pointerId: 1 })
    let x = 100
    for (let i = 0; i < 9; i++) {
      later(100)
      fireEvent.pointerMove(time, { clientX: (x += 9), pointerId: 1 })
      later(1)
      fireEvent.pointerMove(time, { clientX: (x += 1), pointerId: 1 })
    }
    // 90 px despacio: 9 minutos, de uno en uno.
    expect(clock()).toBe('14:29')
    fireEvent.pointerUp(time, { pointerId: 1 })
  })

  it('contra el límite no se gasta recorrido: al volver, la hora se mueve con el primer paso', () => {
    render(<Harness start={at('14:20')} max={at('14:21')} />)
    const time = screen.getByRole('spinbutton')
    fireEvent.pointerDown(time, { clientX: 0, pointerId: 1 })
    later(1000)
    fireEvent.pointerMove(time, { clientX: 200, pointerId: 1 })
    expect(clock()).toBe('14:21')
    later(100)
    fireEvent.pointerMove(time, { clientX: 190, pointerId: 1 })
    expect(clock()).toBe('14:20')
    fireEvent.pointerUp(time, { pointerId: 1 })
  })

  it('las flechas del teclado suben y bajan un minuto', () => {
    render(<Harness start={at('14:20')} />)
    const time = screen.getByRole('spinbutton')
    fireEvent.keyDown(time, { key: 'ArrowUp' })
    fireEvent.keyDown(time, { key: 'ArrowRight' })
    expect(clock()).toBe('14:22')
    fireEvent.keyDown(time, { key: 'ArrowDown' })
    fireEvent.keyDown(time, { key: 'ArrowLeft' })
    fireEvent.keyDown(time, { key: 'ArrowLeft' })
    expect(clock()).toBe('14:19')
    expect(time).toHaveAttribute('aria-valuetext', '14:19')
  })

  it('avisa a quien lo usa con cada cambio y dice «ayer» si la hora es de ayer', () => {
    const onChange = vi.fn()
    render(<TimeNudge value={new Date('2026-11-07T23:55:00')} max={new Date('2026-11-08T00:10:00')} onChange={onChange} />)
    expect(screen.getByText('ayer')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Un minuto después' }))
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})

const readCss = () => readFileSync('src/ui/app.css', 'utf8')
