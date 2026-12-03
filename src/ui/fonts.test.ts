/**
 * H2: Google Sans Flex dentro de la app y para toda la interfaz; sin la letra de Salvia; las serif solo en sus momentos
 * (encargo 001, plan «Letra e iconos»).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}
const rel = (f: string) => relative(SRC, f).split(sep).join('/')
const FILES = walk(SRC).filter((f) => !/\.test\.tsx?$/.test(f))
const CSS = FILES.filter((f) => f.endsWith('.css'))

/** Los momentos de cada segunda letra (DISENO.md, D82). El álbum es papel impreso (D34) y no cambia. */
const MOMENTS: Record<string, string[]> = {
  // Su nombre en las cabeceras de Hoy y Lucía (y su inicial cuando no hay foto, también en la hoja de hermanos, 017) y el título de las guías
  '--font-serif': ['.tab-header--hero .tab-header__title', '.tab-header__initial', '.nav__avatar', '.row__face', '.art-her__avatar', '.art__title'],
  // Las cartas y su voz
  '--font-letter': [
    '.input--letter',
    '.tl-item__letter',
    '.memory__letter',
    '.memory__sign',
    '.memory__title--letter',
    '.tile__quote',
    '.memory__answer',
  ],
  // Los álbumes y las notas pegadas: solo en album.css
  '--font-hand': [],
}
const PAPER = ['ui/album.css']

describe('letra (H2)', () => {
  it('la letra de Salvia no queda en src/', () => {
    const hits = FILES.filter((f) => !/\.woff2$/.test(f) && new RegExp('nun' + 'ito', 'i').test(readFileSync(f, 'utf8'))).map(rel)
    expect(hits).toEqual([])
  })

  it('@font-face solo apunta a ficheros locales', () => {
    const remote: string[] = []
    for (const f of CSS) {
      for (const face of readFileSync(f, 'utf8').matchAll(/@font-face\s*\{([^}]*)\}/g)) {
        for (const u of face[1].matchAll(/url\(\s*['"]?([^'")]+)/g)) if (/^(https?:)?\/\//.test(u[1])) remote.push(`${rel(f)}: ${u[1]}`)
      }
    }
    expect(remote).toEqual([])
    const fonts = readFileSync(join(SRC, 'ui/fonts.css'), 'utf8')
    expect(fonts).toMatch(/font-family:\s*'Google Sans Flex'/)
    expect(fonts).toMatch(/url\('\.\/fonts\/google-sans-flex\.woff2'\)/)
  })

  it('google-sans-flex.woff2 pesa 250 KB o menos', () => {
    const size = statSync(join(SRC, 'ui/fonts/google-sans-flex.woff2')).size
    expect(size).toBeGreaterThan(20 * 1024)
    expect(size).toBeLessThanOrEqual(250 * 1024)
  })

  it('la interfaz va en Google Sans Flex', () => {
    const tokens = readFileSync(join(SRC, 'ui/tokens.css'), 'utf8')
    expect(tokens).toMatch(/--font-ui:\s*'Google Sans Flex'/)
    expect(readFileSync(join(SRC, 'ui/base.css'), 'utf8')).toMatch(/body \{[^}]*font-family: var\(--font-ui\)/)
  })

  it('--font-serif, --font-letter y --font-hand solo en los selectores permitidos', () => {
    const outside: string[] = []
    for (const f of CSS) {
      const name = rel(f)
      if (name === 'ui/tokens.css' || PAPER.includes(name)) continue
      const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        for (const [token, allowed] of Object.entries(MOMENTS)) {
          if (!rule[2].includes(`var(${token})`)) continue
          for (const sel of rule[1].split(',').map((s) => s.trim().replace(/\s+/g, ' '))) {
            if (!allowed.includes(sel)) outside.push(`${name}: ${sel} usa ${token}`)
          }
        }
      }
    }
    for (const f of FILES.filter((x) => /\.tsx?$/.test(x))) {
      const text = readFileSync(f, 'utf8')
      if (/var\(--font-(serif|letter|hand)\)/.test(text)) outside.push(`${rel(f)}: usa una segunda letra en línea`)
      if (/className=[^>]*\bserif\b/.test(text)) outside.push(`${rel(f)}: clase «serif»`)
    }
    expect(outside).toEqual([])
  })
})
