// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Figure, Stat } from './Figure'

const css = readFileSync('src/ui/base.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
/** El cuerpo de la regla cuyo selector es exactamente `sel`. */
const rule = (sel: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1].trim() === sel)?.[2] ?? ''

describe('Figure', () => {
  it('la unidad va aparte, en su propio elemento', () => {
    const { container } = render(<Figure value="3,4" unit="kg" />)
    expect(container.querySelector('.figure__value')).toHaveTextContent('3,4')
    expect(container.querySelector('.figure__unit')).toHaveTextContent('kg')
    expect(container.firstElementChild).toHaveTextContent('3,4 kg')
  })

  it('sin unidad no pinta el hueco', () => {
    const { container } = render(<Figure value="12" />)
    expect(container.querySelector('.figure__unit')).toBeNull()
  })

  it('el tamaño por rol: display-m por defecto, display-l si se pide', () => {
    const { container, rerender } = render(<Figure value="1" />)
    expect(container.firstElementChild).toHaveClass('figure', 'figure--display-m')
    rerender(<Figure value="1" size="display-l" />)
    expect(container.firstElementChild).toHaveClass('figure--display-l')
  })

  it('cifras tabulares y la redondez de las cifras; la unidad, a la mitad y al 70 %', () => {
    expect(rule('.figure')).toMatch(/font-variant-numeric:\s*tabular-nums/)
    expect(rule('.figure')).toMatch(/font-variation-settings:\s*'ROND' var\(--rond-figure\)/)
    expect(rule('.figure__unit')).toMatch(/font-size:\s*50%/)
    expect(rule('.figure__unit')).toMatch(/opacity:\s*var\(--fade-text\)/)
  })

  it('headline-s, la cifra de una tarjeta, tiene su regla con el tamaño de su rol', () => {
    expect(rule('.figure--headline-s')).toMatch(/font-size:\s*var\(--fs-headline-s\)/)
  })

  it('Stat: la cifra con lo que es debajo, y se lee junta', () => {
    const { container } = render(<Stat value="12 h 15 min" label="de sueño al día" />)
    expect(container.querySelector('.stat .figure--headline-s')).toHaveTextContent('12 h 15 min')
    expect(container.querySelector('.stat__label')).toHaveTextContent('de sueño al día')
    expect(container.firstElementChild).toHaveTextContent('12 h 15 minde sueño al día')
  })
})
