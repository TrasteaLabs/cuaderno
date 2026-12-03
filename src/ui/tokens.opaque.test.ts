/**
 * H4: con «Reducir transparencia», con `prefers-reduced-transparency` o sin soporte de desenfoque, nada usa
 * `backdrop-filter`. Los tres bloques opacos de tokens.css ponen `--glass-blur: none`, y todo
 * `backdrop-filter` de src/ pasa por `var(--glass-blur)`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const tokens = readFileSync(join(SRC, 'ui/tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

/** El cuerpo del bloque que sigue a `head` (con su llave de apertura), contando llaves anidadas. */
function bodyAfter(head: string): string {
  const at = tokens.indexOf(head)
  if (at < 0) throw new Error(`No encuentro ${head}`)
  let i = tokens.indexOf('{', at)
  const start = i + 1
  let depth = 1
  while (depth > 0) {
    i++
    if (tokens[i] === '{') depth++
    if (tokens[i] === '}') depth--
  }
  return tokens.slice(start, i)
}

describe('versión opaca (H4)', () => {
  const blocks = {
    'Reducir transparencia (ajuste)': bodyAfter(":root[data-transparency='reduced'],"),
    'prefers-reduced-transparency': bodyAfter('@media (prefers-reduced-transparency: reduce)'),
    'sin soporte de backdrop-filter': bodyAfter('@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))'),
    // Cristal 1.6 (encargo 012): «más contraste» del sistema, igual que reducir transparencia.
    'prefers-contrast: more': bodyAfter('@media (prefers-contrast: more)'),
  }
  for (const [name, body] of Object.entries(blocks)) {
    it(`${name}: --glass-blur: none y el cristal en su material opaco`, () => {
      expect(body).toMatch(/--glass-blur:\s*none;/)
      expect(body).toMatch(/--glass-1:\s*var\(--opaque\);/)
      expect(body).toMatch(/--glass-2:\s*var\(--opaque\);/)
    })
  }

  for (const head of ['@media (prefers-reduced-transparency: reduce)', '@media (prefers-contrast: more)', '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))']) {
    it(`${head.slice(0, 40)}…: también gana en oscuro (repite los selectores del oscuro, que pesan más que :root)`, () => {
      const at = tokens.indexOf(head)
      const selectors = tokens.slice(tokens.indexOf('{', at) + 1, tokens.indexOf('{', tokens.indexOf('{', at) + 1))
      expect(selectors).toContain(":root:not([data-theme='light'])")
      expect(selectors).toContain(":root[data-theme='dark']")
      // Y va después de los bloques del oscuro, para ganarles a igual peso.
      expect(at).toBeGreaterThan(tokens.indexOf(":root[data-theme='dark'] {"))
    })
  }

  it('con más contraste, además, el borde marcado (el tono del texto terciario) y después de trabajo y noche', () => {
    const body = bodyAfter('@media (prefers-contrast: more)')
    expect(body).toMatch(/--glass-edge:\s*var\(--ink-3\);/)
    expect(body).toMatch(/--glass-shine:\s*var\(--ink-3\);/)
    expect(body).toContain('[data-scene]')
    expect(body).toContain('[data-night]')
    expect(tokens.indexOf('@media (prefers-contrast: more)')).toBeGreaterThan(tokens.indexOf('[data-night] {'))
  })

  it('el ajuste y los bloques opacos también alcanzan a trabajo y noche', () => {
    expect(tokens).toMatch(/:root\[data-transparency='reduced'\] \[data-scene\]/)
    expect(tokens).toMatch(/:root\[data-transparency='reduced'\] \[data-night\]/)
    // Van después de trabajo y noche para ganarles en la cascada
    expect(tokens.indexOf("@media (prefers-reduced-transparency")).toBeGreaterThan(tokens.indexOf('[data-night] {'))
  })

  it('todo backdrop-filter de src/ usa var(--glass-blur)', () => {
    const bad: string[] = []
    for (const file of walk(SRC)) {
      if (!/\.(css|tsx?)$/.test(file) || /\.test\.tsx?$/.test(file) || file.endsWith('tokens.css')) continue
      const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      for (const m of text.matchAll(/(?:-webkit-)?backdrop-?[fF]ilter\s*:\s*([^;\n}]+)/g)) {
        const value = m[1].trim().replace(/['",]/g, '').trim()
        if (value !== 'var(--glass-blur)' && value !== 'none') bad.push(`${relative(SRC, file)}: ${m[0].trim()}`)
      }
    }
    expect(bad).toEqual([])
  })
})
