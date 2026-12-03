/**
 * 011 (Cristal 1.3, D24 de la casa): la capa de estado en CSS sustituye a la luz de contacto. Se vigila que esté,
 * que salga de tokens y que no quede rastro de la luz (fuera de los tests).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '')

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}
const rel = (p: string) => relative(root, p).split(sep).join('/')
const srcFiles = walk(join(root, 'src'))

describe('la capa de estado (011)', () => {
  const css = noComments(readFileSync(join(root, 'src/ui/state-layer.css'), 'utf8'))
  const tokens = noComments(readFileSync(join(root, 'src/ui/tokens.css'), 'utf8'))

  it('al pulsar, el 10 % del color del texto; con ratón, el 8 %; en tokens', () => {
    expect(tokens).toMatch(/--state-press:\s*10%;/)
    expect(tokens).toMatch(/--state-hover:\s*8%;/)
    expect(tokens).toMatch(/--state-layer:\s*linear-gradient\(color-mix\(in srgb, currentColor var\(--state-press\), transparent\)/)
    expect(css).toMatch(/:where\(button, a\[href\], \[role='button'\], \[role='tab'\], \[role='link'\]\)[^{]*:active\s*\{\s*background-image:\s*var\(--state-layer\);/)
    expect(css).toMatch(/:hover:not\(:active\)\s*\{\s*background-image:\s*var\(--state-layer-hover\);/)
  })

  it('ni en lo desactivado ni en lo marcado con data-light="off"', () => {
    expect(css).toMatch(/:not\(:disabled, \[aria-disabled='true'\], \[data-light='off'\]\):active/)
  })

  // Cristal 1.6, D27 de la casa (encargo 012): en la web, lo que se pulsa además se hunde, sin JavaScript.
  it('al pulsar se hunde a --sink-scale con la propiedad scale, en --dur-sink con --ease-out', () => {
    expect(css).toMatch(/:where\(button, a\[href\], \[role='button'\], \[role='tab'\], \[role='link'\]\)\s*\{\s*transition:\s*scale var\(--dur-sink\) var\(--ease-out\);/)
    expect(css).toMatch(/:not\(:disabled, \[aria-disabled='true'\], \[data-light='off'\], \[data-gesture\] \*, g\):active\s*\{\s*scale:\s*var\(--sink-scale\);/)
    // Con transform se pisaría el de cada pieza (el asa, el botón de apuntar): con scale se suma.
    expect(css).not.toMatch(/transform:\s*scale/)
  })

  it('con «menos animaciones» (sistema o app) no se hunde: todo scale va dentro de no-preference y sin data-motion', () => {
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\)\s*\{([^{}]*\{[^{}]*\})*\s*\}/g, '')
    expect(outside).not.toMatch(/\bscale:\s*var\(--sink-scale\)/)
    const inside = css.match(/@media \(prefers-reduced-motion: no-preference\)\s*\{(([^{}]*\{[^{}]*\})*)\s*\}/)?.[1] ?? ''
    const rules = [...inside.matchAll(/([^{}]+)\{[^{}]*scale:\s*var\(--sink-scale\)/g)].map((m) => m[1].trim())
    expect(rules.length).toBeGreaterThan(0)
    for (const r of rules) expect(r).toMatch(/^:root:not\(\[data-motion='reduced'\]\)/)
  })

  it('las piezas con su propia transición añaden la del hundido', () => {
    const base = noComments(readFileSync(join(root, 'src/ui/base.css'), 'utf8'))
    for (const sel of ['btn', 'icon-btn']) {
      const body = base.match(new RegExp(String.raw`(?:^|\})\s*\.${sel}\s*\{([^}]*transition:[^}]*)\}`))?.[1]
      expect(body, sel).toMatch(/scale var\(--dur-sink\) var\(--ease-out\)/)
    }
  })

  it('los chips y las losetas de su color la ponen delante de su fondo, no en su lugar', () => {
    expect(css).toMatch(/\.chip\[class\*='cat-'\]:not\(\[aria-pressed='true'\]\):active\s*\{\s*background:\s*var\(--state-layer\), var\(--cat-chip-bg\);/)
    // Solo sin elegir: elegida, va en su color sólido con letra clara, y la tinta pálida la dejaría ilegible.
    expect(css).toMatch(/\.capture-tile:not\(\[aria-pressed='true'\]\):active\s*\{\s*background:\s*var\(--state-layer\), var\(--cat-tile-bg\);/)
    expect(css).toMatch(/\.capture-tile:not\(\[aria-pressed='true'\]\):hover:not\(:active\)\s*\{\s*background:\s*var\(--state-layer-hover\), var\(--cat-tile-bg\);/)
    expect(noComments(css)).not.toMatch(/\.capture-tile:(active|hover)/)
    expect(css).toMatch(/\.capture-tile\.cat-sleep\[aria-pressed='true'\]:active\s*\{\s*background:\s*var\(--state-layer\), var\(--night-tile-bg\);/)
  })

  it('es el único :active de los CSS de src', () => {
    const found = srcFiles.filter((p) => p.endsWith('.css') && /:active\b/.test(noComments(readFileSync(p, 'utf8')))).map(rel)
    expect(found).toEqual(['src/ui/state-layer.css'])
  })
})

describe('no queda rastro de la luz de contacto (fuera de los tests)', () => {
  const TRACE = /touchLight|touch-light|--touch-light|--dur-press-in|--dur-light-off|--press-scale|--spring-light|data-lit|dataset\.lit|luz de contacto/i

  it('la expresión caza lo que promete', () => {
    for (const s of ['installTouchLight()', "import './touch-light.css'", 'var(--touch-light)', 'var(--dur-press-in)', '--dur-light-off', 'scale(var(--press-scale))', "'--spring-light'", '[data-lit]', 'el.dataset.lit', 'La luz de contacto']) {
      expect(TRACE.test(s), s).toBe(true)
    }
  })

  it('ni en src (salvo los tests) ni en los documentos de diseño', () => {
    const files = srcFiles.filter((p) => /\.(ts|tsx|css)$/.test(p) && !/\.test\.(ts|tsx)$/.test(p))
    const docs = ['DESIGN.md', 'docs/DISENO.md', '.claude/rules/diseno.md', '.claude/skills/diseno-cuaderno/SKILL.md'].map((f) => join(root, f))
    const hits = [...files, ...docs].filter((p) => TRACE.test(readFileSync(p, 'utf8'))).map(rel)
    expect(hits).toEqual([])
  })
})
