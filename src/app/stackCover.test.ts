import { describe, expect, it } from 'vitest'
import { coverIndex, type CoverLayer } from './stackCover'

const screen = (index: number, leaving = false): CoverLayer => ({ index, opaque: true, leaving })
const sheet = (index: number, leaving = false): CoverLayer => ({ index, opaque: false, leaving })

describe('coverIndex: lo que queda tapado en la pila (014)', () => {
  it('sin nada apilado, o con una sola pantalla entrando, la pestaña se ve', () => {
    expect(coverIndex([])).toBe(-1)
    expect(coverIndex([screen(0)])).toBe(-1)
  })

  it('pantalla sobre pantalla: la de debajo tapa la pestaña (el hueco del eje X ya no la deja asomar)', () => {
    expect(coverIndex([screen(0), screen(1)])).toBe(0)
  })

  it('dos atrás seguidos y otra abierta mientras salen: la que entra no tapa; la de debajo se ve', () => {
    // [A, B, C] → atrás, atrás → [A] con B y C saliendo → se abre D (índice 1) desde A.
    expect(coverIndex([screen(0), screen(1), screen(1, true), screen(2, true)])).toBe(0)
  })

  it('volviendo de la de arriba: la que se va no tapa, la de debajo sí', () => {
    expect(coverIndex([screen(0), screen(1, true)])).toBe(0)
  })

  it('volviendo a la pestaña: la que se va no tapa, la pestaña se ve', () => {
    expect(coverIndex([screen(0, true)])).toBe(-1)
  })

  it('dos atrás seguidos: las dos que se van dejan ver la primera, que tapa la pestaña', () => {
    expect(coverIndex([screen(0), screen(1, true), screen(2, true)])).toBe(0)
  })

  it('una hoja no tapa: la pantalla que tiene debajo sigue viéndose y es la que tapa', () => {
    expect(coverIndex([screen(0), sheet(1)])).toBe(0)
    expect(coverIndex([sheet(0)])).toBe(-1)
    expect(coverIndex([screen(0), sheet(1), screen(2)])).toBe(0)
  })

  it('una pantalla sobre una hoja sobre la pestaña: no hay nada que tape la pestaña', () => {
    expect(coverIndex([sheet(0), screen(1)])).toBe(-1)
  })
})
