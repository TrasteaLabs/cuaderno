/**
 * Qué foto pinta la escena (encargo 001, H5): la más reciente de sus recuerdos que el WebView sabe leer.
 * Puro: las candidatas las reúne `useSceneColors` (las fotos de sus recuerdos, no los adjuntos de Papeles).
 */

export interface ScenePhotoCandidate {
  fileId: string
  mime: string
  takenAt: string | null
  createdAt: string
  deletedAt: string | null
}

/** Fuera vídeo, audio y HEIC/HEIF (Android no las pinta en un canvas). */
const READABLE = new Set(['image/jpeg', 'image/png', 'image/webp'])

/**
 * La más reciente por `takenAt` (si no, `createdAt`) entre las no quitadas que se pueden leer. Con fechas
 * iguales gana la primera de la lista: el resultado es el mismo cada vez.
 */
export function latestScenePhoto(candidates: readonly ScenePhotoCandidate[]): string | null {
  let best: { id: string; at: string } | null = null
  for (const c of candidates) {
    if (c.deletedAt || !READABLE.has(c.mime.toLowerCase())) continue
    const at = c.takenAt ?? c.createdAt
    if (!best || at > best.at) best = { id: c.fileId, at }
  }
  return best?.id ?? null
}
