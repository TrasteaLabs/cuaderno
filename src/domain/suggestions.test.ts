import { describe, expect, it } from 'vitest'
import { stageSuggestions } from './suggestions'

const base = { day: '2027-05-10', birthDate: '2027-01-05', triedFoodIds: new Set<string>() }

describe('Sugerencias para su etapa', () => {
  it('a los 6 meses sin medidas recientes: medir (la idea de alimento va aparte, D26)', () => {
    const s = stageSuggestions({ ...base, months: 6, lastMeasurement: '2027-03-20' })
    expect(s.map((x) => x.id)).toEqual(['medir'])
    expect(s[0].detail).toBe('La última medida es de hace 51 días')
  })

  it('con una medida reciente no insiste', () => {
    expect(stageSuggestions({ ...base, months: 6, lastMeasurement: '2027-05-01' }).map((x) => x.id)).toEqual([])
  })

  // 003 P1: con su fecha, no solo con su edad (fechas concretas, DISENO.md).
  it('a los 4 meses avisa de cuándo empezará a comer, con la fecha de sus 6 meses y sin «pronto»', () => {
    const s = stageSuggestions({ ...base, months: 4, lastMeasurement: '2027-05-01' })
    expect(s.map((x) => x.id)).toEqual(['comer-a-los-6'])
    expect(s[0].title).toBe('El 5 de julio, a los 6 meses, podrá empezar a comer')
  })

  it('la fecha de sus 6 meses no se sale del mes (nacida un 31)', () => {
    const s = stageSuggestions({ ...base, birthDate: '2026-08-31', months: 4, lastMeasurement: '2027-05-01' })
    expect(s[0].title).toBe('El 28 de febrero, a los 6 meses, podrá empezar a comer')
  })

  it('antes de nacer no sugiere nada', () => {
    expect(stageSuggestions({ ...base, months: -1, lastMeasurement: null })).toEqual([])
  })
})
