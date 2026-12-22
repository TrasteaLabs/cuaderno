import { describe, expect, it } from 'vitest'
import { removedMessage, summarize, TYPE_LABEL, visitKindLabel } from './kinds'
import { ALL_SPECS } from './types/registry'
import { addDays, today } from './dates'
import type { Entry, SleepWake } from './types'

describe('Etiqueta de una visita (D49)', () => {
  it('lo que aún no ha llegado es una cita, sin tipo; lo pasado, su tipo', () => {
    expect(visitKindLabel({ date: addDays(today(), 3), time: null, data: { kind: 'revision' } })).toBe('Cita')
    expect(visitKindLabel({ date: addDays(today(), -3), time: null, data: { kind: 'revision' } })).toBe('Revisión')
    // La de hoy sin hora: cita si se apuntó antes de hoy; si no, una consulta de hoy.
    const now = { date: today(), time: null, data: { kind: 'revision' as const } }
    expect(visitKindLabel({ ...now, createdAt: new Date(`${addDays(today(), -1)}T10:00`).toISOString() })).toBe('Cita')
    expect(visitKindLabel({ ...now, createdAt: new Date().toISOString() })).toBe('Revisión')
    expect(visitKindLabel({ date: null, time: null, data: { kind: 'urgencias' } })).toBe('Urgencias')
  })
})

describe('La ficha de un sueño (D115)', () => {
  const at = (day: number, h: number, m = 0) => new Date(2027, 2, day, h, m).toISOString()
  const title = (start: string, end: string, wakes: SleepWake[] = []) => summarize({ type: 'sleep', data: { start, end, kind: 'siesta', wakes } } as unknown as Entry<'sleep'>).title
  it('se llama como en Sueño: la que empieza a las 18:45 y llega a la mañana es la noche, y puede ser la noche y una siesta', () => {
    expect(title(at(19, 18, 45), at(20, 7))).toBe('Noche · 12 h 15 min')
    expect(title(at(20, 13), at(20, 14))).toBe('Siesta · 1 h')
    expect(title(at(19, 21), at(20, 11), [{ start: at(20, 7), end: at(20, 10) }])).toBe('Noche y siesta · 11 h')
  })
})

describe('el aviso al eliminar concuerda en cada tipo', () => {
  const FEMININE = ['health', 'medication', 'measurement', 'vaccine', 'health_fact', 'monthly', 'daily', 'interview', 'word', 'dose', 'question']

  it.each(ALL_SPECS.map((s) => s.type))('%s', (type) => {
    expect(removedMessage(type)).toBe(`${TYPE_LABEL[type]} ${FEMININE.includes(type) ? 'eliminada' : 'eliminado'}`)
  })
})
