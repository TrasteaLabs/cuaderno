import type { FileMeta } from '../domain/types'
import { mediaPath, thumbPath, type FileStore } from './files'
import type { Store } from './records'
import { hasNativeMedia, heicToJpeg, pickedUri, transcodeVideo } from '../native/media'
import { encodeImage, type Encoded } from './imageEncode'

/** Calidad de archivo: suficiente para imprimir a página completa (ver DECISIONES D7). */
const ARCHIVE_MAX_SIDE = 2560
const ARCHIVE_QUALITY = 0.86
const THUMB_MAX_SIDE = 640
const THUMB_QUALITY = 0.8

const IMAGE_TYPES = /^image\/(jpeg|png|webp|gif|avif|bmp)$/
const HEIC = (f: File) => /^image\/hei[cf]/.test(f.type) || /\.hei[cf]$/i.test(f.name)

/** Un fragmento de vídeo, en segundos (U2-07). */
export interface Clip {
  start: number
  end: number
}

/** De cada 100 de la espera de un vídeo en el móvil, lo que se va en copiarlo a la app; el resto, en convertirlo. */
export const COPY_SHARE = 75

/** El avance de un vídeo en una sola cuenta de 0 a 100: primero la copia, después la conversión. */
export function videoProgress(onProgress: ((p: number) => void) | undefined) {
  return {
    copy: onProgress && ((done: number) => onProgress(done * COPY_SHARE)),
    convert: onProgress && ((p: number) => onProgress(COPY_SHARE + (p * (100 - COPY_SHARE)) / 100)),
  }
}

export interface ImportOptions {
  /** Solo para vídeos: el trozo que se guarda. */
  clip?: Clip | null
  /** Solo para vídeos en el móvil: de 0 a 100 mientras se prepara. */
  onProgress?: (p: number) => void
}

/** Fecha y ubicación del EXIF en una sola lectura. */
async function readExif(file: Blob): Promise<{ takenAt: string | null; gps: { lat: number; lon: number } | null }> {
  try {
    const exifr = (await import('exifr')).default
    const tags = await exifr.parse(file, { pick: ['DateTimeOriginal', 'CreateDate', 'GPSLatitude', 'GPSLongitude', 'GPSLatitudeRef', 'GPSLongitudeRef'], gps: true })
    const d: unknown = tags?.DateTimeOriginal ?? tags?.CreateDate
    // exifr interpreta la hora EXIF como local: es lo que queremos.
    const takenAt = d instanceof Date && !isNaN(d.getTime()) ? d.toISOString() : null
    const lat = Number(tags?.latitude)
    const lon = Number(tags?.longitude)
    const gps = tags && Number.isFinite(lat) && Number.isFinite(lon) && tags.latitude != null ? { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 } : null
    return { takenAt, gps }
  } catch {
    // Sin EXIF o formato no soportado.
    return { takenAt: null, gps: null }
  }
}

/**
 * Ubicación de las fotos importadas en esta sesión (D35), si la traen en el EXIF. No se guarda en el
 * archivo: el formulario la pasa al recuerdo al guardar. Android la quita a menudo al elegir de la galería.
 */
export const photoGeo = new Map<string, { lat: number; lon: number }>()

function fitWithin(w: number, h: number, max: number) {
  const scale = Math.min(1, max / Math.max(w, h))
  return { w: Math.round(w * scale), h: Math.round(h * scale) }
}

function extFrom(name: string, mime: string): string {
  const fromName = /\.([a-z0-9]{1,8})$/i.exec(name)?.[1]
  if (fromName) return fromName.toLowerCase()
  const known: Record<string, string> = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'audio/webm': 'webm',
    'audio/ogg': 'ogg',
    'audio/mp4': 'm4a',
    'audio/mpeg': 'mp3',
  }
  return known[mime.split(';')[0]] ?? 'bin'
}

/** Límite de un vídeo (D32): 60 s. Se deja un pequeño margen por el redondeo de los móviles. */
export const VIDEO_MAX_SECONDS = 60

export class MediaTooLongError extends Error {
  readonly seconds: number
  constructor(seconds: number) {
    super(`El vídeo dura ${Math.round(seconds)} s y el máximo son ${VIDEO_MAX_SECONDS} s`)
    this.seconds = seconds
  }
}

/** Duración y primer fotograma de un vídeo, leídos con el propio navegador. */
async function probeVideo(file: Blob): Promise<{ duration: number; width: number; height: number; poster: Uint8Array | null }> {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = url
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('No se pudo leer el vídeo'))
      setTimeout(() => reject(new Error('El vídeo tarda demasiado en abrirse')), 15000)
    })
    const duration = Number.isFinite(video.duration) ? video.duration : 0
    let poster: Uint8Array | null = null
    try {
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve()
        video.currentTime = Math.min(0.5, duration / 2)
        setTimeout(resolve, 3000)
      })
      const { w, h } = fitWithin(video.videoWidth || 640, video.videoHeight || 480, THUMB_MAX_SIDE)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas.getContext('2d')?.drawImage(video, 0, 0, w, h)
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', THUMB_QUALITY))
      if (blob) poster = new Uint8Array(await blob.arrayBuffer())
    } catch {
      poster = null
    }
    return { duration, width: video.videoWidth, height: video.videoHeight, poster }
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

