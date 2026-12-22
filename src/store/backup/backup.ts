import type { Entry, FileMeta } from '../../domain/types'
import { mediaPath, thumbPath, type FileStore } from '../files'
import { changesSince, mergeInto, type MergeResult } from '../merge'
import { SCHEMA_VERSION } from '../migrate'
import type { Store } from '../records'
import { decryptStream, deriveKey, EncryptedWriter, newHeader, type ByteSource } from './crypto'
import { ENTRY_FILE, ENTRY_MANIFEST, readPack, writePackEnd, writePackEntry, writePackStart } from './pack'

/**
 * Copia de seguridad = paquete cifrado con TODOS los registros (también los borrados, como
 * lápidas) y el contenido de los archivos. Restaurar = fusionar (ver merge.ts): nunca pisa
 * datos más nuevos, así que también sirve para pasar datos de un móvil a otro.
 */

/** Frase de paso familiar (ajuste local): cifra las copias y la carpeta de Drive (D39). */
export const META_PASSPHRASE = 'backup_passphrase'
export const META_LAST_BACKUP = 'last_backup_at'

interface Manifest {
  format: 1
  app: string
  schema: number
  device: string
  createdAt: string
  records: Entry[]
  files: FileMeta[]
}

export interface Progress {
  done: number
  total: number
}

/** `missing`: los originales que no están en ningún sitio y se han quedado fuera de la copia; hay que decirlo. */
export async function createBackup(
  store: Store,
  files: FileStore,
  passphrase: string,
  sink: (bytes: Uint8Array) => Promise<void>,
  opts: { app?: string; iterations?: number; onProgress?: (p: Progress) => void } = {},
): Promise<{ records: number; files: number; missing: number }> {
  const { records, files: metas } = await changesSince(store)
  const header = newHeader(opts.iterations)
  const key = await deriveKey(passphrase, header.salt, header.iterations)
  const enc = new EncryptedWriter(key, header, sink)
  await enc.start()
  const out = { write: (b: Uint8Array) => enc.write(b) }
  await writePackStart(out)
  const manifest: Manifest = { format: 1, app: opts.app ?? '', schema: SCHEMA_VERSION, device: store.device, createdAt: new Date().toISOString(), records, files: metas }
  await writePackEntry(out, ENTRY_MANIFEST, 'manifest.json', new TextEncoder().encode(JSON.stringify(manifest)))

  const live = metas.filter((f) => !f.deletedAt)
  let done = 0
  let written = 0
  let missing = 0
  for (const f of live) {
    // De uno en uno: nunca hay más de un archivo en memoria.
    const path = mediaPath(f.id, f.ext)
    if (await files.exists(path)) {
      await writePackEntry(out, ENTRY_FILE, path, await files.readBytes(path))
      written++
    } else missing++
    if (f.hasThumb && (await files.exists(thumbPath(f.id)))) {
      await writePackEntry(out, ENTRY_FILE, thumbPath(f.id), await files.readBytes(thumbPath(f.id)))
    }
    opts.onProgress?.({ done: ++done, total: live.length })
  }
  await writePackEnd(out)
  await enc.finish()
  return { records: records.length, files: written, missing }
}

export interface RestoreResult extends MergeResult {
  createdAt: string
  filesWritten: number
}

const SAFE_PATH = /^(media|thumbs)\/[0-9a-f-]{36}\.[a-z0-9]{1,8}$/

export async function restoreBackup(store: Store, files: FileStore, source: ByteSource, passphrase: string, opts: { onProgress?: (p: Progress) => void; beforeMerge?: () => Promise<void> } = {}): Promise<RestoreResult> {
  let manifest: Manifest | null = null
  let filesWritten = 0
  let seen = 0
  for await (const entry of readPack(decryptStream(source, passphrase))) {
    if (entry.type === ENTRY_MANIFEST) {
      manifest = JSON.parse(new TextDecoder().decode(entry.bytes)) as Manifest
      if (manifest.schema > SCHEMA_VERSION) throw new Error('La copia es de una versión más nueva de la app: actualizad Cuaderno en este móvil')
      continue
    }
    if (entry.type === ENTRY_FILE) {
      // Los nombres vienen de un archivo externo: solo se aceptan rutas internas conocidas.
      if (!SAFE_PATH.test(entry.name)) continue
      // Los archivos son inmutables: si ya existe y no le falta nada, es el mismo.
      const size = await files.size(entry.name)
      if (size === null || size < entry.bytes.length) {
        // Se escribe aparte y se mueve al acabar: si se corta, no queda uno a medias que parezca bueno.
        const tmp = `tmp/restore-${entry.name.replace('/', '-')}`
        try {
          await files.write(tmp, entry.bytes)
          await files.move(tmp, entry.name)
        } catch (e) {
          await files.remove(tmp)
          throw e
        }
        filesWritten++
      }
      seen++
      if (manifest) opts.onProgress?.({ done: seen, total: manifest.files.filter((f) => !f.deletedAt).length * 2 })
    }
  }
  if (!manifest) throw new Error('La copia no contiene datos')
  await opts.beforeMerge?.()
  const result = await mergeInto(store, manifest.records, manifest.files, (id) => {
    const f = manifest!.files.find((x) => x.id === id)
    return f ? files.exists(mediaPath(f.id, f.ext)) : Promise.resolve(false)
  })
  return { ...result, createdAt: manifest.createdAt, filesWritten }
}
