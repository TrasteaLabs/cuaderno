import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
const { countHandValues } = (await import(/* @vite-ignore */ new URL('../../scripts/check-tokens.mjs', import.meta.url).href)) as {
  countHandValues: (source: string, file: string) => { line: number; kind: string; text: string }[]
}

const raw = readFileSync(new URL('./rows.css', import.meta.url), 'utf8')
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '')

describe('rows.css', () => {
  // Revisión de la 2.2.0: una lista agrupada (`.group`) con filas (`.row`) y sin `.list` dejaba la raya bajo la última.
  it('la última fila de una lista agrupada no lleva raya debajo, sea `.grow` o `.row`', () => {
    const rule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => /border-bottom:\s*0/.test(m[2]) && m[1].includes('.group > li:last-child > .row'))
    expect(rule?.[1]).toContain('.group > .row:last-child')
  })

  // P4 (H1): ningún valor a mano.
  it('no lleva ningún valor a mano (check:tokens en 0)', () => {
    expect(countHandValues(raw, 'src/ui/rows.css')).toEqual([])
  })

  // P4: la lista agrupada es cristal (glass.css); rows.css no le pone un fondo propio que lo tape.
  it('la lista agrupada no lleva fondo propio', () => {
    const group = css.match(/(?:^|\})\s*\.group\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(group).not.toMatch(/background/)
  })
})
