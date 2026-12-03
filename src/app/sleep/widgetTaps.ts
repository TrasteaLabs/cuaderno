import { planTap, snapshotFrom, widgetSnapshot, type WidgetSnapshot, type WidgetTap } from '../../domain/sleepWidget'
import { sleepPlacement } from '../../domain/sleep'
import { listChildren } from '../../domain/children'
import type { Store } from '../../store/records'
import type { Entry } from '../../domain/types'
import { readWidgetNotify } from './widgetPrefs'

/**
 * Pasa al cuaderno lo tocado en el widget o en la notificación (D51), en el orden en que se tocó y con
 * su hora. `planTap` no inventa nada si ya no encaja con lo apuntado: lo dice en `skipped`. Lo usan la
 * app al abrirse y Android con la app cerrada (D67), sin pantalla.
 */
export async function applyWidgetTaps(store: Store, child: Entry<'child'>, taps: WidgetTap[]): Promise<{ applied: WidgetTap[]; skipped: string[] }> {
  const applied: WidgetTap[] = []
  const skipped: string[] = []
  for (const tap of [...taps].sort((a, b) => a.at - b.at)) {
    const plan = planTap(await recentSleep(store, child), tap)
    if (plan.kind === 'create') {
      await store.create({ type: 'sleep', childId: child.id, ...sleepPlacement(new Date(tap.at)), data: plan.data })
      applied.push(tap)
    } else if (plan.kind === 'update') {
      await store.update<'sleep'>(plan.entry.id, { data: plan.data })
      applied.push(tap)
    } else if (plan.kind === 'skip') {
      skipped.push(plan.reason)
    }
  }
  return { applied, skipped }
}

/**
 * Cada toque, a su niño (017): al de la foto que se veía al tocar (`tap.child`). Uno de antes de haber hermanos, sin
 * niño, es del primero, como siempre. Uno de un niño que este cuaderno no tiene (el de prueba frente al real) no se
 * pasa a nadie y se queda en la cola. Los de un niño sin nacer tampoco: su widget no tiene botones.
 */
export function tapsByChild(children: Entry<'child'>[], taps: WidgetTap[]): { child: Entry<'child'>; taps: WidgetTap[] }[] {
  const out = new Map<string, { child: Entry<'child'>; taps: WidgetTap[] }>()
  for (const tap of taps) {
    const child = tap.child ? children.find((c) => c.id === tap.child) : children[0]
    if (!child || child.data.born === false) continue
    const group = out.get(child.id) ?? { child, taps: [] }
    group.taps.push(tap)
    out.set(child.id, group)
  }
  return [...out.values()]
}

/** Pasa la cola entera, cada toque a su niño. Devuelve lo pasado (para quitarlo de la cola) y los niños que han cambiado. */
export async function applyAllWidgetTaps(store: Store, taps: WidgetTap[]): Promise<{ applied: WidgetTap[]; skipped: string[]; handled: WidgetTap[]; changed: Entry<'child'>[] }> {
  const applied: WidgetTap[] = []
  const skipped: string[] = []
  const handled: WidgetTap[] = []
  const changed: Entry<'child'>[] = []
  for (const group of tapsByChild(await listChildren(store), taps)) {
    let r: Awaited<ReturnType<typeof applyWidgetTaps>>
    try {
      r = await applyWidgetTaps(store, group.child, group.taps)
    } catch (e) {
      // Lo de los hermanos ya pasado se acusa igual, para no apuntarlo dos veces; el resto sigue en la cola.
      console.error(e)
      break
    }
    applied.push(...r.applied)
    skipped.push(...r.skipped)
    handled.push(...group.taps)
    if (r.applied.length) changed.push(group.child)
  }
  return { applied, skipped, handled, changed }
}

/**
 * La foto del estado que se le da a Android para dibujar el widget y la notificación. Lleva el id del niño (017),
 * para que lo que se toque vaya a él, y con hermanos su nombre, para que se vea de quién es.
 */
export async function currentWidgetSnapshot(store: Store, child: Entry<'child'>): Promise<WidgetSnapshot> {
  const [sessions, notify, children] = await Promise.all([recentSleep(store, child), readWidgetNotify(store, child.id), listChildren(store)])
  const snap = widgetSnapshot(sessions, child, notify)
  const name = children.length > 1 ? child.data.name.trim().split(/\s+/)[0] : undefined
  return { ...snap, child: child.id, ...(name ? { name } : {}) }
}

const recentSleep = (store: Store, child: Entry<'child'>) => store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: snapshotFrom() })
