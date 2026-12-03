import { describe, expect, it } from 'vitest'
import type { JsonSchema } from '../provider'
import { isIsoDate, readArgs } from './args'

const schema: JsonSchema = {
  type: 'object',
  properties: {
    text: { type: 'string', maxLength: 5 },
    limit: { type: 'integer', minimum: 1, maximum: 30 },
    ratio: { type: 'number' },
    on: { type: 'boolean' },
    kind: { type: 'string', enum: ['a', 'b'] },
    types: { type: 'array', items: { type: 'string', enum: ['x', 'y'] } },
  },
  required: ['text'],
}

describe('Los argumentos de las herramientas', () => {
  it('acepta lo que cumple el esquema y quita lo que no está en él', () => {
    expect(readArgs(schema, { text: 'hola', limit: 3, ratio: 1.5, on: true, kind: 'a', types: ['x'], extra: 1 })).toEqual({
      ok: true,
      value: { text: 'hola', limit: 3, ratio: 1.5, on: true, kind: 'a', types: ['x'] },
    })
  })

  it('sin argumentos, un objeto vacío vale si nada es obligatorio', () => {
    expect(readArgs({ type: 'object', properties: {} }, undefined)).toEqual({ ok: true, value: {} })
    expect(readArgs({ type: 'object', properties: {} }, null)).toEqual({ ok: true, value: {} })
  })

  it.each([
    ['falta uno obligatorio', {}],
    ['tipo equivocado', { text: 3 }],
    ['demasiado largo', { text: 'abcdef' }],
    ['entero con decimales', { text: 'a', limit: 2.5 }],
    ['por encima del máximo', { text: 'a', limit: 31 }],
    ['por debajo del mínimo', { text: 'a', limit: 0 }],
    ['fuera de la lista', { text: 'a', kind: 'c' }],
    ['lista con un valor que no vale', { text: 'a', types: ['x', 'z'] }],
    ['no es una lista', { text: 'a', types: 'x' }],
    ['no es un objeto', 'texto'],
    ['JSON que no se pudo leer', { _raw: '{text:' }],
  ])('rechaza: %s', (_, args) => {
    const r = readArgs(schema, args)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/\S/)
  })

  it('isIsoDate solo da por buenas fechas de verdad', () => {
    expect(isIsoDate('2026-03-03')).toBe(true)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('3/3/2026')).toBe(false)
    expect(isIsoDate(20260303)).toBe(false)
  })
})
