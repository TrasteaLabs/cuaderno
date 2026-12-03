/**
 * La luz de la escena a partir de los tres colores de una foto (encargo 001, plan «Escena»).
 * Es `luzDe()` y `gradiente()` de la maqueta: se conserva el tono de cada color y se acota su
 * luminosidad y su croma (OKLCH) a la banda de cada tema. Así una foto casi negra no oscurece la
 * escena en claro ni una casi blanca la enciende en oscuro, y el texto siempre se lee (H3).
 * Puro: sin DOM.
 */

export type Rgb = readonly [number, number, number]
export type SceneColors = readonly [string, string, string]
export interface SceneLight {
  spots: readonly [Rgb, Rgb, Rgb]
  base: Rgb
}

/** Sin fotos: luz salvia y nube. */
export const DEFAULT_SCENE_COLORS: SceneColors = ['#a8c3ac', '#cfe0d2', '#e6efe7']

export const SCENE_BANDS = {
  light: { l: [0.85, 0.935], cMax: 0.075, baseL: 0.958, baseC: 0.014 },
  dark: { l: [0.25, 0.35], cMax: 0.055, baseL: 0.19, baseC: 0.02 },
} as const satisfies Record<'light' | 'dark', { l: readonly [number, number]; cMax: number; baseL: number; baseC: number }>

type Lch = [number, number, number]

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as unknown as Rgb
}

export function rgbToHex(rgb: Rgb): string {
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('')
}

/** sRGB (0–255) → OKLCH [L, C, H en radianes]. */
export function toOklch(rgb: Rgb): Lch {
  const [r, g, b] = rgb.map((v) => toLinear(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, Math.hypot(A, B), Math.atan2(B, A)]
}

/** OKLCH → sRGB (0–255), recortado a la gama. */
export function fromOklch([L, C, H]: Lch): Rgb {
  const A = C * Math.cos(H)
  const B = C * Math.sin(H)
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return rgb.map((v) => Math.round(Math.min(1, Math.max(0, toGamma(v))) * 255)) as unknown as Rgb
}

export function sceneFromColors(colors: SceneColors, theme: 'light' | 'dark'): SceneLight {
  const band = SCENE_BANDS[theme]
  const [b0, b1] = band.l
  const lch = colors.map((c) => toOklch(hexToRgb(c)))
  const spots = lch.map(([L, C, H]) => fromOklch([b0 + (b1 - b0) * L, Math.min(C, band.cMax), H])) as unknown as SceneLight['spots']
  const base = fromOklch([band.baseL, Math.min(lch[0][1], band.baseC), lch[0][2]])
  return { spots, base }
}

const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`

/** El fondo CSS de la escena: tres manchas difusas sobre la base. */
export function sceneBackground(light: SceneLight): string {
  const [a, b, c] = light.spots
  return [
    `radial-gradient(78% 50% at 10% 6%,${rgba(a, 1)} 0%,${rgba(a, 0)} 72%)`,
    `radial-gradient(72% 55% at 94% 30%,${rgba(b, 1)} 0%,${rgba(b, 0)} 72%)`,
    `radial-gradient(100% 58% at 35% 102%,${rgba(c, 1)} 0%,${rgba(c, 0)} 72%)`,
    rgba(light.base, 1),
  ].join(',')
}
