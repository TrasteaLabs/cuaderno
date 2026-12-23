/**
 * H2: los iconos son Material Symbols Rounded, recortada y dentro de la app (encargo 001, P2; plan «Letra e iconos»).
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ICON_CODEPOINTS, ICON_NAMES_HASH } from './codepoints.gen'
import { ICON_NAMES } from './names'

const SRC = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const FONT = new URL('../fonts/material-symbols-rounded.woff2', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

/** El mismo cálculo que `scripts/build-fonts.mjs`. */
export const namesHash = (names: readonly string[]) => createHash('sha256').update(names.join('\n')).digest('hex').slice(0, 16)

// Recorre todo src/: con el PC cargado puede pasar de los 5 s de fábrica.
describe('iconos', { timeout: 20_000 }, () => {
  it('no queda ningún import de Phosphor en src/', () => {
    const PHOSPHOR = ['@phosphor', 'icons/react'].join('-')
    const offenders = walk(SRC)
      .filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith('icons.test.ts'))
      .filter((f) => readFileSync(f, 'utf8').includes(PHOSPHOR))
      .map((f) => relative(SRC, f).split(sep).join('/'))
    expect(offenders).toEqual([])
  })

  it('cada IconName tiene su codepoint en la zona privada', () => {
    for (const name of ICON_NAMES) {
      const cp = ICON_CODEPOINTS[name]
      expect(cp, name).toBeGreaterThanOrEqual(0xe000)
      expect(cp, name).toBeLessThanOrEqual(0x10ffff)
    }
    expect(Object.keys(ICON_CODEPOINTS).sort()).toEqual([...ICON_NAMES].sort())
  })

  it('la fuente recortada es la de esta lista (si falla: npm run build:fonts)', () => {
    expect(ICON_NAMES_HASH).toBe(namesHash(ICON_NAMES))
  })

  it('no hay nombres repetidos', () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length)
  })

  it('la fuente pesa 150 KB o menos', () => {
    expect(statSync(FONT).size).toBeLessThanOrEqual(150 * 1024)
  })

  // Los iconos eran <svg> de Phosphor y ahora son <span class="icon">: una regla que aún diga `svg` ya no pinta nada
  // (el color, el tamaño o la animación se pierden sin que nada falle). Solo quedan las figuras que sí son SVG.
  it('ninguna regla de CSS apunta a `svg` salvo las figuras de verdad', () => {
    const FIGURES = ['.growth-chart', '.arc']
    const stale = walk(SRC)
      .filter((f) => f.endsWith('.css'))
      .flatMap((f) =>
        [...readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)]
          .flatMap((m) => m[1].split(',').map((s) => s.trim()))
          .filter((sel) => /(^|[\s>+~])svg\b/.test(sel.replace(/:is\(svg, \.icon\)/g, '')) && !FIGURES.some((p) => sel.startsWith(p)))
          .map((sel) => `${relative(SRC, f).split(sep).join('/')}: ${sel}`),
      )
    expect(stale).toEqual([])
  })
})