/**
 * Guarda una imagen ya editada (U2-06, el recorte) como archivo nuevo: los archivos son inmutables,
 * así que el recorte es otro archivo y el original se queda donde estaba hasta que se quite.
 */
export async function saveEditedImage(store: Store, files: FileStore, source: HTMLCanvasElement, from: Pick<FileMeta, 'name' | 'takenAt'>): Promise<FileMeta> {
  const bitmap = await createImageBitmap(source)
  return saveEncoded(store, files, await encodeImage({ source: bitmap, ...ARCHIVE }), from)
}

/** Calidad de archivo y miniatura, para `encodeImage`. */
export const ARCHIVE = { maxSide: ARCHIVE_MAX_SIDE, quality: ARCHIVE_QUALITY, thumbSide: THUMB_MAX_SIDE, thumbQuality: THUMB_QUALITY }

/** Guarda una foto ya preparada (`encodeImage`) como archivo nuevo, con su miniatura. */
export async function saveEncoded(store: Store, files: FileStore, img: Encoded, from: Pick<FileMeta, 'name' | 'takenAt'>, id: string = crypto.randomUUID()): Promise<FileMeta> {
  await files.write(mediaPath(id, 'jpg'), img.full)
  await files.write(thumbPath(id), img.thumb)
  return store.addFile({ id, mime: 'image/jpeg', name: from.name.replace(/\.[^.]+$/, '') + '.jpg', ext: 'jpg', size: img.full.length, width: img.width, height: img.height, hasThumb: true, takenAt: from.takenAt })
}

/** El móvil no ha podido recortar uno de más de un minuto (o que no dice cuánto dura): entero no entra. */
const isTooLong = (e: unknown) => (e as { code?: string } | null)?.code === 'LARGO'

/**
 * Importa un archivo elegido por el usuario:
 * - imágenes: se reducen a calidad de archivo (JPEG) y se genera miniatura; se conserva la fecha EXIF;
 * - el resto (PDF, imágenes que el WebView no sabe leer): se guarda tal cual.
 */
export async function importFile(store: Store, files: FileStore, file: File, opts: ImportOptions = {}): Promise<FileMeta> {
  const id = crypto.randomUUID()
  const mime = file.type || 'application/octet-stream'

  // HEIC (U2-04): el WebView no la sabe leer; en el móvil se pasa a JPEG como las demás.
  if (HEIC(file) && hasNativeMedia()) {
    const tmp = `tmp/${id}.heic`
    try {
      await files.writeBlob(tmp, file)
      const { takenAt, gps } = await readExif(file)
      if (gps) photoGeo.set(id, gps)
      const r = await heicToJpeg({ src: (await files.nativeUri(tmp))!, dest: (await files.nativeUri(mediaPath(id, 'jpg')))!, thumb: (await files.nativeUri(thumbPath(id)))!, maxSide: ARCHIVE_MAX_SIDE, quality: Math.round(ARCHIVE_QUALITY * 100) })
      return await store.addFile({ id, mime: 'image/jpeg', name: file.name.replace(/\.[^.]+$/, '') + '.jpg', ext: 'jpg', size: r.size, width: r.width, height: r.height, hasThumb: true, takenAt })
    } catch (e) {
      // Si falla, se guarda tal cual, como antes.
      console.error(e)
    } finally {
      await files.remove(tmp)
    }
  }

  if (IMAGE_TYPES.test(mime)) {
    const [{ takenAt, gps }, img] = await Promise.all([readExif(file), encodeImage({ source: file, ...ARCHIVE }).catch(() => null)])
    if (gps) photoGeo.set(id, gps)
    // Si no se puede abrir (un formato raro), se guarda tal cual, más abajo.
    if (img) return saveEncoded(store, files, img, { name: file.name, takenAt }, id)
  }

  const ext = extFrom(file.name, mime)
  if (mime.startsWith('video/')) {
    const takenAt = new Date(file.lastModified || Date.now()).toISOString()
    let probe: Awaited<ReturnType<typeof probeVideo>> | null = null
    try {
      probe = await probeVideo(file)
    } catch (e) {
      // El WebView no siempre sabe abrir el vídeo (algunos 4K); el plugin del móvil sí.
      if (!hasNativeMedia()) throw e
    }
    const clip = opts.clip ?? null
    const length = clip ? clip.end - clip.start : (probe?.duration ?? 0)
    if (length > VIDEO_MAX_SECONDS + 0.9) throw new MediaTooLongError(length)
    if (hasNativeMedia()) {
      // En el móvil (U2-04, U2-07): a 1080p y solo el fragmento elegido. Si es uno recién elegido en el selector, se
      // convierte leyéndolo donde está: copiarlo antes entero a la app era casi toda la espera.
      const direct = await pickedUri(file)
      let tooLong = false
      if (direct) {
        try {
          return await storeVideo(store, files, direct, { name: file.name, takenAt }, clip, opts.onProgress, id, VIDEO_MAX_SECONDS)
        } catch (e) {
          // Si no se deja leer así, se copia y se convierte, como siempre.
          console.error(e)
          tooLong = isTooLong(e)
        }
      }
      const tmp = `tmp/${id}.${ext}`
      try {
        // Copiarlo a la app es casi toda la espera (un 4K de minuto y medio, más de un minuto): se cuenta también.
        const progress = videoProgress(opts.onProgress)
        progress.copy?.(0)
        await files.writeBlob(tmp, file, progress.copy)
        return await storeVideo(store, files, (await files.nativeUri(tmp))!, { name: file.name, takenAt }, clip, progress.convert, id, VIDEO_MAX_SECONDS)
      } catch (e) {
        console.error(e)
        if (clip || tooLong || isTooLong(e)) throw new Error('No se pudo recortar el vídeo', { cause: e })
        // Si el móvil no puede convertirlo, se guarda el original, como antes.
      } finally {
        await files.remove(tmp)
      }
    }
    // Por trozos: un vídeo de un minuto pesa decenas de MB.
    await files.writeBlob(mediaPath(id, ext), file)
    if (probe?.poster) await files.write(thumbPath(id), probe.poster)
    return store.addFile({ id, mime, name: file.name, ext, size: file.size, width: probe?.width || null, height: probe?.height || null, hasThumb: !!probe?.poster, takenAt })
  }
  await files.writeBlob(mediaPath(id, ext), file)
  return store.addFile({ id, mime: mime.split(';')[0], name: file.name, ext, size: file.size, width: null, height: null, hasThumb: false, takenAt: null })
}

