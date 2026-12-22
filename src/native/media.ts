import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

interface MediaNative {
  transcode(o: { src: string; dest: string; thumb: string; startMs?: number; endMs?: number; maxMs?: number }): Promise<{ size: number; width?: number; height?: number; thumb?: boolean }>
  toJpeg(o: { src: string; dest: string; thumb: string; maxSide: number; quality: number }): Promise<{ size: number; width: number; height: number }>
  saveToGallery(o: { src: string; name: string; mime: string }): Promise<void>
  picked(o: { name: string; size: number }): Promise<{ uri?: string }>
  addListener(event: 'progress', cb: (p: { progress: number }) => void): Promise<PluginListenerHandle>
}

const Media = registerPlugin<MediaNative>('Media')

/** En el móvil hay plugin propio para vídeos (1080p y fragmento) y fotos HEIC (U2-04, U2-07). */
export const hasNativeMedia = () => Capacitor.isNativePlatform()

/** Pasa un vídeo a 1080p (lado corto) y, si se pide, solo el fragmento. Con `maxMs`, sin fragmento, como mucho eso del principio. `onProgress` va de 0 a 100. */
export async function transcodeVideo(o: { src: string; dest: string; thumb: string; startMs?: number; endMs?: number; maxMs?: number }, onProgress?: (p: number) => void) {
  const sub = onProgress ? await Media.addListener('progress', (p) => onProgress(p.progress)) : null
  try {
    return await Media.transcode(o)
  } finally {
    await sub?.remove()
  }
}

/**
 * La URI de un archivo recién elegido en el selector del móvil, para leerlo donde está sin copiarlo a la app
 * (solo vale como origen de `transcodeVideo`). Null en el navegador, o si el móvil no lo encuentra.
 */
export async function pickedUri(file: { name: string; size: number }): Promise<string | null> {
  if (!hasNativeMedia()) return null
  try {
    return (await Media.picked({ name: file.name, size: file.size })).uri ?? null
  } catch {
    return null
  }
}

/** Pasa una foto HEIC/HEIF a JPEG con el tamaño de archivo de la app, y deja su miniatura. */
export function heicToJpeg(o: { src: string; dest: string; thumb: string; maxSide: number; quality: number }) {
  return Media.toJpeg(o)
}

/**
 * Deja en la galería del móvil (Imágenes/Cuaderno o Películas/Cuaderno) una foto o un vídeo hechos con
 * la cámara desde la app (D36): así no dependen solo de la app. En el navegador no hace nada.
 */
export async function saveToGallery(files: { writeBlob(path: string, blob: Blob): Promise<void>; nativeUri(path: string): Promise<string | null>; remove(path: string): Promise<void> }, blob: Blob, name: string): Promise<boolean> {
  if (!hasNativeMedia()) return false
  const ext = name.split('.').pop() ?? 'jpg'
  const tmp = `tmp/galeria-${crypto.randomUUID()}.${ext}`
  try {
    await files.writeBlob(tmp, blob)
    await Media.saveToGallery({ src: (await files.nativeUri(tmp))!, name, mime: blob.type || (ext === 'mp4' ? 'video/mp4' : 'image/jpeg') })
    return true
  } catch (e) {
    console.error(e)
    return false
  } finally {
    await files.remove(tmp)
  }
}
