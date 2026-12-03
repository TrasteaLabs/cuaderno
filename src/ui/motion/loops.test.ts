/**
 * 011 (Cristal 1.4 §10): todo lo que se repite sin fin (`infinite`) se para con «menos animaciones», venga del sistema
 * o del ajuste de la app (`:root[data-motion='reduced']`). Lo garantiza que su duración sea uno de los tokens de bucle
 * y que esos tokens valgan 0 en los dos bloques de menos animaciones de tokens.css.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const LOOP_TOKENS = ['--dur-pulse', '--dur-blink', '--dur-spin']

function cssFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) cssFiles(p, out)
    else if (p.endsWith('.css')) out.push(p)
  }
  return out
}

/** Cada declaración `animation` o `animation-iteration-count` que se repite sin fin, con su fichero. */
function infiniteDecls(css: string): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  return [...clean.matchAll(/(?:^|[;{\s])(animation(?:-iteration-count)?)\s*:\s*([^;}]*\binfinite\b[^;}]*)/g)].map((m) => `${m[1]}: ${m[2].trim()}`)
}

/** Las declaraciones de un bloque cuyo selector o condición empieza así (el primero que aparezca). */
function blockAfter(css: string, opener: string): string {
  const at = css.indexOf(opener)
  if (at < 0) throw new Error(`No encuentro ${opener}`)
  let depth = 0
  let start = -1
  for (let i = css.indexOf('{', at); i < css.length; i++) {
    if (css[i] === '{') {
      if (depth === 0) start = i + 1
      depth++
    } else if (css[i] === '}') {
      depth--
      if (depth === 0) return css.slice(start, i)
    }
  }
  throw new Error(`Bloque sin cerrar: ${opener}`)
}

describe('los bucles se paran con menos animaciones (011)', () => {
  it('la búsqueda caza lo que promete', () => {
    expect(infiniteDecls('.a { animation: pulse var(--dur-pulse) var(--ease-house) infinite; }')).toHaveLength(1)
    expect(infiniteDecls('.a{animation-iteration-count:infinite}')).toHaveLength(1)
    expect(infiniteDecls('.a { animation: pulse var(--dur) var(--ease-house); }')).toHaveLength(0)
  })

  it('toda animación infinite dura uno de los tokens de bucle', () => {
    const bad: string[] = []
    let seen = 0
    for (const f of cssFiles(join(root, 'src'))) {
      for (const d of infiniteDecls(readFileSync(f, 'utf8'))) {
        seen++
        if (d.startsWith('animation-iteration-count') || !LOOP_TOKENS.some((t) => d.includes(`var(${t})`))) bad.push(`${relative(root, f).split(sep).join('/')}: ${d}`)
      }
    }
    expect(seen).toBeGreaterThan(5)
    expect(bad).toEqual([])
  })

  it('los tokens de bucle valen 0 con la preferencia del sistema y con el ajuste de la app', () => {
    const css = readFileSync(join(root, 'src/ui/tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const system = blockAfter(css, '@media (prefers-reduced-motion: reduce)')
    const app = blockAfter(css, ":root[data-motion='reduced']")
    for (const t of LOOP_TOKENS) {
      expect(system, `${t} en el sistema`).toMatch(new RegExp(`${t}:\\s*0ms;`))
      expect(app, `${t} en el ajuste`).toMatch(new RegExp(`${t}:\\s*0ms;`))
    }
  })
})
