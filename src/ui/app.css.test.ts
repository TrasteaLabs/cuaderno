import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8')

/** Cada regla con su selector, sin comentarios (basta para el CSS plano de la app). */
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }))

describe('app.css: nada se mueve solo (D61, D64)', () => {
  it('la flecha de Sueño de hoy ya no late en bucle', () => {
    expect(css).not.toMatch(/@keyframes\s+nudge\b/)
    expect(rules.filter((r) => r.selector.includes('.sleep-now__more') && /infinite/.test(r.body))).toEqual([])
  })

  // Revisión de la 2.2.0 (decidido por la coordinación): una duración de los tokens tal cual, sin `calc` encima.
  it('el gesto de la flecha dura un token de duración tal cual (--dur-wide), sin cuentas sobre él', () => {
    const hint = rules.find((r) => r.selector === '.sleep-now__more.is-hinting .icon')!
    expect(hint.body).toMatch(/animation:\s*sleep-hint var\(--dur-wide\)/)
    expect(hint.body).not.toMatch(/calc\(/)
  })

  it('lo único que se repite sin fin es lo que está en curso: el latido del arco', () => {
    expect(rules.filter((r) => /infinite/.test(r.body)).map((r) => r.selector)).toEqual(['.arc__pulse'])
  })
})
