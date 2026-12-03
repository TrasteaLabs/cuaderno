// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { useState } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Sheet } from './Sheet'

/**
 * La hoja de D83 con los tiempos de la web de Cristal 1.6 (D27; encargo 012): sube desde abajo en 500 ms, se baja con
 * el dedo y al soltar manda la velocidad. jsdom no mide ni lee tokens.css: la hoja «mide» 400 px, los tokens se ponen
 * a mano y las animaciones corren con un reloj falso.
 */
const H = 400
const TOKENS = [
  ['--dur-sheet-open', '500ms'],
  ['--dur-sheet-close', '350ms'],
  ['--dur-sheet-back', '250ms'],
  ['--ease-hoja', 'cubic-bezier(0.32, 0.72, 0, 1)'],
  ['--ease-out', 'cubic-bezier(0.23, 1, 0.32, 1)'],
]
const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => H })
  document.documentElement.style.setProperty('--spring-fast', '0.9 1400')
  document.documentElement.style.setProperty('--spring-normal', '0.9 700')
  document.documentElement.style.setProperty('--spring-wide', '0.9 300')
  for (const [k, v] of TOKENS) document.documentElement.style.setProperty(k, v)
})
afterAll(() => {
  for (const [k] of TOKENS) document.documentElement.style.removeProperty(k)
  if (height) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height)
})
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout', 'Date'] })
})
afterEach(() => {
  delete document.documentElement.dataset.motion
})

const sheet = () => document.querySelector<HTMLElement>('.sheet')!
const y = () => {
  const m = /translateY\((-?[\d.]+)px\)/.exec(sheet().style.transform)
  return m ? Number(m[1]) : 0
}
const frames = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

/** Un toque con el dedo: los navegadores dan `touches`; jsdom no tiene `Touch`, así que se pone a mano. */
function touch(el: Element, type: 'touchstart' | 'touchmove' | 'touchend', clientY: number) {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(e, { touches: type === 'touchend' ? [] : [{ clientX: 100, clientY }] })
  act(() => void el.dispatchEvent(e))
  return e
}

function Harness({ onExited }: { onExited?: () => void }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button onClick={() => setOpen((o) => !o)}>alternar</button>
      <Sheet open={open} onClose={() => setOpen(false)} onExited={onExited} title="La hoja">
        <p>Dentro</p>
      </Sheet>
    </>
  )
}

