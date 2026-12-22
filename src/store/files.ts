import { Capacitor, registerPlugin } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { fileRefsIn } from '../domain/fileRefs'
import type { FileMeta } from '../domain/types'
import type { Store } from './records'

/** Lo que el plugin `AppFiles` ofrece para escribir un archivo grande en bytes. */
export interface ByteWriter {
  beginWrite(o: { path: string }): Promise<void>
  /** Con `abort`, quita lo que hubiera a medias. Si no, comprueba que han llegado `size` bytes. */
  endWrite(o: { size?: number; abort?: boolean }): Promise<void>
}

/** Plugin propio `AppFiles` (Java): lee un trozo de un archivo de la app (D42) y escribe uno grande en bytes. */
const AppFiles = registerPlugin<ByteWriter & { readRange(o: { path: string; offset: number; length: number }): Promise<{ data: string }> }>('AppFiles')

/** El canal `cuadernoBytes` que pone `AppFiles` en el WebView: recibe bytes y contesta `ok:<total>` o `error:<porqué>`. */
export interface ByteChannel {
  postMessage(bytes: ArrayBuffer): void
  onmessage: ((e: { data: string }) => void) | null
}

const FAST_CHUNK = 8 * 1024 * 1024
/** Lo que se espera a que el móvil conteste a un trozo antes de darlo por perdido. */
const ACK_MS = 30_000
/** El plugin escribe un archivo cada vez: los que coinciden (un vídeo de la cámara va también a la galería) esperan. */
let fastTurn: Promise<unknown> = Promise.resolve()

/**
 * Escribe un Blob grande pasando los bytes tal cual por el canal, sin base64 ni el puente (un vídeo de 600 MB
 * tardaba más de un minuto). Si algo falla, no deja nada a medias y lanza el error: quien llama escribe como siempre.
 */
export function writeBlobFast(channel: ByteChannel, writer: ByteWriter, path: string, blob: Blob, onProgress?: (done: number) => void, chunk = FAST_CHUNK, ackMs = ACK_MS): Promise<void> {
  const run = async () => {
    await writer.beginWrite({ path })
    try {
      for (let offset = 0; offset < blob.size; offset += chunk) {
        const bytes = await blob.slice(offset, offset + chunk).arrayBuffer()
        const sent = offset + bytes.byteLength
        const ack = await new Promise<string>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('El móvil no contesta al escribir el archivo')), ackMs)
          channel.onmessage = (e) => {
            clearTimeout(timer)
            resolve(String(e.data))
          }
          channel.postMessage(bytes)
        })
        if (ack !== `ok:${sent}`) throw new Error(`No se pudo escribir el archivo (${ack})`)
        onProgress?.(sent / blob.size)
      }
      await writer.endWrite({ size: blob.size })
    } catch (e) {
      await writer.endWrite({ abort: true }).catch(() => undefined)
      throw e
    } finally {
      channel.onmessage = null
    }
  }
  const mine = fastTurn.then(run, run)
  fastTurn = mine.catch(() => undefined)
  return mine
}

/**
 * Contenido de los archivos (fotos, miniaturas, PDFs) en el almacenamiento privado de la app.
 * En Android: carpeta de datos de la app. En el navegador: IndexedDB (implementación web
 * de @capacitor/filesystem). Los metadatos están en la tabla `files` (Store).
 */
export interface FileStore {
  write(path: string, bytes: Uint8Array): Promise<void>
  /** Escribe un Blob grande (un vídeo) leyéndolo por trozos, sin cargarlo entero en memoria. */
  /** `onProgress` va de 0 a 1 mientras se escribe: un vídeo de cientos de MB tarda más de un minuto. */
  writeBlob(path: string, blob: Blob, onProgress?: (done: number) => void): Promise<void>
  readBytes(path: string): Promise<Uint8Array>
  /** URL para `<img src>`. */
  url(path: string, mime: string): Promise<string>
  exists(path: string): Promise<boolean>
  /** Bytes del archivo en este móvil, o null si no está. En Android, sin leerlo entero. */
  size(path: string): Promise<number | null>
  remove(path: string): Promise<void>
  /** URI nativa (file://) para compartir o abrir con otra app. */
  nativeUri(path: string): Promise<string | null>
  /** Vacía de `tmp/` lo que quedó a medias (un vídeo a medio preparar, una descarga cortada) hace más de una hora. */
  clearTmp(): Promise<void>
  /** Mueve un archivo (sustituye el destino). Para que una descarga a medias nunca parezca completa. */
  move(from: string, to: string): Promise<void>
  /**
   * Lectura y escritura por trozos (D42), solo donde son baratas (Android): así un vídeo grande se cifra
   * y se sube, o se baja y se descifra, sin tenerlo entero en memoria.
   */
  readRange?(path: string, offset: number, length: number): Promise<Uint8Array>
  append?(path: string, bytes: Uint8Array): Promise<void>
}

