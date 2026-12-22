import { fileRefsIn, replaceFileRef } from '../../domain/fileRefs'
import type { AnyEntry, FileMeta, RecordType } from '../../domain/types'
import type { Store } from '../../store/records'
import { mediaPath, settleDeletedFiles, thumbPath, type FileStore } from '../../store/files'
import { isAudio, isImage, isVideo } from '../../store/media'

/** Almacenamiento (U2-04): qué guarda la app, dónde se usa y cómo aligerarlo. */

export type FileKind = 'video' | 'photo' | 'audio' | 'doc'

export const kindOf = (f: FileMeta): FileKind => (isVideo(f) ? 'video' : isImage(f) ? 'photo' : isAudio(f) ? 'audio' : 'doc')

export interface Usage {
  files: FileMeta[]
  /** Registros que usan cada archivo. */
  uses: Map<string, AnyEntry[]>
  /** Archivos de registros borrados hace menos de un día: no se tocan, por si se deshace el borrado. */
  held?: Set<string>
  /** Este móvil: lo suyo sin usar se limpia antes que lo del otro. */
  device: string
}

const DAY = 86_400_000

/** `release`: registros borrados que ya no retienen sus archivos (pasó el «Deshacer»). */
export async function loadUsage(store: Store, release: Set<string> = new Set(), now = Date.now()): Promise<Usage> {
  const [files, records] = await Promise.all([store.listFiles(), store.list({ includeDeleted: true })])
  const known = new Set(files.map((f) => f.id))
  const uses = new Map<string, AnyEntry[]>()
  const held = new Set<string>()
  for (const r of records) {
    if (r.deletedAt) {
      if (!release.has(r.id) && now - new Date(r.deletedAt).getTime() < DAY) fileRefsIn(r.data, known, held)
      continue
    }
    for (const id of fileRefsIn(r.data, known)) {
      const list = uses.get(id) ?? []
      list.push(r)
      uses.set(id, list)
    }
  }
  return { files, uses, held, device: store.device }
}

/**
 * Un solo archivo por foto o vídeo (D36, decidido por la familia): lo que se quita o se sustituye se
 * borra del móvil en el momento. Su ficha queda marcada como borrada (para que el otro móvil y las
 * copias sepan que ya no está), pero sin bytes detrás.
 */
export async function purgeFile(store: Store, files: FileStore, meta: Pick<FileMeta, 'id' | 'ext'>): Promise<void> {
  await store.removeFile(meta.id)
  await files.remove(mediaPath(meta.id, meta.ext))
  await files.remove(thumbPath(meta.id))
}

/** Cambia un archivo por otro en todos los registros que lo usan y borra el viejo. */
export async function swapFile(store: Store, files: FileStore, from: FileMeta, to: string): Promise<void> {
  await rewrite(store, from.id, to)
  await purgeFile(store, files, from)
}

/** Quita un archivo de todos los registros que lo usan y lo borra: deja de ocupar y de ir en las copias. */
export async function dropFile(store: Store, files: FileStore, file: FileMeta): Promise<void> {
  await rewrite(store, file.id, null)
  await purgeFile(store, files, file)
}

/**
 * Orden de archivos (al abrir la app y tras cargar una copia):
 * - vacía `tmp/`, lo que quedó a medias al preparar un vídeo;
 * - borra lo que nadie usa desde hace más de un día (formularios que no se guardaron), o 30 si es de otro móvil;
 * - borra los bytes de lo que ya está borrado (lo quitado en el otro móvil, o lo que trae una copia antigua), o lo
 *   recupera si un registro aún lo usa.
 */
export async function tidyFiles(store: Store, files: FileStore): Promise<number> {
  await files.clearTmp()
  const usage = await loadUsage(store)
  let n = 0
  for (const f of unusedFiles(usage)) {
    await purgeFile(store, files, f)
    n++
  }
  return n + (await settleDeletedFiles(store, files, (await store.listFiles(true)).filter((x) => x.deletedAt)))
}

/**
 * Borra en el momento los archivos de `data` que ya no usa nadie: los de un formulario que se descartó,
 * los quitados al editar y los de un registro borrado cuando pasa el «Deshacer» (`release`).
 */
export async function purgeUnusedIn(store: Store, files: FileStore, data: unknown[], release?: Set<string>): Promise<number> {
  const usage = await loadUsage(store, release)
  const refs = fileRefsIn(data, new Set(usage.files.map((f) => f.id)))
  let n = 0
  for (const f of usage.files) {
    if (!refs.has(f.id) || usage.uses.has(f.id) || usage.held?.has(f.id)) continue
    await purgeFile(store, files, f)
    n++
  }
  return n
}

async function rewrite(store: Store, from: string, to: string | null) {
  const records = await store.list()
  const touched = records.filter((r) => fileRefsIn(r.data, new Set([from])).size > 0)
  if (!touched.length) return
  const types = [...new Set(touched.map((r) => r.type))] as RecordType[]
  await store.batch(async (tx) => {
    for (const r of touched) await store.update(r.id, { data: replaceFileRef(r.data, from, to) }, tx)
  }, types)
}

/**
 * Archivos que nadie usa: se guardaron al elegirlos en un formulario que luego se canceló. Solo los
 * de hace más de un día, por si hay un formulario a medias. Los de otro móvil, tras 30: aquí parece que nadie los usa
 * mientras no llegue su registro.
 */
export function unusedFiles(u: Usage, now = Date.now()): FileMeta[] {
  return u.files.filter((f) => !u.uses.has(f.id) && !u.held?.has(f.id) && now - new Date(f.createdAt).getTime() > (f.device === u.device ? DAY : 30 * DAY))
}

/** Peso aproximado de un vídeo en 1080p: unos 8 Mb/s de imagen más el sonido. */
export const shrunkSize = (seconds: number) => Math.round((seconds * 8_200_000) / 8)

/** «820 MB», «1,2 GB», «340 kB». */
export function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toLocaleString('es-ES', { maximumFractionDigits: 1 })} GB`
  if (bytes >= 1e6) return `${(bytes / 1e6).toLocaleString('es-ES', { maximumFractionDigits: bytes >= 1e8 ? 0 : 1 })} MB`
  return `${Math.max(1, Math.round(bytes / 1e3))} kB`
}
