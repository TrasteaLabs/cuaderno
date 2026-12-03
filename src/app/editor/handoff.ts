import type { Draft } from '../../domain/draft'
import { to, type Path } from '../../domain/paths'
import type { RecordType } from '../../domain/types'

/**
 * «Corregir» una fila de la tarjeta de apuntar (006 P4; plan › «Corregir», diseño §6). La tarjeta deja aquí el
 * borrador de la fila y abre el formulario de siempre con `?propuesta=<clave>`; el formulario lo recoge una sola vez
 * como borrador inicial y guarda con su guardado de siempre (`saveDraft`, su `check`, su «Deshacer»). Al guardar,
 * `onSaved` avisa a quien lo dejó. Nada de esto escribe: vive en memoria y se pierde al cerrar la app, que es lo que
 * se quiere (la tarjeta tampoco se guarda). Cerrar el formulario sin guardar no avisa a nadie.
 */

let next = 0
const drafts = new Map<string, Draft>()
const listeners = new Map<string, (id: string) => void>()

/** Deja el borrador (una copia) y, si se da, a quién avisar cuando se guarde. Devuelve la clave de la URL. */
export function putDraft(draft: Draft, notify?: (id: string) => void): string {
  const key = `p${++next}`
  drafts.set(key, structuredClone(draft))
  if (notify) listeners.set(key, notify)
  return key
}

/** Adónde lleva «Corregir»: el formulario de siempre de ese tipo, con la clave del borrador (`/nuevo/<tipo>?propuesta=`). */
export const proposalPath = (type: RecordType, key: string): Path => to.create(type, { propuesta: key })

/** El borrador de esa clave, una sola vez; `null` si no hay (el formulario abre vacío, como siempre). */
export function takeDraft(key: string): Draft | null {
  const d = drafts.get(key)
  drafts.delete(key)
  return d ?? null
}

/** El formulario lo ha guardado: avisa a quien dejó el borrador, una sola vez. */
export function onSaved(key: string, id: string): void {
  const fn = listeners.get(key)
  listeners.delete(key)
  fn?.(id)
}
