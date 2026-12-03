import type { Entry } from './types'
import type { Store } from '../store/records'

/**
 * El niño activo (017). Cada registro lleva el `childId` de su niño; la interfaz trabaja con el que está abierto en
 * este móvil, que guarda una clave de `meta` (local: no viaja por la sincronización, cada móvil recuerda al suyo). Si
 * falta o apunta a uno que ya no está, el primero creado, como antes de haber hermanos.
 */
export const META_ACTIVE_CHILD = 'active_child'

/**
 * Cuántos hijos caben en un cuaderno. Se comprueba al añadir; de él sale el tramo de ids de avisos de cada uno
 * (`reminders/childSlot.ts`), así que no se sube sin mirar esos tramos.
 */
export const MAX_CHILDREN = 8

/**
 * El orden de los hermanos: por fecha de alta y, a igualdad, por id. Es estable y el mismo en todos los móviles
 * (aunque dos hayan añadido un hijo a la vez y se fusionen después): de él salen «el primero» y el tramo de avisos de
 * cada niño (`reminders/childSlot.ts`).
 */
export function byCreation(a: Entry<'child'>, b: Entry<'child'>): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

/** Los niños del cuaderno, por orden de alta. */
export async function listChildren(store: Pick<Store, 'list'>): Promise<Entry<'child'>[]> {
  return (await store.list<'child'>({ types: ['child'] })).sort(byCreation)
}

/** El activo entre `children` (ya ordenados): el de `id` si sigue ahí; si no, el primero. */
export function pickActive(children: Entry<'child'>[], id: string | null): Entry<'child'> | null {
  return children.find((c) => c.id === id) ?? children[0] ?? null
}

/** El niño abierto en este móvil, leído del almacén (para lo que corre fuera de React: avisos, widget, sin pantalla). */
export async function readActiveChild(store: Pick<Store, 'list' | 'getMeta'>): Promise<Entry<'child'> | null> {
  const [children, id] = await Promise.all([listChildren(store), store.getMeta(META_ACTIVE_CHILD)])
  return pickActive(children, id)
}
