/** `countHandValues` de scripts/check-tokens.mjs (encargo 001, plan «Qué es un valor a mano»). */
import { describe, expect, it } from 'vitest'

type Found = { line: number; kind: string; text: string }
const url = new URL('../../scripts/check-tokens.mjs', import.meta.url).href
const { countHandValues, countStyleVars, MAX_STYLE_VARS } = (await import(/* @vite-ignore */ url)) as {
  countHandValues: (source: string, file: string) => Found[]
  countStyleVars: (source: string) => number[]
  MAX_STYLE_VARS: number
}

const kinds = (src: string, file = 'x.css') => countHandValues(src, file).map((f) => f.kind)

describe('countHandValues', () => {
  it('cuenta los colores literales, no transparent, currentColor ni los tokens', () => {
    expect(kinds('.a { color: #fff; }')).toEqual(['color'])
    expect(kinds('.a { background: rgb(0 0 0 / 0.4); }')).toEqual(['color'])
    expect(kinds('.a { background: rgba(0, 0, 0, 0.4); }')).toEqual(['color'])
    expect(kinds('.a { color: hsl(10 20% 30%); }')).toEqual(['color'])
    expect(kinds('.a { color: oklch(0.8 0.1 120); }')).toEqual(['color'])
    expect(kinds('.a { border-color: white; }')).toEqual(['color'])
    expect(kinds('.a { color: transparent; fill: currentColor; color: inherit; }')).toEqual([])
    expect(kinds('.a { color: var(--ink); background: var(--glass-1); }')).toEqual([])
    // Una palabra que contiene un nombre de color no lo es
    expect(kinds('.a { white-space: nowrap; animation-name: redraw; }')).toEqual([])
  })

  it('cuenta la letra: font-family y font-size salvo em, % o inherit', () => {
    expect(kinds(".a { font-family: 'Georgia', serif; }")).toEqual(['letra'])
    expect(kinds('.a { font-family: var(--font-ui); }')).toEqual([])
    expect(kinds('.a { font-size: 12px; }')).toEqual(['letra'])
    expect(kinds('.a { font-size: 1.5rem; }')).toEqual(['letra'])
    expect(kinds('.a { font-size: 0.8em; } .b { font-size: 90%; } .c { font-size: inherit; }')).toEqual([])
    expect(kinds('.a { font-size: var(--fs-body-m); }')).toEqual([])
  })

  it('cuenta los radios salvo 0, 50% o inherit', () => {
    expect(kinds('.a { border-radius: 8px; }')).toEqual(['radio'])
    expect(kinds('.a { border-top-left-radius: 4px; }')).toEqual(['radio'])
    expect(kinds('.a { border-radius: 0; } .b { border-radius: 50%; } .c { border-radius: inherit; }')).toEqual([])
    expect(kinds('.a { border-radius: var(--r-md) var(--r-md) 0 0; }')).toEqual([])
  })

  it('cuenta las sombras salvo none', () => {
    expect(kinds('.a { box-shadow: 0 1px 2px var(--line); }')).toEqual(['sombra'])
    expect(kinds('.a { box-shadow: none; } .b { box-shadow: var(--glass-shadow); }')).toEqual([])
  })

  it('cuenta tiempos y curvas en transition y animation', () => {
    expect(kinds('.a { transition: opacity 200ms var(--ease-enter); }')).toEqual(['tiempo'])
    expect(kinds('.a { animation: pulse 2.4s infinite; }')).toEqual(['tiempo'])
    expect(kinds('.a { transition: opacity var(--dur) ease-in-out; }')).toEqual(['curva'])
    expect(kinds('.a { transition-timing-function: cubic-bezier(0.3, 0.7, 0, 1); }')).toEqual(['curva'])
    expect(kinds('.a { animation: spin var(--dur) linear infinite; }')).toEqual(['curva'])
    expect(kinds('.a { transition: transform var(--dur-wide) var(--ease-house); }')).toEqual([])
    expect(kinds('.a { transition-delay: 0s; }')).toEqual([])
  })

  it('cuenta los desenfoques salvo none', () => {
    expect(kinds('.a { backdrop-filter: blur(12px); }')).toEqual(['desenfoque'])
    expect(kinds('.a { -webkit-backdrop-filter: blur(12px); }')).toEqual(['desenfoque'])
    expect(kinds('.a { backdrop-filter: var(--glass-blur); } .b { backdrop-filter: none; }')).toEqual([])
  })

  it('no cuenta los espaciados ni las medidas de maquetación', () => {
    expect(kinds('.a { padding: 12px 16px; width: 72px; gap: 10px; margin: 3px; }')).toEqual([])
  })

  it('respeta token-ok en la misma línea o en la de antes', () => {
    expect(kinds('.a {\n  color: #000; /* token-ok: el negro del visor */\n}')).toEqual([])
    expect(kinds('.a {\n  /* token-ok: sombra de la foto impresa */\n  box-shadow: 0 1px 2px #000;\n}')).toEqual([])
    expect(kinds('.a {\n  /* token-ok: solo esta */\n  color: #000;\n  background: #fff;\n}')).toEqual(['color'])
  })

  it('ignora los comentarios y da la línea de cada valor', () => {
    const found = countHandValues('/* color: #fff; */\n.a {\n  color: var(--ink);\n  background: #000;\n}', 'x.css')
    expect(found).toEqual([{ line: 4, kind: 'color', text: 'background: #000' }])
  })

  it('en un .tsx mira los style={{…}}: números de radio y letra como px', () => {
    const src = [
      'export const A = () => (',
      "  <div style={{ width: 72, borderRadius: 10, color: '#fff' }}>",
      "    <span style={{ fontSize: 'var(--fs-xl)', borderRadius: 0 }} />",
      '  </div>',
      ')',
    ].join('\n')
    expect(countHandValues(src, 'x.tsx').map((f) => [f.line, f.kind])).toEqual([
      [2, 'radio'],
      [2, 'color'],
    ])
  })

  it('en un .tsx respeta token-ok', () => {
    const src = "  {/* token-ok: la foto del álbum */}\n  <img style={{ borderRadius: 10 }} />"
    expect(countHandValues(src, 'x.tsx')).toEqual([])
  })
})

/** 003 P1 (H5): los `style={variable}` no pasan por countHandValues, así que se cuentan aparte, con su tope. */
describe('countStyleVars', () => {
  it('cuenta style={x} y style={cond ? … : …}, no style={{…}}', () => {
    const src = ['<div style={style} />', '<i style={{ width: 2 }} />', '<b style={box(geo)} />', '<p style={on ? { opacity: 1 } : undefined} />'].join('\n')
    expect(countStyleVars(src)).toEqual([1, 3, 4])
  })

  it('ignora los comentarios y lo que no es un atributo', () => {
    expect(countStyleVars('// style={x}\n{/* style={y} */}\nfoo.style = s')).toEqual([])
  })

  it('el // de una URL no se come el resto de la línea', () => {
    expect(countStyleVars('<a href="https://x.es" style={s} />')).toEqual([1])
  })

  it('el tope es un número entero y no negativo', () => {
    expect(Number.isInteger(MAX_STYLE_VARS) && MAX_STYLE_VARS >= 0).toBe(true)
  })
})