describe('Sheet (D83)', () => {
  it('al abrir sube desde abajo y acaba en su sitio', () => {
    render(<Harness />)
    expect(y()).toBeGreaterThan(H * 0.9)
    frames(17)
    const first = y()
    expect(first).toBeGreaterThan(0)
    expect(first).toBeLessThan(H + 16)
    frames(1000)
    // En su sitio, sin transform (lo fijo de dentro vuelve a ser de la pantalla).
    expect(sheet().style.transform).toBe('')
  })

  it('desde la cabecera sigue al dedo 1:1; hacia arriba, con la goma (menos de lo que tira)', () => {
    render(<Harness />)
    frames(1000)
    const head = screen.getByText('La hoja')
    touch(head, 'touchstart', 100)
    touch(head, 'touchmove', 160)
    expect(y()).toBe(60)
    touch(head, 'touchmove', 20)
    // 80 px hacia arriba con la goma de la guía: 80 · 400 · 0,55 / (400 + 0,55 · 80).
    expect(y()).toBeCloseTo(-39.64, 1)
  })

  it('desde el contenido, solo si está arriba del todo y tirando hacia abajo', () => {
    render(<Harness />)
    frames(1000)
    const body = document.querySelector<HTMLElement>('.sheet__body')!
    const inside = screen.getByText('Dentro')
    body.scrollTop = 30
    touch(inside, 'touchstart', 100)
    const move = touch(inside, 'touchmove', 180)
    expect(y()).toBe(0)
    expect(move.defaultPrevented).toBe(false)
    touch(inside, 'touchend', 180)

    body.scrollTop = 0
    touch(inside, 'touchstart', 100)
    expect(touch(inside, 'touchmove', 90).defaultPrevented).toBe(false)
    touch(inside, 'touchend', 90)
    touch(inside, 'touchstart', 100)
    touch(inside, 'touchmove', 103)
    // Pasado el umbral, el gesto es de la hoja desde ahí: el desplazamiento no se lleva nada.
    const pull = touch(inside, 'touchmove', 160)
    expect(pull.defaultPrevented).toBe(true)
    touch(inside, 'touchmove', 200)
    expect(y()).toBe(40)
  })

  // Encargo 002 (M9): un desplazamiento rápido que acaba de llegar arriba no cierra la hoja; pasados 100 ms, sí.
  it('recién llegado arriba del contenido, tirar hacia abajo desplaza; 100 ms después, baja la hoja', () => {
    render(<Harness />)
    frames(1000)
    const body = document.querySelector<HTMLElement>('.sheet__body')!
    const inside = screen.getByText('Dentro')
    body.scrollTop = 0
    act(() => void body.dispatchEvent(new Event('scroll')))
    touch(inside, 'touchstart', 100)
    touch(inside, 'touchmove', 103)
    expect(touch(inside, 'touchmove', 160).defaultPrevented).toBe(false)
    expect(y()).toBe(0)
    touch(inside, 'touchend', 160)
    frames(120)
    touch(inside, 'touchstart', 100)
    touch(inside, 'touchmove', 103)
    expect(touch(inside, 'touchmove', 160).defaultPrevented).toBe(true)
    touch(inside, 'touchend', 160)
  })

  it('soltar despacio cerca de arriba la devuelve; soltar rápido la cierra y avisa al quitarse', async () => {
    const exited = vi.fn()
    render(<Harness onExited={exited} />)
    frames(1000)
    const head = screen.getByText('La hoja')
    touch(head, 'touchstart', 100)
    touch(head, 'touchmove', 140)
    frames(200) // quieta un rato: sin velocidad
    touch(head, 'touchend', 140)
    frames(1000)
    expect(y()).toBe(0)
    expect(exited).not.toHaveBeenCalled()

    touch(head, 'touchstart', 100)
    for (let i = 1; i <= 4; i++) {
      frames(16)
      touch(head, 'touchmove', 100 + i * 20) // 20 px cada 16 ms: unos 1250 px/s
    }
    touch(head, 'touchend', 180)
    frames(17)
    expect(y()).toBeGreaterThan(80)
    frames(1000)
    // El aviso llega cuando se resuelve el cierre (una promesa).
    await act(async () => {})
    expect(exited).toHaveBeenCalledTimes(1)
    expect(document.querySelector('.sheet')).toBeNull()
  })

  it('si se vuelve a abrir mientras baja, sube desde donde está', () => {
    render(<Harness />)
    frames(1000)
    act(() => screen.getByText('alternar').click())
    frames(50)
    const low = y()
    expect(low).toBeGreaterThan(0)
    act(() => screen.getByText('alternar').click())
    frames(17)
    expect(y()).toBeLessThanOrEqual(low + 30)
    expect(y()).toBeGreaterThan(0)
    frames(1000)
    expect(y()).toBe(0)
  })

  // Encargo 012 (D27): por tiempo, no con muelle.
  it('abre en 500 ms y cierra en 350, sin pasarse de su sitio', () => {
    render(<Harness />)
    const ys: number[] = []
    for (let t = 0; t < 480; t += 16) {
      frames(16)
      ys.push(y())
    }
    expect(Math.min(...ys)).toBeGreaterThan(0)
    frames(40)
    expect(sheet().style.transform).toBe('')
    act(() => screen.getByText('alternar').click())
    frames(320)
    expect(document.querySelector('.sheet')).not.toBeNull()
    expect(y()).toBeGreaterThan(H * 0.9)
  })

  it('soltada un poco por encima del 40 % se cierra; por debajo, vuelve en 250 ms', async () => {
    const exited = vi.fn()
    render(<Harness onExited={exited} />)
    frames(1000)
    const head = screen.getByText('La hoja')
    touch(head, 'touchstart', 100)
    touch(head, 'touchmove', 100 + 0.38 * H)
    frames(200)
    touch(head, 'touchend', 0)
    frames(260)
    expect(y()).toBe(0)
    touch(head, 'touchstart', 100)
    touch(head, 'touchmove', 100 + 0.42 * H)
    frames(200)
    touch(head, 'touchend', 0)
    frames(400)
    await act(async () => {})
    expect(exited).toHaveBeenCalledTimes(1)
  })

  it('tocar la cabecera mientras sube la para, y al soltar sin moverla vuelve a su sitio (no se cierra)', async () => {
    const exited = vi.fn()
    render(<Harness onExited={exited} />)
    frames(48)
    expect(y()).toBeGreaterThan(0.4 * H)
    const head = screen.getByText('La hoja')
    touch(head, 'touchstart', 100)
    touch(head, 'touchend', 100)
    frames(600)
    await act(async () => {})
    expect(y()).toBe(0)
    expect(exited).not.toHaveBeenCalled()
  })

  it('con «menos animaciones», sin subir: aparece en su sitio (fundido)', () => {
    document.documentElement.dataset.motion = 'reduced'
    render(<Harness />)
    expect(y()).toBe(0)
  })

})

