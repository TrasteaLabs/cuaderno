import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
const { countHandValues } = (await import(/* @vite-ignore */ new URL('../../scripts/check-tokens.mjs', import.meta.url).href)) as {
  countHandValues: (source: string, file: string) => { line: number; kind: string; text: string }[]
}

const raw = readFileSync(new URL('./base.css', import.meta.url), 'utf8')
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '')

describe('base.css', () => {
  // Revisión de la 2.2.0: «Ver» en el aviso de «Guardado» medía 47 px de ancho.
  it('la acción de un aviso se toca en 48 px aunque su texto sea corto («Ver»)', () => {
    expect(css).toMatch(/\.snackbar__action\s*\{[^}]*min-width:\s*var\(--tap\)/)
  })

  it('«Fuentes · revisado el…» de cada guía se toca en 48 px, como los demás controles (medía 44)', () => {
    expect(css).toMatch(/\.gsource__toggle\s*\{[^}]*min-height:\s*var\(--tap\)/)
  })

  // 003 P1 (H5): el enlace de texto se toca en 48 px de alto por sí mismo (medía 40 y crecía con un ::after).
  // 011: su ::after solo lo ensancha (un enlace de una palabra, «Salir», es más estrecho que un toque), nunca en alto.
  it('.link-btn mide un toque entero (48 px)', () => {
    expect(css).toMatch(/\.link-btn\s*\{[^}]*min-height:\s*var\(--tap\)/)
    expect(css).toMatch(/\.link-btn::after\s*\{[^}]*inset:\s*0 min\(0px, calc\(\(100% - var\(--tap\)\) \/ 2\)\)/)
  })

  // 003 P2 (puerta 2, chips A): cada filtro en cristal de su color, sin el punto al lado; lo elegido, en tinta.
  it('un chip con categoría va en cristal de su color y ya no lleva .chip__dot', () => {
    const glass = css.match(/\.chip\[class\*='cat-'\]:not\(\[aria-pressed='true'\]\)\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(glass).toMatch(/background:\s*var\(--cat-chip-bg\)/)
    expect(glass).toMatch(/border-color:\s*var\(--cat-chip-edge\)/)
    expect(css).not.toMatch(/\.chip__dot/)
    expect(css).toMatch(/\.chip\[aria-pressed='true'\][^{]*\{[^}]*background:\s*var\(--action\)/)
  })

  // P4 (H1): los componentes compartidos, todo de tokens.
  it('no lleva ningún valor a mano (check:tokens en 0)', () => {
    expect(countHandValues(raw, 'src/ui/base.css')).toEqual([])
  })

  // P4: la cabecera de las pantallas apiladas ya no pinta una franja de --paper sobre la escena de trabajo.
  it('la cabecera fija de las pantallas no pinta --paper', () => {
    const topbar = css.match(/(?:^|\})\s*\.topbar\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(topbar).not.toMatch(/var\(--paper\)/)
  })

  // P4 (H12): los esqueletos, del color de --skeleton y sin tiempos escritos a mano.
  it('el esqueleto usa --skeleton', () => {
    expect(css).toMatch(/\.skeleton\s*\{[^}]*background:\s*var\(--skeleton\)/)
  })

  // Encargo 004 (H3, H4): sin la barra del sueño, las pestañas dejan el sitio de la de abajo y nada más.
  it('las pestañas reservan solo la barra de abajo, y no queda nada de la barra del sueño', () => {
    const root = css.match(/\.screen\[data-root='true'\]\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(root).toMatch(/padding-bottom:\s*calc\(var\(--nav-h\) \+ var\(--safe-bottom\) \+ var\(--s-6\)\);/)
    for (const f of ['./tokens.css', './base.css', './app.css']) expect(readFileSync(new URL(f, import.meta.url), 'utf8')).not.toMatch(/sleep-?bar/i)
  })
})
