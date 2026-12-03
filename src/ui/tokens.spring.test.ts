import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseSpring, springLinear } from './motion/spring'

/**
 * Los muelles de CSS (`--ease-spring-*`, `--dur-spring-*`) son los de JS precalculados (D83): si alguien cambia la
 * rigidez de un `--spring-*`, este test le dice que regenere su `linear()` (`springLinear`).
 */
const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')
const token = (name: string) => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(css)
  if (!m) throw new Error(`Falta ${name} en tokens.css`)
  return m[1].trim()
}

describe('los muelles de CSS salen de los de JS', () => {
  for (const name of ['fast', 'normal', 'wide', 'effect']) {
    it(`--ease-spring-${name} y --dur-spring-${name}`, () => {
      const { easing, ms } = springLinear(parseSpring(token(`--spring-${name}`)))
      expect(token(`--ease-spring-${name}`)).toBe(easing)
      expect(token(`--dur-spring-${name}`)).toBe(`${ms}ms`)
    })
  }

  it('los valores de cristal.md §3', () => {
    expect(parseSpring(token('--spring-fast'))).toEqual({ damping: 0.9, stiffness: 1400 })
    expect(parseSpring(token('--spring-normal'))).toEqual({ damping: 0.9, stiffness: 700 })
    expect(parseSpring(token('--spring-wide'))).toEqual({ damping: 0.9, stiffness: 300 })
    expect(parseSpring(token('--spring-effect'))).toEqual({ damping: 1, stiffness: 1600 })
  })

  it('con «menos animaciones», las duraciones de los muelles a 0 en los dos bloques', () => {
    const reduced = css.split(/prefers-reduced-motion: reduce|:root\[data-motion='reduced'\]/).slice(1)
    expect(reduced).toHaveLength(2)
    for (const block of reduced) for (const name of ['fast', 'normal', 'wide', 'effect']) expect(block).toContain(`--dur-spring-${name}: 0ms`)
  })

  it('Safari sin linear(): la curva de la casa', () => {
    expect(css).toMatch(/@supports not \(transition-timing-function: linear\(0, 1\)\)[\s\S]*--ease-spring-normal: var\(--ease-house\)/)
  })
})

// Encargo 002 (H10, inventario M5 y M2): las curvas y el recorrido de Material 3; ni rastro de la curva de iOS.
describe('las curvas de M3', () => {
  it('estándar, emphasized decelerate y --ease-house que vale la estándar', () => {
    expect(token('--ease-standard')).toBe('cubic-bezier(0.2, 0, 0, 1)')
    expect(token('--ease-enter')).toBe('cubic-bezier(0.05, 0.7, 0.1, 1)')
    expect(token('--ease-house')).toBe('var(--ease-standard)')
    // La curva de las hojas de iOS vuelve solo como la de la hoja de la web (Cristal 1.6, D27; encargo 012), en un sitio.
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '').match(/0\.32, 0\.72, 0, 1/g)).toHaveLength(1)
  })

  it('las de la web de Cristal 1.6 (D27): --ease-out, --ease-hoja y sus tiempos', () => {
    expect(token('--ease-out')).toBe('cubic-bezier(0.23, 1, 0.32, 1)')
    expect(token('--ease-hoja')).toBe('cubic-bezier(0.32, 0.72, 0, 1)')
    expect(token('--sink-scale')).toBe('0.97')
    expect(token('--dur-sink')).toBe('160ms')
    expect(token('--dur-sheet-open')).toBe('500ms')
    expect(token('--dur-sheet-close')).toBe('350ms')
    expect(token('--dur-sheet-back')).toBe('250ms')
    expect(token('--dur-travel')).toBe('500ms')
  })

  it('el eje X recorre 30 px', () => {
    expect(token('--shift-axis')).toBe('30px')
  })
})

