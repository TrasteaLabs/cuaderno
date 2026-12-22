import { planTap, snapshotFrom, widgetSnapshot, type TapPlan, type WidgetSnapshot, type WidgetTap } from '../../domain/sleepWidget'
import { openWake, sleepPlacement } from '../../domain/sleep'
import type { SleepFinish } from '../../domain/sleepEdit'
import { readSleeps } from '../../domain/sleepKinds'
import { listChildren } from '../../domain/children'
import type { Store } from '../../store/records'
import type { Entry, SleepData } from '../../domain/types'
import { readWidgetNotify } from './widgetPrefs'

/**
 * Apunta un sueño nuevo. Si el anterior se quedó abierto al despertarse (D115), lo cierra en esa hora. Las dos cosas
 * van en una transacción: si se cortara entre las dos, el toque repetido creería que ya está hecho y ese sueño se
 * perdería. Devuelve cómo deshacer las dos.
 */
export async function createSleep(store: Store, childId: string, data: SleepData, finish: SleepFinish | null): Promise<() => Promise<void>> {
  const id = crypto.randomUUID()
  await store.batch(async (tx) => {
    if (finish) await store.update<'sleep'>(finish.entry.id, { data: finish.data }, tx)
    await store.create({ id, type: 'sleep', childId, ...sleepPlacement(new Date(data.start)), data }, tx)
  }, ['sleep'])
  return () =>
    store.batch(async (tx) => {
      await store.markDeleted(id, tx)
      if (finish) await store.update<'sleep'>(finish.entry.id, { data: finish.entry.data }, tx)
    }, ['sleep'])
}

/** Guarda lo que hace un toque. Devuelve cómo deshacerlo, o null si no ha cambiado nada. */
async function applyPlan(store: Store, childId: string, plan: TapPlan): Promise<(() => Promise<void>) | null> {
  if (plan.kind === 'create') return createSleep(store, childId, plan.data, plan.finish)
  if (plan.kind !== 'update') return null
  await store.update<'sleep'>(plan.entry.id, { data: plan.data })
  return async () => void (await store.update<'sleep'>(plan.entry.id, { data: plan.entry.data }))
}

/** Lo que haría el botón grande de Hoy, sin abrir la hoja: el acceso directo del icono (IDEA-01). */
export async function tapMainAction(store: Store, child: Entry<'child'>, now = new Date()): Promise<{ tap: WidgetTap; plan: TapPlan; undo: (() => Promise<void>) | null }> {
  const sessions = await recentSleep(store, child)
  const running = readSleeps(sessions, now).find((s) => !s.data.end)
  const action = !running ? 'sleep' : openWake(running.data) ? 'backToSleep' : running.data.kind === 'noche' ? 'nightWake' : 'wake'
  const tap: WidgetTap = { id: '', action, at: now.getTime(), child: child.id }
  const plan = planTap(sessions, tap, now)
  return { tap, plan, undo: await applyPlan(store, child.id, plan) }
}

/**
 * Pasa al cuaderno lo tocado en el widget o en la notificación (D51), en el orden en que se tocó y con
 * su hora. `planTap` no inventa nada si ya no encaja con lo apuntado: lo dice en `skipped`. Lo usan la
 * app al abrirse y Android con la app cerrada (D67), sin pantalla.
 */
async function applyWidgetTaps(store: Store, child: Entry<'child'>, taps: WidgetTap[]): Promise<{ applied: WidgetTap[]; skipped: string[] }> {
  const applied: WidgetTap[] = []
  const skipped: string[] = []
  for (const tap of [...taps].sort((a, b) => a.at - b.at)) {
    const plan = planTap(await recentSleep(store, child), tap)
    if (await applyPlan(store, child.id, plan)) applied.push(tap)
    if (plan.kind === 'skip') skipped.push(plan.reason)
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
