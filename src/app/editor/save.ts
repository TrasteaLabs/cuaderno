import { clean, type Draft } from '../../domain/draft'
import { specOf } from '../../domain/types/registry'
import type { Entry } from '../../domain/types'
import type { Store } from '../../store/records'
import { moduleOf } from '../types/registry'

export { measurementFromStrings, parseWeight } from '../../domain/types/measurement'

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
      const fields = { date: ready.date, time: ready.time, data: clean(ready.data) as never }
      // Mirado dentro de la transacción: si el otro móvil lo borró con el formulario abierto, lo escrito iría a una
      // lápida (y sus hijos nuevos, vivos bajo ella) sin que nadie lo viera.
      if (existing) {
        const now = await store.get(existing.id, tx)
        if (!now || now.deletedAt) throw new GoneError()
      }
      const saved = existing ? await store.update(existing.id, fields, tx) : await store.create({ type: draft.type, childId: child.id, ...fields }, tx)
      await editor.saveChildren?.({ store, tx, child, saved, draft, existingChildren })
      return saved.id
    },
    [draft.type, ...(spec.childTypes ?? [])],
  )
}
