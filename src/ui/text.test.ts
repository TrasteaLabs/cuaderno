import { describe, expect, it } from 'vitest'
import { keep } from './text'

const nb = (s: string) => s.replace(/_/g, ' ')

describe('keep: lo que no se parte al cambiar de línea', () => {
  it('una cifra con su unidad y el día con su mes', () => {
    expect(keep('9,6 kg · 77,5 cm · PC 45,9 cm · 23 oct')).toBe(nb('9,6_kg · 77,5_cm · PC_45,9_cm · 23_oct'))
    expect(keep('15 meses y 3 días')).toBe(nb('15_meses y 3_días'))
  })

  it('el número de una dosis con su vacuna y el año con su mes', () => {
    expect(keep('Sin registrar: Triple vírica 2, Varicela 2 · desde el 25 oct 2025')).toBe(nb('Sin registrar: Triple vírica_2, Varicela_2_· desde el 25_oct_2025'))
    expect(keep('Nació el 19 de octubre de 2026')).toBe(nb('Nació el 19_de octubre de_2026'))
  })
})
