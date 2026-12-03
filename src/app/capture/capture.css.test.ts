/**
 * 003 P2 (H5, pendiente 5 del 002): las losetas de «Apuntar». Los cortes de @container no admiten var(), así que se
 * escriben a mano; este test los vuelve a calcular con la letra de la etiqueta (14 px), el hueco y el relleno, para
 * que no se queden atrás si cambia alguno (pasó: se calcularon a 15 px y «Se ha despertado» salía en tres líneas).
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '')
const css = strip(readFileSync(new URL('./capture.css', import.meta.url), 'utf8'))
const tokens = strip(readFileSync(new URL('../../ui/tokens.css', import.meta.url), 'utf8'))

const token = (name: string) => tokens.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim()
const px = (name: string) => parseFloat(token(name) ?? 'NaN')
const rule = (selector: string) => css.match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()'=*]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? ''

/**
 * Lo que mide cada palabra en em, en Google Sans Flex 600 (la etiqueta), medido en el móvil de pruebas el 10/11/2026 y
 * redondeado hacia arriba: «despertado», la más larga entera de las losetas largas (5,83 em); «momento», la de las
 * demás (4,88); y «mento», el trozo más largo con guiones (3,27).
 */
const LONG_EM = 5.85
const WHOLE_EM = 4.9
const CHUNK_EM = 3.3

/** El ancho del contenedor por debajo del cual no cabe una palabra de `em` en cada una de las tres losetas. */
function threshold(em: number) {
  const labelPx = parseFloat(token('--fs-body-m') ?? 'NaN') * 16
  const rem = Math.ceil(((3 * em * labelPx) / 16) * 10) / 10
  const fixed = 3 * 2 * px('--tile-pad-x') + 2 * px('--s-2')
  return { rem, fixed }
}

const containers = [...css.matchAll(/@container \(max-width: calc\(([\d.]+)rem \+ (\d+)px\)\)/g)].map((m) => ({ rem: parseFloat(m[1]), fixed: parseInt(m[2]) }))

describe('capture.css · las losetas de «Apuntar»', () => {
  it('la etiqueta va a 14 px (--fs-body-m), la medida con la que se calculan los cortes', () => {
    expect(rule('.capture-tile__label')).toMatch(/font-size:\s*var\(--fs-body-m\)/)
    expect(token('--fs-body-m')).toBe('0.875rem')
  })

  it('8 de hueco entre losetas y 10 de relleno a los lados', () => {
    expect(rule('.capture-tiles')).toMatch(/gap:\s*var\(--s-2\)/)
    expect(rule('.capture-tile')).toMatch(/padding:\s*var\(--s-4\) var\(--tile-pad-x\)/)
    expect(px('--s-2')).toBe(8)
    expect(px('--tile-pad-x')).toBe(10)
  })

  it('«despertado» entera mientras quepa: el corte de las losetas largas, calculado con 14 px', () => {
    expect(containers[0]).toEqual(threshold(LONG_EM))
    expect(css).toMatch(/@container \(max-width: calc\(15\.4rem \+ 76px\)\) \{\s*\.capture-tile--long \.capture-tile__whole/)
  })

  it('las demás, enteras mientras quepa «momento»: su corte, con 14 px', () => {
    expect(containers[1]).toEqual(threshold(WHOLE_EM))
  })

  it('una columna solo cuando ni el trozo más largo cabe en un tercio: el último corte, con 14 px', () => {
    expect(containers[2]).toEqual(threshold(CHUNK_EM))
  })

  it('a 360 dp (320 de hoja), «Se ha des-/pertado» y «Foto o momento» entera; a 412 dp (372), todo entero', () => {
    const at = (c: { rem: number; fixed: number }) => c.rem * 16 + c.fixed
    expect(320).toBeLessThanOrEqual(at(containers[0]))
    expect(372).toBeGreaterThan(at(containers[0]))
    expect(320).toBeGreaterThan(at(containers[1]))
    expect(320).toBeGreaterThan(at(containers[2]))
  })

  it('cada loseta en cristal semiopaco de su color; durmiendo, la del sueño en cristal de noche', () => {
    const tile = rule('.capture-tile')
    expect(tile).toMatch(/background:\s*var\(--cat-tile-bg\)/)
    expect(tile).toMatch(/box-shadow:\s*var\(--cat-tile-shadow\)/)
    expect(tile).toMatch(/border:\s*1px solid var\(--cat-tile-edge\)/)
    expect(tile).not.toMatch(/--cat-soft/)
    const asleep = rule(".capture-tile.cat-sleep[aria-pressed='true']")
    expect(asleep).toMatch(/background:\s*var\(--night-tile-bg\)/)
    expect(asleep).toMatch(/border-color:\s*var\(--night-tile-edge\)/)
    expect(asleep).toMatch(/box-shadow:\s*var\(--night-tile-shadow\)/)
    expect(asleep).toMatch(/color:\s*var\(--night-ink\)/)
  })

  it('sin desenfoque: la hoja se arrastra', () => {
    expect(css).not.toMatch(/backdrop-filter/)
  })
})
