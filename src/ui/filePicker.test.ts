// @vitest-environment jsdom
/**
 * Los vídeos no se podían añadir en Android: el selector se vaciaba nada más elegir y el archivo, que aún esperaba
 * a que se eligiera su fragmento, se quedaba sin permiso de lectura. Los selectores se vacían antes de abrir.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { openPicker } from './filePicker'

/** Vaciar un selector al elegir: `e.target.value = ''` o `e.currentTarget.value = ''`. */
const CLEARS_ON_CHANGE = /\b(?:target|currentTarget)\.value\s*=\s*(''|""|``)/

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return sources(p)
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : []
  })
}

describe('openPicker', () => {
  it('vacía el selector antes de abrirlo', () => {
    const input = document.createElement('input')
    input.type = 'file'
    const seen: string[] = []
    const set = vi.fn((v: string) => seen.push(`value=${v}`))
    Object.defineProperty(input, 'value', { configurable: true, get: () => '', set })
    input.click = () => seen.push('click')
    openPicker(input)
    expect(seen).toEqual(['value=', 'click'])
  })

  it('sin selector no hace nada', () => {
    expect(() => openPicker(null)).not.toThrow()
  })
})

describe('ningún selector se vacía después de elegir', () => {
  it('la expresión caza lo que promete', () => {
    expect(CLEARS_ON_CHANGE.test("onChange={(e) => void add(e.target.files).finally(() => (e.target.value = ''))}")).toBe(true)
    expect(CLEARS_ON_CHANGE.test('e.currentTarget.value = ""')).toBe(true)
    expect(CLEARS_ON_CHANGE.test('setTitle(e.target.value)')).toBe(false)
    expect(CLEARS_ON_CHANGE.test("input.value = ''")).toBe(false)
  })

  it('en el código de la app', () => {
    const bad = sources(join(process.cwd(), 'src')).filter((p) => CLEARS_ON_CHANGE.test(readFileSync(p, 'utf8')))
    expect(bad).toEqual([])
  })
})
