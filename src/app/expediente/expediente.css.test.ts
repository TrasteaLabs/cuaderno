/**
 * 003 P4 (fila 54 del inventario): en Lucía a 360 dp, la curvita de Crecimiento (96 px) dejaba 86 px al título y
 * «Crecimiento» pide 92, así que se partía en «Creci-miento». La curvita se va por debajo de 18,5 rem de fila (a 360 la
 * fila mide 17,9 rem; a 375, 18,9). Las consultas @container no admiten var(): el corte va a mano y este test lo fija.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./expediente.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

describe('expediente.css: la curvita de Crecimiento', () => {
  it('se va por debajo de 18,5 rem de fila, para que «Crecimiento» quepa entero a 360 dp', () => {
    const m = css.match(/@container\s*\(max-width:\s*([\d.]+)rem\)\s*\{\s*\.growth-spark\s*\{\s*display:\s*none/)
    expect(m?.[1]).toBe('18.5')
  })

  it('a 375 dp sigue a la vista (la fila mide unos 18,9 rem)', () => {
    const cut = parseFloat(css.match(/@container\s*\(max-width:\s*([\d.]+)rem\)\s*\{\s*\.growth-spark/)?.[1] ?? 'NaN')
    // 375 px de pantalla menos los 73 px de márgenes y relleno de la fila, en rem de 16 px.
    expect(cut).toBeLessThan((375 - 73) / 16)
  })
})
