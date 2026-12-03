import { describe, expect, it } from 'vitest'
import { isStale, reviewedRange, revisionSummary } from './stale'

describe('isStale', () => {
  it('a los 365 días todavía no; a los 366, sí', () => {
    expect(isStale('2026-10-08', '2027-10-08')).toBe(false)
    expect(isStale('2026-10-08', '2027-10-09')).toBe(true)
  })
})

describe('reviewedRange', () => {
  it('una fecha sola, en el mismo mes, en dos meses y en dos años', () => {
    expect(reviewedRange('2026-10-08', '2026-10-08')).toBe('el 8 oct 2026')
    expect(reviewedRange('2026-10-08', '2026-10-26')).toBe('entre el 8 y el 26 oct 2026')
    expect(reviewedRange('2026-10-08', '2026-11-02')).toBe('entre el 8 oct y el 2 nov 2026')
    expect(reviewedRange('2026-12-20', '2027-01-15')).toBe('entre el 20 dic 2026 y el 15 ene 2027')
  })
})

describe('revisionSummary', () => {
  const blocks = [
    { id: 'vacunas', label: 'vacunas', reviewedAt: '2026-10-08', every: 'enero' as const },
    { id: 'desarrollo', label: 'desarrollo', reviewedAt: '2026-10-19', every: 'anual' as const },
  ]

  it('dice entre qué fechas se revisaron y el mes de la próxima', () => {
    expect(revisionSummary('2026-10-26', blocks)).toEqual({ from: '2026-10-08', to: '2026-10-19', next: '2027-01', pending: false, stale: [] })
  })

  it('pasado el mes de la próxima, la revisión queda pendiente', () => {
    expect(revisionSummary('2027-02-01', blocks)).toMatchObject({ next: '2027-01', pending: true, stale: [] })
    expect(revisionSummary('2027-01-31', blocks)).toMatchObject({ pending: false })
  })

  it('las que pasan de un año, por su nombre', () => {
    expect(revisionSummary('2027-10-15', blocks).stale).toEqual(['vacunas'])
  })
})