export const mediaPath = (id: string, ext: string) => `media/${id}.${ext}`
export const thumbPath = (id: string) => `thumbs/${id}.jpg`

/**
 * Los bytes de los archivos ya borrados se quitan también de aquí (D36), salvo los que usa un registro vivo: pasa al
 * editarlo en un móvil sin conexión mientras en el otro se cambia o se quita ese archivo, y gana la edición. Entonces el
 * archivo vuelve, si está aquí o en la carpeta (`inFolder`). Devuelve cuántos ha quitado.
 */
export async function settleDeletedFiles(store: Store, files: FileStore, deleted: FileMeta[], inFolder: (f: FileMeta) => Promise<boolean> = async () => false): Promise<number> {
  if (!deleted.length) return 0
  const used = fileRefsIn((await store.list()).map((r) => r.data), new Set(deleted.map((f) => f.id)))
  let removed = 0
  for (const f of deleted) {
    const media = mediaPath(f.id, f.ext)
    const thumb = thumbPath(f.id)
    const here = (await files.exists(media)) || (await files.exists(thumb))
    if (used.has(f.id)) {
      if (here || (await inFolder(f))) await store.reviveFile(f.id)
    } else if (here) {
      await files.remove(media)
      await files.remove(thumb)
      removed++
    }
  }
  return removed
}

/** 3 MiB: múltiplo de 3, así cada trozo se codifica en base64 sin relleno intermedio. */
const CHUNK = 3 * 1024 * 1024

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(bin)
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/**
 * `root` separa los archivos de cada cuaderno: el real usa la raíz (`media/`, `thumbs/`) y el de
 * prueba, `prueba/media/`… Así vaciar el de prueba nunca toca una foto real.
 */
