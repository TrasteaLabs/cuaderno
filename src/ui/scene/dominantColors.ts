/**
 * Los tres colores dominantes de una miniatura de 32 × 32 (encargo 001, plan «Escena»). Puro: recibe los
 * píxeles RGBA de un canvas. Agrupa por cubos de color (4 bits por canal), elige los más poblados que se
 * distinguen entre sí y devuelve la media de cada uno. Si la foto tiene menos de tres colores, repite los
 * que tiene: nunca se inventa uno.
 */
import { rgbToHex, type Rgb, type SceneColors } from './sceneColors'

/** Distancia mínima (en 0–255 por canal, euclídea) para contar como otro color. */
const DISTINCT = 48

interface Bucket {
  n: number
  r: number
  g: number
  b: number
}

export function dominantColors(rgba: Uint8ClampedArray): SceneColors {
  const buckets = new Map<number, Bucket>()
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue
    const [r, g, b] = [rgba[i], rgba[i + 1], rgba[i + 2]]
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 }
    bucket.n++
    bucket.r += r
    bucket.g += g
    bucket.b += b
    buckets.set(key, bucket)
  }
  const means: Rgb[] = [...buckets.values()]
    .sort((x, y) => y.n - x.n)
    .map((k) => [Math.round(k.r / k.n), Math.round(k.g / k.n), Math.round(k.b / k.n)] as const)
  // Sin ningún píxel opaco: gris medio, que la banda de cada tema convierte en nube.
  if (!means.length) return ['#808080', '#808080', '#808080']
  const chosen: Rgb[] = []
  for (const c of means) {
    if (chosen.every((o) => Math.hypot(c[0] - o[0], c[1] - o[1], c[2] - o[2]) >= DISTINCT)) chosen.push(c)
    if (chosen.length === 3) break
  }
  while (chosen.length < 3) chosen.push(chosen[chosen.length === 2 ? 0 : chosen.length - 1])
  return chosen.map(rgbToHex) as unknown as SceneColors
}
