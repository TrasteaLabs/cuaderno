import { describe, expect, it } from 'vitest'
import { removedMessage, TYPE_LABEL, visitKindLabel } from './kinds'
import { ALL_SPECS } from './types/registry'
import { addDays, today } from './dates'

describe('Etiqueta de una visita (D49)', () => {
  it('lo que aún no ha llegado es una cita, sin tipo; lo pasado, su tipo', () => {
    expect(visitKindLabel({ date: addDays(today(), 3), time: null, data: { kind: 'revision' } })).toBe('Cita')
    expect(visitKindLabel({ date: addDays(today(), -3), time: null, data: { kind: 'revision' } })).toBe('Revisión')
    expect(visitKindLabel({ date: null, time: null, data: { kind: 'urgencias' } })).toBe('Urgencias')
  })
})

describe('el aviso al eliminar concuerda en cada tipo', () => {
  const FEMININE = ['health', 'medication', 'measurement', 'vaccine', 'health_fact', 'monthly', 'daily', 'interview', 'word', 'dose', 'question']

  it.each(ALL_SPECS.map((s) => s.type))('%s', (type) => {
    expect(removedMessage(type)).toBe(`${TYPE_LABEL[type]} ${FEMININE.includes(type) ? 'eliminada' : 'eliminado'}`)
  })
})
