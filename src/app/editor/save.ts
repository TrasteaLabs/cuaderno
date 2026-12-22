import { clean, type Draft } from '../../domain/draft'
import { swapsIn } from '../../domain/fileRefs'
import { specOf } from '../../domain/types/registry'
import type { Entry } from '../../domain/types'
import type { Store } from '../../store/records'
import { moduleOf } from '../types/registry'

export {  parseWeight } from '../../domain/types/measurement'

/** Devuelve un mensaje si falta algo imprescindible. Se pide lo mínimo: la fecha y lo que diga su tipo. */
export function validate(d: Draft): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return 'Falta la fecha'
  return specOf(d.type).validate?.(d) ?? null
}

/** El registro que se editaba se ha borrado (en el otro móvil) con el formulario abierto: no se guarda encima. */
export class GoneError extends Error {
  constructor() {
    super('El registro se ha borrado mientras se editaba')
  }
}

type WithFiles = Record<string, unknown> & { files?: string[]; captions?: Record<string, string> }

/**
 * Los archivos del registro cambiaron con el formulario abierto (el otro móvil aligeró un vídeo, que pasa a ser otro
 * archivo): a los de ahora se les aplica solo lo que se ha añadido y quitado en el formulario. Con la lista de cuando se
 * abrió, el nuevo se quedaría sin usar y el registro apuntaría a uno ya borrado.
 */
function mergeFiles(opened: WithFiles, form: WithFiles, now: WithFiles): WithFiles {
  const out = { ...form }
  for (const k of new Set([...Object.keys(opened), ...Object.keys(now)])) {
    if (k.endsWith('FileId') && (form[k] ?? null) === (opened[k] ?? null)) out[k] = now[k]
  }
  const [before, mine, current] = [opened.files ?? [], form.files ?? [], now.files ?? []]
  if (before.join() === current.join()) return out
  // Quitado aquí y aligerado allí es el mismo vídeo: también se va.
  const dropped = swapsIn(before, current).flatMap(([from, to]) => (mine.includes(from) ? [] : [to]))
  out.files = [...current.filter((id) => mine.includes(id) || (!before.includes(id) && !dropped.includes(id))), ...mine.filter((id) => !before.includes(id) && !current.includes(id))]
  // Cada pie va con su archivo: los del formulario y, de los que han llegado entretanto, los suyos.
  const captions = Object.entries({ ...now.captions, ...form.captions }).filter(([id]) => out.files!.includes(id) && (form.captions?.[id] !== undefined || !before.includes(id)))
  if (form.captions || captions.length) out.captions = Object.fromEntries(captions)
  return out
}

/**
 * Guarda el borrador (crea o actualiza) junto con sus registros hijos, en una sola transacción, y avisa a quien
 * escuche su tipo o los de sus hijos (`childTypes`). Devuelve el id.
 */
export async function saveDraft(store: Store, child: Entry<'child'>, draft: Draft, existing: Entry | null, existingChildren: Entry[]): Promise<string> {
  const spec = specOf(draft.type)
  const editor = moduleOf(draft.type).editor
  // Solo los tipos que se apuntan a mano. Uno que este móvil no conoce (de una versión más nueva) solo se lee:
  // guardarlo podría pisar lo que no entiende.
  if (!editor) throw new Error(`Tipo no editable: ${draft.type}`)
  return store.batch(
    async (tx) => {
      const ready = spec.prepare ? spec.prepare(draft, { child, existing }) : { date: draft.date, time: draft.time || null, data: draft.data }
      const children: Entry[] = []
      const fields = { date: ready.date, time: ready.time, data: clean(ready.data) as never }
      // Mirado dentro de la transacción: si el otro móvil lo borró con el formulario abierto, lo escrito iría a una
      // lápida (y sus hijos nuevos, vivos bajo ella) sin que nadie lo viera.
      if (existing) {
        const now = await store.get(existing.id, tx)
        if (!now || now.deletedAt) throw new GoneError()
        if (now.hlc !== existing.hlc) fields.data = mergeFiles(existing.data as WithFiles, fields.data, now.data as WithFiles) as never
        // Los de la visita, también como están ahora: sus archivos no se editan aquí.
        for (const c of existingChildren) children.push((await store.get(c.id, tx)) ?? c)
      }
      const saved = existing ? await store.update(existing.id, fields, tx) : await store.create({ type: draft.type, childId: child.id, ...fields }, tx)
      await editor.saveChildren?.({ store, tx, child, saved, existing, draft, existingChildren: children })
      return saved.id
    },
    [draft.type, ...(spec.childTypes ?? [])],
  )
}
