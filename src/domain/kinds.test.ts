import { describe, expect, it } from 'vitest'
import { visitKindLabel } from './kinds'
import { addDays, today } from './dates'

describe('Etiqueta de una visita (D49)', () => {
  it('lo que aún no ha llegado es una cita, sin tipo; lo pasado, su tipo', () => {
    expect(visitKindLabel({ date: addDays(today(), 3), time: null, data: { kind: 'revision' } })).toBe('Cita')
    expect(visitKindLabel({ date: addDays(today(), -3), time: null, data: { kind: 'revision' } })).toBe('Revisión')
    expect(visitKindLabel({ date: null, time: null, data: { kind: 'urgencias' } })).toBe('Urgencias')
  })
})
