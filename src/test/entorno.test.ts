import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Los tests corren igual en cualquier máquina (021): en el PC, en España y en español; en GitHub, en UTC y en inglés.
 * La zona la fija `vite.config.ts` (`test.env.TZ`). El idioma no se puede fijar dentro de Node, así que la app nunca
 * depende del idioma del aparato: todo `Intl` y `toLocale…` lleva su idioma escrito.
 */
describe('el entorno de los tests', () => {
  it('va con la hora de España', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Madrid')
    expect(new Date('2026-01-15T12:00:00Z').getTimezoneOffset()).toBe(-60)
    expect(new Date('2026-07-15T12:00:00Z').getTimezoneOffset()).toBe(-120)
  })

  // Sin idioma: `new Intl.NumberFormat()`, `Intl.DateTimeFormat(undefined, …)`, `x.toLocaleString()`, `toLocaleDateString(undefined`.
  const NO_LOCALE = /\bIntl\.\w+\(\s*(\)|undefined\b)|\.toLocale(?:Date|Time)?String\(\s*(\)|undefined\b)/

  it('el patrón caza lo que promete', () => {
    for (const bad of ['new Intl.NumberFormat()', "Intl.DateTimeFormat(undefined, { month: 'long' })", 'n.toLocaleString()', 'd.toLocaleDateString(undefined)', 'd.toLocaleTimeString( )'])
      expect(bad).toMatch(NO_LOCALE)
    for (const ok of ["new Intl.NumberFormat('es-ES')", "Intl.DateTimeFormat('es', { month: 'long' })", "n.toLocaleString('es-ES')", "d.toLocaleDateString('es')"]) expect(ok).not.toMatch(NO_LOCALE)
  })

  it('la app no depende del idioma del aparato', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) walk(path)
        else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path)
      }
    }
    walk('src')
    const found = files.flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .flatMap((line, i) => (NO_LOCALE.test(line) ? [`${f}:${i + 1}`] : [])),
    )
    expect(found).toEqual([])
  })
})
