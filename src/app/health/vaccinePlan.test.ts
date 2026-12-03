import { describe, expect, it } from 'vitest'
import { vaccineUpcoming } from './vaccinePlan'
import type { Entry } from '../../domain/types'

describe('Las vacunas en lo próximo', () => {
  const birth = '2026-08-26' // las de los 2 meses tocan el 26 de octubre
  const kid = { data: { birthDate: birth, vaccinePlan: 'andalucia' } } as Entry<'child'>

  it('las de mañana dicen «mañana», no «en 1 días»', () => {
    const vac = vaccineUpcoming(kid, '2026-10-25', []).find((u) => u.id === 'vac-2')!
    expect(vac.detail).toMatch(/ · mañana$/)
  })

  it('más adelante, en días; el mismo día, que tocan hoy', () => {
    expect(vaccineUpcoming(kid, '2026-10-20', []).find((u) => u.id === 'vac-2')!.detail).toMatch(/ · en 6 días$/)
    expect(vaccineUpcoming(kid, '2026-10-26', []).find((u) => u.id === 'vac-2')!.detail).toMatch(/ · tocan hoy$/)
  })
})