// Encargo 002 (C3): una sola forma de hoja, la modal de M3: pegada abajo, con las esquinas de arriba y un asa que se
// toca en 48 px y se puede pulsar (TalkBack no arrastra).
describe('una sola hoja (C3)', () => {
  const css = readFileSync(join(__dirname, 'base.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const shared = css.match(/(?:^|\})\s*\.sheet,\s*\.screen\.screen--sheet\s*\{([^}]*)\}/)?.[1] ?? ''

  it('el asa es un botón «Bajar la hoja» que la cierra', async () => {
    render(<Harness />)
    frames(1000)
    const grip = document.querySelector<HTMLButtonElement>('.sheet__grip[aria-label="Bajar la hoja"]')!
    expect(grip).toHaveClass('sheet__grip')
    act(() => grip.click())
    // Cerrada: baja y deja de responder mientras se va.
    expect(document.querySelector('.sheet')).toHaveClass('is-leaving')
  })

  it('arrastrar desde el asa sigue bajando la hoja', () => {
    render(<Harness />)
    frames(1000)
    const grip = document.querySelector<HTMLButtonElement>('.sheet__grip[aria-label="Bajar la hoja"]')!
    touch(grip, 'touchstart', 100)
    touch(grip, 'touchmove', 160)
    expect(y()).toBeGreaterThan(40)
  })

  it('las dos hojas (`.sheet` y la de la pila) van pegadas abajo, con las esquinas de arriba', () => {
    const rule = (sel: string) => css.match(new RegExp(String.raw`(?:^|\})\s*` + sel.replace(/\./g, '\\.') + String.raw`\s*\{([^}]*)\}`))?.[1] ?? ''
    expect(rule('.sheet')).toMatch(/bottom:\s*0;/)
    expect(rule('.sheet')).toMatch(/left:\s*0;/)
    // 014: una sola forma de hoja, en una sola regla para las dos.
    expect(shared).toMatch(/border-radius:\s*var\(--r-sheet\) var\(--r-sheet\) 0 0;/)
    expect(shared).toMatch(/border-top:\s*1px solid var\(--sheet-edge\);/)
    expect(shared).toMatch(/background:\s*linear-gradient\(var\(--sheet\), var\(--sheet\)\), var\(--paper\);/)
    expect(rule('.screen.screen--sheet')).not.toMatch(/border-radius|background|box-shadow/)
    expect(css).not.toMatch(/\.screen--sheet \.topbar::before/)
  })

  // Visto en el móvil de pruebas (tras la entrega del 002): con la sombra grande repintándose en cada paso, la hoja del «+» tiraba
  // cuatro fotogramas de 80 ms al subir. En su propia capa, ninguno; desde el 014, también la de la pila.
  it('la hoja va en su propia capa para que su sombra no se repinte al moverse', () => {
    expect(shared).toMatch(/will-change:\s*transform/)
  })

  it('el asa se toca en 48 px', () => {
    expect(css).toMatch(/\.sheet__grip::after\s*\{[^}]*height:\s*var\(--tap\)/)
  })
})

// Encargo 003 (P3, filas 1 y 2 del inventario): TalkBack lee en el orden del DOM, y la franja de arriba es para
// arrastrar, no para cerrar: solo el asa del centro (96 × 48) se pulsa.
describe('el asa en su sitio (003)', () => {
  const css = readFileSync(join(__dirname, 'base.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

  // 011: con título, un solo cierre anunciado («Cerrar»); el asa sigue ahí para el dedo.
  it('con título, el lector y el tabulador solo ven «Cerrar»: el asa queda fuera', () => {
    render(<Harness />)
    frames(1000)
    const dialog = screen.getByRole('dialog')
    const order = [...dialog.querySelectorAll('button:not([aria-hidden="true"]), h2')].map((el) => el.getAttribute('aria-label') ?? el.textContent)
    expect(order.slice(0, 2)).toEqual(['La hoja', 'Cerrar'])
    const grip = dialog.querySelector('.sheet__grip')!
    expect(grip).toHaveAttribute('aria-hidden', 'true')
    expect(grip).toHaveAttribute('tabindex', '-1')
  })

  it('tocar la franja fuera del asa no cierra; arrastrar desde ella, sí baja', () => {
    render(<Harness />)
    frames(1000)
    const strip = document.querySelector<HTMLElement>('.sheet__strip')!
    expect(strip).not.toBeNull()
    act(() => strip.click())
    expect(sheet()).not.toHaveClass('is-leaving')
    touch(strip, 'touchstart', 100)
    touch(strip, 'touchmove', 160)
    expect(y()).toBeGreaterThan(40)
  })

  it('el asa mide 96 px de ancho en el centro de la franja', () => {
    const rule = (sel: string) => css.match(new RegExp(String.raw`(?:^|\})\s*` + sel.replace(/\./g, '\\.') + String.raw`\s*\{([^}]*)\}`))?.[1] ?? ''
    expect(rule('.sheet__grip')).toMatch(/width:\s*96px;/)
    expect(rule('.sheet__strip')).toMatch(/justify-content:\s*center;/)
  })
})
