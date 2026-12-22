import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { Store } from '../../store/records'
import type { Entry } from '../../domain/types'
import { toIsoTime, theHour } from '../../domain/dates'
import { openWake } from '../../domain/sleep'
import { readSleeps } from '../../domain/sleepKinds'
import { FORGOTTEN_NAP_HOURS, FORGOTTEN_NIGHT_HOURS, forgottenHours } from '../../domain/sleepCheck'
import { canNotify, NOTICE_COLOR, NOTICE_ICON } from '../reminders/notify'
import { readChildMeta, writeChildMeta } from '../childMeta'
import { reminderSlot } from '../reminders/childSlot'

/**
 * Avisos de sueño (D20), locales y sin internet:
 * - cronómetro olvidado (por defecto, sí): un sueño en marcha mucho más de lo plausible;
 * - «sin sueño apuntado en X horas» (por defecto, no): para no olvidar registrar;
 * - «avísame si duerme más de X horas» (solo si la familia pone la cifra; la app no propone ninguna).
 * No hay avisos de «duerme demasiado» o «lleva demasiado despierta» como recomendación general.
 */
export interface SleepReminderPrefs {
  forgotten: boolean
  noLogHours: number | null
  longSleepHours: number | null
}

export const DEFAULT_PREFS: SleepReminderPrefs = { forgotten: true, noLogHours: null, longSleepHours: null }
export const META_SLEEP_REMINDERS = 'sleep_reminders'

/** Umbrales del cronómetro olvidado: los de «Revisad este sueño» (D100, `domain/sleepCheck.ts`). */
export { FORGOTTEN_NAP_HOURS, FORGOTTEN_NIGHT_HOURS }

const ID_FORGOTTEN = 101
const ID_LONG = 102
const ID_NOLOG = 103

export async function readPrefs(store: Store, childId: string): Promise<SleepReminderPrefs> {
  const raw = await readChildMeta(store, META_SLEEP_REMINDERS, childId)
  if (!raw) return DEFAULT_PREFS
  try {
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<SleepReminderPrefs>) }
  } catch {
    return DEFAULT_PREFS
  }
}

/** El aviso de que han cambiado (013): el bloque del sueño de Hoy se entera sin reabrir la app. */
export const PREFS_CHANGED = 'cuaderno:sleep-reminders'

export async function writePrefs(store: Store, childId: string, prefs: SleepReminderPrefs) {
  await writeChildMeta(store, META_SLEEP_REMINDERS, childId, JSON.stringify(prefs))
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PREFS_CHANGED))
}

/** ¿Lleva el cronómetro en marcha más de lo plausible? (también se avisa dentro de la app). */
export function looksForgotten(s: Entry<'sleep'>, now = new Date()): boolean {
  if (s.data.end) return false
  const hours = (now.getTime() - new Date(s.data.start).getTime()) / 3600_000
  return hours >= forgottenHours(s.data)
}

/** Programa (o cancela) los avisos según el estado actual del sueño. Se llama tras cada cambio. */
export async function syncSleepReminders(store: Store, child: Entry<'child'>): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    // Su tramo (017): con hermanos, cada uno los suyos; el primero, los ids de siempre.
    const slot = await reminderSlot(store, child)
    if (!slot) return
    const off = slot.offset
    await LocalNotifications.cancel({ notifications: [{ id: ID_FORGOTTEN + off }, { id: ID_LONG + off }, { id: ID_NOLOG + off }] })
    // Sin nacer, nada que avisar; pero su tramo se vacía antes: tras fusionar dos altas puede traer avisos de un hermano.
    if (child.data.born === false) return
    const prefs = await readPrefs(store, child.id)
    // Como se leen en las pantallas: con un despertar largo, lo que está en marcha es lo de después (D115).
    const recent = readSleeps(await store.list<'sleep'>({ types: ['sleep'], childId: child.id, limit: 6 }))
    const open = recent.find((s) => !s.data.end) ?? null
    // Sin dormir en mitad de ese sueño: cuenta desde que se despertó, y al volver a dormirse se programan otra vez.
    const wake = open && openWake(open.data)
    const running = wake ? null : open
    const ends = [...recent.flatMap((s) => (s.data.end ? [s.data.end] : [])), ...(wake ? [wake.start] : [])]
    const lastEnd = ends.map((e) => new Date(e).getTime()).sort((a, b) => b - a)[0]
    const now = Date.now()
    const plan: { id: number; title: string; body: string; at: number }[] = []
    if (running) {
      const start = new Date(running.data.start).getTime()
      // La hora exacta en que empezó, no «hace un rato» (H10); «ayer» si el aviso cae al día siguiente.
      const sinceAt = (at: number) => `desde ${new Date(at).toDateString() === new Date(start).toDateString() ? '' : 'ayer a '}${theHour(toIsoTime(new Date(start)))}`
      if (prefs.forgotten) {
        const at = start + forgottenHours(running.data) * 3600_000
        plan.push({ id: ID_FORGOTTEN, title: '¿Se os olvidó parar el cronómetro?', body: `El sueño de ${child.data.name} está en marcha ${sinceAt(at)}. Si ya se despertó, poned la hora.`, at })
      }
      if (prefs.longSleepHours) {
        const at = start + prefs.longSleepHours * 3600_000
        plan.push({ id: ID_LONG, title: `${child.data.name} lleva ${prefs.longSleepHours} h durmiendo`, body: `Duerme ${sinceAt(at)}. Es el aviso que pusisteis en Ajustes.`, at })
      }
    } else if (prefs.noLogHours && lastEnd) {
      plan.push({ id: ID_NOLOG, title: 'Sin sueño apuntado', body: `No hay ningún sueño apuntado desde ${theHour(toIsoTime(new Date(lastEnd)))}. ¿Se os pasó apuntarlo?`, at: lastEnd + prefs.noLogHours * 3600_000 })
    }
    const future = plan.filter((p) => p.at > now + 30_000)
    if (!future.length) return
    if (!(await canNotify())) return
    await LocalNotifications.schedule({ notifications: future.map((p) => ({ id: p.id + off, title: slot.title(p.title), body: p.body, schedule: { at: new Date(p.at) }, extra: { childId: slot.childId }, isExactNotification: false, smallIcon: NOTICE_ICON, iconColor: NOTICE_COLOR.sueno })) })
  } catch (e) {
    // Un aviso que no se programa no debe romper el registro del sueño.
    console.error(e)
  }
}
