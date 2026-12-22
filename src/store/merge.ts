import { replaceFileRef, swapsBetween } from '../domain/fileRefs'
import type { Entry, FileMeta, RecordType } from '../domain/types'
import type { Db } from './db/types'
import type { Store } from './records'

export interface MergeResult {
  /** Registros nuevos o más recientes que se han aplicado. */
  applied: number
  /** Registros que ya teníamos iguales o más recientes. */
  skipped: number
  files: number
  /** Archivos cuyo contenido falta en este dispositivo (hay que copiarlo). */
  missingFileIds: string[]
}

/**
 * Fusiona registros y metadatos de archivos de otra copia (copia de seguridad u otro móvil).
 * Por registro gana la marca HLC mayor: es conmutativo e idempotente, así que da igual
 * el orden en que lleguen los cambios o si llegan repetidos. Nunca pisa datos más nuevos.
 */
export async function mergeInto(
  store: Store,
  records: Entry[],
  files: FileMeta[],
  hasFileContent: (id: string) => Promise<boolean> = async () => true,
): Promise<MergeResult> {
  const result: MergeResult = { applied: 0, skipped: 0, files: 0, missingFileIds: [] }
  const types = new Set<RecordType | 'file'>()

  await store.db.transaction(async (tx) => {
    for (const incoming of records) {
      store.clock.observe(incoming.hlc)
      const rows = await tx.query<{ hlc: string }>('SELECT hlc FROM records WHERE id = ?', [incoming.id])
      const local = rows[0]?.hlc
      if (local && local >= incoming.hlc) {
        result.skipped++
        continue
      }
      const swaps = local && !incoming.deletedAt ? await swapsLost(store, incoming, tx) : null
      await store.write(incoming, tx)
      if (swaps?.size) {
        let data: unknown = incoming.data
        for (const [from, to] of swaps) data = replaceFileRef(data, from, to)
        await store.update(incoming.id, { data: data as never }, tx)
      }
      types.add(incoming.type)
      result.applied++
    }
    for (const f of files) {
      store.clock.observe(f.hlc)
      const rows = await tx.query<{ hlc: string }>('SELECT hlc FROM files WHERE id = ?', [f.id])
      const local = rows[0]?.hlc
      if (!local || local < f.hlc) {
        await store.writeFile(f, tx)
        types.add('file')
        result.files++
      }
    }
  })

  for (const f of files) {
    if (!f.deletedAt && !(await hasFileContent(f.id))) result.missingFileIds.push(f.id)
  }
  store.emit(types)
  return result
}

/**
 * Aquí se cambió un archivo del registro por otro (se recortó la foto, se aligeró el vídeo) y se borró el viejo, y gana
 * la edición del otro móvil, que aún usa el viejo: qué archivo va en lugar de cuál. Sin esto, el nuevo se quedaría sin
 * usar y se borraría, y del viejo puede no quedar más que la miniatura (D36).
 */
async function swapsLost(store: Store, incoming: Entry, tx: Db): Promise<Map<string, string>> {
  const mine = await store.get(incoming.id, tx)
  if (!mine || mine.deletedAt) return new Map()
  const known = new Map<string, boolean>()
  for (const id of new Set([...idsIn(incoming.data), ...idsIn(mine.data)])) {
    const rows = await tx.query<{ deleted_at: string | null }>('SELECT deleted_at FROM files WHERE id = ?', [id])
    if (rows[0]) known.set(id, !!rows[0].deleted_at)
  }
  return swapsBetween(incoming.data, mine.data, (id) => known.get(id) === true, (id) => known.get(id) === false)
}

/** Lo que puede ser el id de un archivo: textos cortos y sin espacios, en cualquier sitio de `data`. */
function idsIn(data: unknown, out = new Set<string>()): Set<string> {
  if (typeof data === 'string') {
    if (/^[\w-]{1,64}$/.test(data)) out.add(data)
  } else if (data && typeof data === 'object') {
    for (const v of Object.values(data)) idsIn(v, out)
  }
  return out
}

/** Todos los registros y archivos cambiados después de `sinceHlc` (para enviar a otro móvil). */
export async function changesSince(store: Store, sinceHlc = ''): Promise<{ records: Entry[]; files: FileMeta[] }> {
  const records = (await store.list({ includeDeleted: true, order: 'asc' })).filter((e) => e.hlc > sinceHlc)
  const files = (await store.listFiles(true)).filter((f) => f.hlc > sinceHlc)
  return { records, files }
}
