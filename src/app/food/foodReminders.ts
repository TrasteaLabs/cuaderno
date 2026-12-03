import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { Store } from '../../store/records'
import type { Entry, IsoDate } from '../../domain/types'
import { ageAt } from '../../domain/age'
import { addDays, toIsoDate, today } from '../../domain/dates'
import { DISMISS_DAYS, ideaFor, type Dismissed } from '../../domain/foodIdea'
import { canNotify, NOTICE_COLOR, NOTICE_ICON } from '../reminders/notify'
import { readChildMeta, writeChildMeta } from '../childMeta'
import { reminderSlot } from '../reminders/childSlot'

/**
 * Avisos de alimentación (D26), locales y apagados por defecto:
 * - «¿Qué tal le sentó…?»: al día siguiente de apuntar un alimento sin anotar cómo fue, a la hora
 *   elegida. Es para completar el registro, no una espera antes de ofrecer otro alimento;
 * - «Una idea para probar»: una vez por semana, el día y la hora elegidos. Usa la misma función que
 *   Hoy (ideaFor) con los mismos datos, así que nunca propone algo distinto; si ese día Hoy no
 *   tendría idea, no hay aviso.
 * Se recalculan tras cada cambio (apuntar, apartar una idea, cambiar los ajustes, abrir Hoy).
 */
export interface FoodReminderPrefs {
  followUp: boolean
  followUpHour: number
  weekly: boolean
  /** 0 domingo … 6 sábado */
  weekday: number
  weeklyHour: number
}

export const DEFAULT_FOOD_PREFS: FoodReminderPrefs = { followUp: false, followUpHour: 10, weekly: false, weekday: 6, weeklyHour: 10 }
export const META_FOOD_REMINDERS = 'food_reminders'
export const META_IDEA_DISMISSED = 'food_idea_dismissed'

const ID_WEEKLY = 2001
const ID_FOLLOW_BASE = 2100
const MAX_FOLLOW = 40

/** Un ajuste de su niño (017, `childMeta.ts`). */
async function readJson<T>(store: Store, key: string, childId: string, fallback: T): Promise<T> {
  const raw = await readChildMeta(store, key, childId)
  if (!raw) return fallback
  try {
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) }
  } catch {
    return fallback
  }
}

export const readFoodPrefs = (store: Store, childId: string) => readJson(store, META_FOOD_REMINDERS, childId, DEFAULT_FOOD_PREFS)
export async function writeFoodPrefs(store: Store, childId: string, prefs: FoodReminderPrefs) {
  await writeChildMeta(store, META_FOOD_REMINDERS, childId, JSON.stringify(prefs))
}

/** Ideas apartadas (por alimento, hasta qué día). Se guardan como ajuste, no como registro. */
export const readDismissed = (store: Store, childId: string) => readJson<Dismissed>(store, META_IDEA_DISMISSED, childId, {})
export async function dismissIdea(store: Store, childId: string, keys: string[], how: keyof typeof DISMISS_DAYS, day: IsoDate = today()) {
  const current = await readDismissed(store, childId)
  // Se limpian las que ya vencieron para que no crezca sin fin.
  const kept = Object.fromEntries(Object.entries(current).filter(([, until]) => until > day))
  const until = addDays(day, DISMISS_DAYS[how])
  await writeChildMeta(store, META_IDEA_DISMISSED, childId, JSON.stringify({ ...kept, ...Object.fromEntries(keys.map((k) => [k, until])) }))
}

/** El próximo día de la semana elegido, a su hora, después de `now`. */
export function nextWeekly(now: Date, weekday: number, hour: number): Date {
  const d = new Date(now)
  d.setHours(hour, 0, 0, 0)
  const ahead = (weekday - d.getDay() + 7) % 7
  d.setDate(d.getDate() + ahead)
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 7)
  return d
}

export async function syncFoodReminders(store: Store, child: Entry<'child'>): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    // Su tramo (017): con hermanos, cada uno los suyos; el primero, los ids de siempre.
    const slot = await reminderSlot(store, child)
    if (!slot) return
    const off = slot.offset
    const pending = await LocalNotifications.getPending()
    const ours = pending.notifications.filter((n) => n.id === ID_WEEKLY + off || (n.id >= ID_FOLLOW_BASE + off && n.id < ID_FOLLOW_BASE + off + MAX_FOLLOW))
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) })
    // Sin nacer, nada que avisar; pero su tramo se vacía antes: tras fusionar dos altas puede traer avisos de un hermano.
    if (child.data.born === false) return

    const prefs = await readFoodPrefs(store, child.id)
    if (!prefs.followUp && !prefs.weekly) return
    const now = new Date()
    const tries = await store.list<'food_try'>({ types: ['food_try'], childId: child.id })
    const plan: { id: number; title: string; body: string; at: Date }[] = []

    if (prefs.followUp) {
      const open = tries.filter((t) => t.data.reaction == null && t.date && t.date >= addDays(today(now), -1))
      open.slice(0, MAX_FOLLOW).forEach((t, i) => {
        const at = new Date(`${addDays(t.date!, 1)}T00:00:00`)
        at.setHours(prefs.followUpHour, 0, 0, 0)
        plan.push({ id: ID_FOLLOW_BASE + i, title: `${t.data.foodName}: ¿qué tal le sentó?`, body: 'Anotadlo en su registro para tenerlo completo.', at })
      })
    }

    if (prefs.weekly) {
      const at = nextWeekly(now, prefs.weekday, prefs.weeklyHour)
      const day = toIsoDate(at)
      const idea = ideaFor({ months: ageAt(child.data.birthDate, day).months, day, tries, dismissed: await readDismissed(store, child.id) })
      if (idea) plan.push({ id: ID_WEEKLY, title: 'Una idea para probar', body: `Si os apetece: ${idea.food.name.toLowerCase()}. En su ficha, cómo ofrecérselo.`, at })
    }

    const future = plan.filter((p) => p.at.getTime() > now.getTime() + 30_000)
    if (!future.length) return
    if (!(await canNotify())) return
    await LocalNotifications.schedule({ notifications: future.map((p) => ({ id: p.id + off, title: slot.title(p.title), body: p.body, schedule: { at: p.at }, extra: { childId: slot.childId }, isExactNotification: false, smallIcon: NOTICE_ICON, iconColor: NOTICE_COLOR.avisos })) })
  } catch (e) {
    // Un aviso que no se programa no debe romper nada.
    console.error(e)
  }
}
