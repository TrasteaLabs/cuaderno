/**
 * Contraste WCAG y mezcla de colores (encargo 001, plan «Contratos»). Puro: sin DOM.
 * Lo usan el test de contraste de los tokens (H3) y la escena (P3).
 */

/** Un color en sRGB de 0 a 255, con su opacidad de 0 a 1. */
export interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

const NAMED: Record<string, Rgba> = {
  white: { r: 255, g: 255, b: 255, a: 1 },
  black: { r: 0, g: 0, b: 0, a: 1 },
  transparent: { r: 0, g: 0, b: 0, a: 0 },
}

/** Lee `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()` y `rgba()` (con comas o con «/»). `null` si no lo entiende. */
export function parseColor(input: string): Rgba | null {
  const s = input.trim().toLowerCase()
  if (NAMED[s]) return { ...NAMED[s] }
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s)
  if (hex) {
    let h = hex[1]
    if (h.length === 3) h = [...h].map((c) => c + c).join('')
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16)
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 }
  }
  const fn = /^rgba?\(([^)]+)\)$/.exec(s)
  if (fn) {
    const parts = fn[1].split(/[\s,/]+/).filter(Boolean)
    if (parts.length < 3) return null
    const ch = (p: string) => (p.endsWith('%') ? (parseFloat(p) / 100) * 255 : parseFloat(p))
    const alpha = parts[3] === undefined ? 1 : parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3])
    const c = { r: ch(parts[0]), g: ch(parts[1]), b: ch(parts[2]), a: alpha }
    return [c.r, c.g, c.b, c.a].every(Number.isFinite) ? c : null
  }
  return null
}

/** Pinta `top` encima de `bottom` (mezcla «normal» en sRGB, como el navegador). */
export function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top.a + bottom.a * (1 - top.a)
  if (a === 0) return { r: 0, g: 0, b: 0, a: 0 }
  const mix = (t: number, b: number) => (t * top.a + b * bottom.a * (1 - top.a)) / a
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a }
}

/** Luminancia relativa WCAG 2 (de un color opaco). */
export function luminance(c: Rgba): number {
  const lin = (v: number) => {
    const x = v / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)
}

/** Contraste WCAG de un texto (con su opacidad) sobre un fondo opaco: de 1 a 21. */
export function contrast(text: Rgba, background: Rgba): number {
  const bg = background.a < 1 ? over(background, NAMED.white) : background
  const fg = over(text, bg)
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
