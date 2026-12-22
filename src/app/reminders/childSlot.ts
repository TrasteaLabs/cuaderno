import type { Store } from '../../store/records'
import type { Entry } from '../../domain/types'
import { listChildren } from '../../domain/children'

/**
 * Los avisos de cada hijo (017). Cada niño tiene su tramo de ids: el primero creado, los de siempre (sueño 101–103,
 * comida 2001 y 2100+, tomas 3000–3299, calendario 4000–4299), para que nadie tenga avisos duplicados ni huérfanos al
 * actualizar; el segundo, los mismos más 10 000; el tercero, más 20 000… Cada tramo de un módulo cabe de sobra en
 * 10 000, así que dos niños nunca chocan y recalcular los de uno no toca los del otro.
 *
 * El orden es el de alta (`byCreation`: fecha de creación y, a igualdad, id), el mismo en todos los móviles aunque dos
 * hayan añadido un hijo a la vez antes de ponerse al día.
 */
export const REMINDER_SLOT_SIZE = 10_000

/**
 * Los avisos del cuaderno de prueba, a partir de aquí: abrirlo no toca los del real, que siguen llegando. Los de todos
 * los hijos del real caben de sobra por debajo (`MAX_CHILDREN`).
 */
export const DEMO_OFFSET = 100_000

const demoStores = new WeakSet<object>()
/** Los avisos que salgan de este almacén son del cuaderno de prueba. */
export function markDemoStore(store: object) {
  demoStores.add(store)
}

export interface ReminderSlot {
  /** Lo que se suma a los ids de siempre. */
  offset: number
  childId: string
  /** Con hermanos, el título dice de quién es («Hugo · Sin sueño apuntado»), si no lo dice ya. */
  title(text: string): string
}

/** El tramo de un niño entre sus hermanos ya ordenados; `null` si no está (borrado mientras se programaba). */
export function slotOf(children: Entry<'child'>[], child: Entry<'child'>): ReminderSlot | null {
  const i = children.findIndex((c) => c.id === child.id)
  if (i < 0) return null
  const name = children.length > 1 ? child.data.name.trim().split(/\s+/)[0] : ''
  const named = name ? new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u') : null
  return { offset: i * REMINDER_SLOT_SIZE, childId: child.id, title: (t) => (!named || named.test(t) ? t : `${name} · ${t}`) }
}

export async function reminderSlot(store: Pick<Store, 'list'>, child: Entry<'child'>): Promise<ReminderSlot | null> {
  const slot = slotOf(await listChildren(store), child)
  return slot && demoStores.has(store) ? { ...slot, offset: slot.offset + DEMO_OFFSET } : slot
}