export function capacitorFileStore(root = ''): FileStore & { clearAll(): Promise<void> } {
  const native = Capacitor.isNativePlatform()
  const directory = Directory.Data
  const at = (path: string) => root + path
  // En el navegador, las URL de objeto se reutilizan para no leer el mismo archivo mil veces.
  const blobUrls = new Map<string, string>()

  return {
    async write(path, bytes) {
      // Por trozos: pasar decenas de MB en base64 de una vez agota la memoria del WebView.
      if (bytes.length === 0) {
        await Filesystem.writeFile({ path: at(path), data: '', directory, recursive: true })
        return
      }
      for (let offset = 0; offset < bytes.length; offset += CHUNK) {
        const data = bytesToBase64(bytes.subarray(offset, offset + CHUNK))
        if (offset === 0) await Filesystem.writeFile({ path: at(path), data, directory, recursive: true })
        else await Filesystem.appendFile({ path: at(path), data, directory })
      }
    },
    async writeBlob(path, blob, onProgress) {
      if (blob.size === 0) return this.write(path, new Uint8Array())
      // En Android, lo grande va en bytes por su canal; si no lo hay o falla, por trozos en base64, como siempre.
      const channel = native ? (globalThis as { cuadernoBytes?: ByteChannel }).cuadernoBytes : undefined
      if (channel && blob.size >= CHUNK) {
        try {
          return await writeBlobFast(channel, AppFiles, at(path), blob, onProgress)
        } catch (e) {
          console.error(e)
        }
      }
      for (let offset = 0; offset < blob.size; offset += CHUNK) {
        const data = bytesToBase64(new Uint8Array(await blob.slice(offset, offset + CHUNK).arrayBuffer()))
        if (offset === 0) await Filesystem.writeFile({ path: at(path), data, directory, recursive: true })
        else await Filesystem.appendFile({ path: at(path), data, directory })
        onProgress?.(Math.min(1, (offset + CHUNK) / blob.size))
      }
    },
    async readBytes(path) {
      if (native) {
        const { uri } = await Filesystem.getUri({ path: at(path), directory })
        const res = await fetch(Capacitor.convertFileSrc(uri))
        if (!res.ok) throw new Error(`No se pudo leer el archivo (${res.status})`)
        return new Uint8Array(await res.arrayBuffer())
      }
      const { data } = await Filesystem.readFile({ path: at(path), directory })
      return typeof data === 'string' ? base64ToBytes(data) : new Uint8Array(await data.arrayBuffer())
    },
    async url(path, mime) {
      if (native) {
        const { uri } = await Filesystem.getUri({ path: at(path), directory })
        return Capacitor.convertFileSrc(uri)
      }
      const cached = blobUrls.get(path)
      if (cached) return cached
      const bytes = await this.readBytes(path)
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }))
      blobUrls.set(path, url)
      return url
    },
    async exists(path) {
      try {
        await Filesystem.stat({ path: at(path), directory })
        return true
      } catch {
        return false
      }
    },
    async size(path) {
      try {
        const { size } = await Filesystem.stat({ path: at(path), directory })
        // En el navegador, el plugin da el tamaño del base64 que guarda.
        return native ? size : (await this.readBytes(path)).length
      } catch {
        return null
      }
    },
    async remove(path) {
      blobUrls.delete(path)
      try {
        await Filesystem.deleteFile({ path: at(path), directory })
      } catch {
        // No existía.
      }
    },
    async nativeUri(path) {
      if (!native) return null
      return (await Filesystem.getUri({ path: at(path), directory })).uri
    },
    async clearTmp() {
      // Solo lo que lleva más de una hora sin tocarse: al arrancar, la sincronización puede estar bajando
      // un archivo aquí (D42).
      const limit = Date.now() - 3_600_000
      try {
        const { files } = await Filesystem.readdir({ path: at('tmp'), directory })
        for (const e of files) {
          if (Number(e.mtime ?? 0) >= limit) continue
          if (e.type === 'directory') await Filesystem.rmdir({ path: at(`tmp/${e.name}`), directory, recursive: true }).catch(() => undefined)
          else await Filesystem.deleteFile({ path: at(`tmp/${e.name}`), directory }).catch(() => undefined)
        }
      } catch {
        // No había nada.
      }
    },
    async move(from, to) {
      blobUrls.delete(to)
      await this.remove(to)
      try {
        await Filesystem.rename({ from: at(from), to: at(to), directory, toDirectory: directory })
      } catch {
        // Sin la carpeta de destino: se crea y se vuelve a intentar.
        await Filesystem.mkdir({ path: at(to.split('/').slice(0, -1).join('/')), directory, recursive: true }).catch(() => undefined)
        await Filesystem.rename({ from: at(from), to: at(to), directory, toDirectory: directory })
      }
    },
    ...(native
      ? {
          async readRange(path: string, offset: number, length: number) {
            // Plugin propio: el servidor interno del WebView devolvería desde `offset` hasta el final.
            const { data } = await AppFiles.readRange({ path: at(path), offset, length })
            return base64ToBytes(data)
          },
          async append(path: string, bytes: Uint8Array) {
            for (let offset = 0; offset < bytes.length; offset += CHUNK) {
              await Filesystem.appendFile({ path: at(path), data: bytesToBase64(bytes.subarray(offset, offset + CHUNK)), directory })
            }
          },
        }
      : {}),
    async clearAll() {
      // Solo para un cuaderno con carpeta propia: nunca se vacía la raíz (el cuaderno real).
      if (!root) throw new Error('No se puede vaciar el cuaderno real')
      for (const url of blobUrls.values()) URL.revokeObjectURL(url)
      blobUrls.clear()
      await Filesystem.rmdir({ path: root.replace(/\/$/, ''), directory, recursive: true }).catch(() => undefined)
    },
  }
}

/** Almacén en memoria para tests. */
export function memoryFileStore(): FileStore & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>()
  return {
    files,
    async write(path, bytes) {
      files.set(path, bytes)
    },
    async writeBlob(path, blob, onProgress) {
      files.set(path, new Uint8Array(await blob.arrayBuffer()))
      onProgress?.(1)
    },
    async readBytes(path) {
      const b = files.get(path)
      if (!b) throw new Error('No existe')
      return b
    },
    async url(path) {
      return `mem://${path}`
    },
    async exists(path) {
      return files.has(path)
    },
    async size(path) {
      return files.get(path)?.length ?? null
    },
    async remove(path) {
      files.delete(path)
    },
    async nativeUri() {
      return null
    },
    async clearTmp() {
      for (const k of [...files.keys()]) if (k.startsWith('tmp/')) files.delete(k)
    },
    async move(from, to) {
      const b = files.get(from)
      if (!b) throw new Error('No existe')
      files.set(to, b)
      files.delete(from)
    },
    async readRange(path, offset, length) {
      const b = files.get(path)
      if (!b) throw new Error('No existe')
      return b.slice(offset, offset + length)
    },
    async append(path, bytes) {
      const b = files.get(path) ?? new Uint8Array()
      const out = new Uint8Array(b.length + bytes.length)
      out.set(b)
      out.set(bytes, b.length)
      files.set(path, out)
    },
  }
}

/** Marca de la dirección de una miniatura que hace de foto grande mientras no está el original (D112). */
export const THUMB_STANDIN = '#miniatura'

/** El original aún no está ni aquí ni en la carpeta (el otro móvil aún no lo ha subido, o no hay conexión). */
export class NotHereYet extends Error {
  constructor() {
    super('Aún no ha llegado del otro móvil')
    this.name = 'NotHereYet'
  }
}
