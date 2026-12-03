import { useEffect, useMemo, useState } from 'react'
import { useChild } from '../child'
import { readChildItem, useChildSlot, writeChildItem, type ChildSlot } from '../childStorage'
import { useLive, useServices, type Services } from '../services'
import { isLetter, MEMORY_TYPES, memoryFiles } from '../../domain/memories'
import { latestScenePhoto } from '../../domain/scenePhoto'
import { mediaPath, thumbPath } from '../../store/files'
import { dominantColors } from '../../ui/scene/dominantColors'
import { DEFAULT_SCENE_COLORS, type SceneColors } from '../../ui/scene/sceneColors'

/**
 * Los colores de la escena (encargo 001, H5): los de su foto más reciente entre las de sus recuerdos (como
 * «Esta semana»: sin cartas, que una cerrada no enseña su foto, ni los adjuntos de Papeles). Se calculan
 * una vez por foto y se guardan en este móvil (`cuaderno.scene`), sin tocar los datos. Sin foto, o si la
 * lectura falla, la luz por defecto.
 */

export const SCENE_CACHE_KEY = 'cuaderno.scene'
const SIZE = 32

interface Cached {
  fileId: string
  colors: SceneColors
}

const HEX = /^#[0-9a-f]{6}$/i

/** De cada niño (017): mientras se lee su foto, la luz que se pinta es la suya, no la del hermano. */
function readCache(child: ChildSlot): Cached | null {
  try {
    const raw = JSON.parse(readChildItem(SCENE_CACHE_KEY, child) ?? 'null') as { v?: number; fileId?: unknown; colors?: unknown } | null
    if (raw?.v !== 1 || typeof raw.fileId !== 'string' || !Array.isArray(raw.colors) || raw.colors.length !== 3 || !raw.colors.every((c) => typeof c === 'string' && HEX.test(c))) return null
    return { fileId: raw.fileId, colors: raw.colors as unknown as SceneColors }
  } catch {
    return null
  }
}

function writeCache(child: ChildSlot, fileId: string, colors: SceneColors) {
  try {
    writeChildItem(SCENE_CACHE_KEY, child, JSON.stringify({ v: 1, fileId, colors }))
  } catch {
    // Sin almacenamiento: se recalcula la próxima vez.
  }
}

/** Pinta la miniatura en un canvas de 32 × 32 y saca sus colores. Aparte, para que los tests la sustituyan. */
export const sceneIo = {
  async read(services: Services, fileId: string): Promise<SceneColors> {
    const [meta] = await services.store.getFiles([fileId])
    if (!meta) throw new Error('Foto no encontrada')
    const url = await services.files.url(meta.hasThumb ? thumbPath(meta.id) : mediaPath(meta.id, meta.ext), meta.hasThumb ? 'image/jpeg' : meta.mime)
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Sin canvas')
    ctx.drawImage(img, 0, 0, SIZE, SIZE)
    return dominantColors(ctx.getImageData(0, 0, SIZE, SIZE).data)
  },
}

export function useSceneColors(): SceneColors {
  const child = useChild()
  const slot = useChildSlot()
  const services = useServices()
  const { data: fileId } = useLive(
    async ({ store }) => {
      const entries = (await store.list({ types: MEMORY_TYPES, childId: child.id })).filter((e) => !isLetter(e))
      const metas = await store.getFiles(entries.flatMap(memoryFiles))
      return latestScenePhoto(metas.map((f) => ({ fileId: f.id, mime: f.mime, takenAt: f.takenAt, createdAt: f.createdAt, deletedAt: f.deletedAt })))
    },
    [child.id],
    [...MEMORY_TYPES, 'file'],
  )
  // Lo guardado se lee al cambiar de foto, no en cada pintado.
  const cached = useMemo(() => readCache(slot), [fileId, slot]) // eslint-disable-line react-hooks/exhaustive-deps -- se relee cuando cambia la foto o el niño
  const [loaded, setLoaded] = useState<{ fileId: string; colors: SceneColors } | null>(null)
  const pending = !!fileId && cached?.fileId !== fileId && loaded?.fileId !== fileId

  useEffect(() => {
    if (!pending || !fileId) return
    let cancelled = false
    sceneIo.read(services, fileId).then(
      (colors) => {
        writeCache(slot, fileId, colors)
        if (!cancelled) setLoaded({ fileId, colors })
      },
      () => {
        if (!cancelled) setLoaded({ fileId, colors: DEFAULT_SCENE_COLORS })
      },
    )
    return () => {
      cancelled = true
    }
  }, [pending, fileId, services, slot])

  // Mientras carga (al abrir la app o mientras se lee la foto nueva) sigue la última luz guardada: la escena no parpadea.
  if (fileId === null) return DEFAULT_SCENE_COLORS
  if (fileId && cached?.fileId === fileId) return cached.colors
  if (fileId && loaded?.fileId === fileId) return loaded.colors
  return loaded?.colors ?? cached?.colors ?? DEFAULT_SCENE_COLORS
}
