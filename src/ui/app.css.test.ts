import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8')

/** Cada regla con su selector, sin comentarios (basta para el CSS plano de la app). */
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }))

describe('app.css: nada se mueve solo (D61, D64)', () => {
  it('lo único que se repite sin fin es lo que está en curso: el latido del arco', () => {
    expect(rules.filter((r) => /infinite/.test(r.body)).map((r) => r.selector)).toEqual(['.arc__pulse'])
  })
})