export const isImage = (f: Pick<FileMeta, 'mime'>) => f.mime.startsWith('image/')
export const isVideo = (f: Pick<FileMeta, 'mime'>) => f.mime.startsWith('video/')
export const isAudio = (f: Pick<FileMeta, 'mime'>) => f.mime.startsWith('audio/')
/** Lo que se ve en una cuadrícula de recuerdos: fotos y vídeos (los audios van aparte). */
export const isVisual = (f: Pick<FileMeta, 'mime'>) => isImage(f) || isVideo(f)

/**
 * Convierte un vídeo (ruta nativa) a 1080p con su fragmento y lo guarda como archivo nuevo. `maxSeconds`, al añadirlo:
 * sin fragmento elegido (la app no lo sabe abrir), como mucho eso del principio. Uno ya guardado no se recorta solo.
 */
async function storeVideo(store: Store, files: FileStore, src: string, from: { name: string; takenAt: string | null }, clip: Clip | null, onProgress?: (p: number) => void, id = crypto.randomUUID(), maxSeconds?: number): Promise<FileMeta> {
  const r = await transcodeVideo(
    {
      src,
      dest: (await files.nativeUri(mediaPath(id, 'mp4')))!,
      thumb: (await files.nativeUri(thumbPath(id)))!,
      ...(clip ? { startMs: Math.round(clip.start * 1000), endMs: Math.round(clip.end * 1000) } : maxSeconds ? { maxMs: maxSeconds * 1000 } : {}),
    },
    onProgress,
  )
  return store.addFile({ id, mime: 'video/mp4', name: from.name.replace(/\.[^.]+$/, '') + '.mp4', ext: 'mp4', size: r.size, width: r.width || null, height: r.height || null, hasThumb: !!r.thumb, takenAt: from.takenAt })
}

/**
 * Rehace un vídeo ya guardado (Almacenamiento, U2-04): a 1080p y, si se pide, solo un fragmento.
 * Es un archivo nuevo; quien llama cambia las referencias y quita el viejo.
 */
export async function remakeVideo(store: Store, files: FileStore, meta: FileMeta, clip: Clip | null, onProgress?: (p: number) => void): Promise<FileMeta> {
  if (!hasNativeMedia()) throw new Error('Solo se puede en el móvil')
  const src = await files.nativeUri(mediaPath(meta.id, meta.ext))
  if (!src) throw new Error('No se encuentra el vídeo')
  return storeVideo(store, files, src, meta, clip, onProgress)
}

/** Si un vídeo se puede hacer más ligero: más de 1080p, o más de 12 Mb/s (unos 90 MB por minuto). */
export function canShrink(meta: FileMeta, seconds: number | null): boolean {
  if (!isVideo(meta)) return false
  if (meta.width && meta.height && Math.min(meta.width, meta.height) > 1080) return true
  return !!seconds && (meta.size * 8) / seconds > 12_000_000
}
