import type { Entry, FileMeta, RecordType } from '../domain/types'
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
      await store.write(incoming, tx)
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

/** Todos los registros y archivos cambiados después de `sinceHlc` (para enviar a otro móvil). */
export async function changesSince(store: Store, sinceHlc = ''): Promise<{ records: Entry[]; files: FileMeta[] }> {
  const records = (await store.list({ includeDeleted: true, order: 'asc' })).filter((e) => e.hlc > sinceHlc)
  const files = (await store.listFiles(true)).filter((f) => f.hlc > sinceHlc)
  return { records, files }
}
