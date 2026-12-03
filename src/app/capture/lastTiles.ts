import { captureTiles, TILE_ORDER, type CaptureKind } from '../../domain/capture'

type Tiles = ReturnType<typeof captureTiles>

const KEY = 'cuaderno.captureTiles'

/**
 * Las losetas de la última vez que se abrió «+», en este móvil (como el filtro del Diario: no viajan).
 * Android cierra la app a menudo; sin esto, la primera vez que se abre la hoja saldrían las de siempre
 * y cambiarían de sitio al llegar la cuenta, justo mientras sube.
 */
export function readLastTiles(childId: string): Tiles | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { childId?: string; tiles?: unknown } | null
    const tiles = saved?.childId === childId ? saved.tiles : null
    if (Array.isArray(tiles) && tiles.length === 3 && tiles.every((k) => TILE_ORDER.includes(k as CaptureKind))) return tiles as Tiles
  } catch {
    // Sin almacenamiento (o con algo que no es esto): las de siempre.
  }
  return null
}

export function writeLastTiles(childId: string, tiles: Tiles): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ childId, tiles }))
  } catch {
    // Sin almacenamiento: la próxima vez, las de siempre.
  }
}
