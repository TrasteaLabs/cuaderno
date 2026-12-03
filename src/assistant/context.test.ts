import { describe, expect, it } from 'vitest'
import type { Entry } from '../domain/types'
import { buildContext } from './context'

const child = { id: 'c', type: 'child', date: '2026-03-03', data: { name: 'Vera', sex: 'f', born: true, birthDate: '2026-03-03', ids: [] } } as unknown as Entry<'child'>

describe('El contexto de cada pregunta (H27; 006 H9)', () => {
  it('lleva el día y la hora del móvil', () => {
    const text = buildContext({ child, now: new Date('2026-11-12T17:30:00'), facts: [] })
    expect(text.split('\n').slice(0, 2)).toEqual(['Hoy es 2026-11-12.', 'Ahora son las 17:30.'])
  })

  it('dice si es niña, niño o si no lo han dicho, para que hable de él como toca (016)', () => {
    const at = new Date('2026-11-12T17:30:00')
    const as = (sex: 'f' | 'm' | null) => buildContext({ child: { ...child, data: { ...child.data, sex } }, now: at, facts: [] })
    expect(as('f')).toContain('Es niña.')
    expect(as('m')).toContain('Es niño.')
    expect(as(null)).toContain('No han dicho si es niña o niño.')
    expect(as(null)).not.toMatch(/Es niñ/)
  })

  it('con hermanos, dice cómo se llaman (solo el nombre) y que lo leído es solo de ella (017)', () => {
    const at = new Date('2026-11-12T17:30:00')
    const text = buildContext({ child, now: at, facts: [], siblings: ['Hugo', 'Leo'] })
    expect(text).toContain('Tiene hermanos en el cuaderno: Hugo, Leo. Lo que preguntan y lo que lees es solo de Vera.')
  })

  it('sin hermanos, el contexto queda como antes (017)', () => {
    const at = new Date('2026-11-12T17:30:00')
    const base = buildContext({ child, now: at, facts: [] })
    expect(buildContext({ child, now: at, facts: [], siblings: [] })).toBe(base)
    expect(base).not.toContain('hermanos')
  })

  it('a medianoche y media, la hora con su cero', () => {
    expect(buildContext({ child: null, now: new Date('2026-11-13T00:30:00'), facts: [] })).toContain('Ahora son las 00:30.')
  })
})
