import { describe, expect, it } from 'vitest'
import { keyTail, maskKey, scrubKey } from './key'

const KEY = 'sk-inventada-0000-abcd-WXYZ'

describe('La clave (H4)', () => {
  it('maskKey deja a la vista solo los 4 últimos', () => {
    expect(maskKey(KEY)).toBe('····WXYZ')
    expect(maskKey(KEY)).not.toContain('abcd')
    expect(keyTail(KEY)).toBe('WXYZ')
  })

  it('scrubKey la quita de un texto que la lleva varias veces', () => {
    const text = `Error con ${KEY}: la cabecera era x-api-key=${KEY} y de nuevo ${KEY}.`
    const out = scrubKey(text, KEY)
    expect(out).not.toContain(KEY)
    expect(out).not.toContain('inventada')
    expect(out.match(/\[clave\]/g)).toHaveLength(3)
  })

  it('sin clave, el texto queda igual', () => {
    expect(scrubKey('hola', null)).toBe('hola')
    expect(scrubKey('hola', '')).toBe('hola')
  })

  it('una clave con caracteres de expresión regular se quita igual', () => {
    const odd = 'a+b*c?(d)[e]$'
    expect(scrubKey(`x ${odd} y`, odd)).toBe('x [clave] y')
  })
})
