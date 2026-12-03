import type { Store } from '../store/records'
import { listChildren } from '../domain/children'

/**
 * Los ajustes de este móvil que son de un niño (017): los avisos del sueño, de la comida y del calendario, la
 * notificación fija del sueño, las ideas de alimento apartadas y lo pospuesto en Hoy. Cada niño tiene su clave de
 * `meta`, con su id detrás (`sleep_reminders:<id>`).
 *
 * Antes de haber hermanos la clave no llevaba id. Para el primer niño (el primero creado, `byCreation`) se lee la
 * vieja mientras no exista la nueva, y la vieja nunca se borra: la familia no pierde sus avisos ni sus preferencias al
 * actualizar. Los demás empiezan con lo de por defecto.
 */
export const childMetaKey = (key: string, childId: string) => `${key}:${childId}`

export async function readChildMeta(store: Pick<Store, 'getMeta' | 'list'>, key: string, childId: string): Promise<string | null> {
  const own = await store.getMeta(childMetaKey(key, childId))
  if (own !== null) return own
  const [first] = await listChildren(store)
  return first?.id === childId ? store.getMeta(key) : null
}

export async function writeChildMeta(store: Pick<Store, 'setMeta'>, key: string, childId: string, value: string): Promise<void> {
  await store.setMeta(childMetaKey(key, childId), value)
}
