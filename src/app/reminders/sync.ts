import { LocalNotifications } from '@capacitor/local-notifications'
import { Capacitor } from '@capacitor/core'
import type { Store } from '../../store/records'
import type { Entry } from '../../domain/types'
import { planCalendarReminders, planDoseReminders } from '../../domain/reminders'
import { currentSlot, doseFor, givenDoses, pickSlot, type GivenDose } from '../../domain/medication'
import { toIsoDate, toIsoTime } from '../../domain/dates'
import { META_AUTHOR } from '../memories/parts'
import { readCalendarPrefs } from './prefs'
import { replaceRange, type Planned } from './notify'
import { reminderSlot } from './childSlot'

/** Rangos de ids de aviso del primer niño (los de sueño y alimentación están por debajo de 3000); sus hermanos, desplazados (`childSlot.ts`). */
const MED_MIN = 3000
const MED_MAX = 3300
const CAL_MIN = 4000
const CAL_MAX = 4300

export const DOSE_ACTION_TYPE = 'MED_DOSE'

/** Las tomas de la próxima semana que faltan (D45). Se recalcula con cada cambio de medicinas o tomas. */
export async function syncMedicationReminders(store: Store, child: Entry<'child'>): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    const slot = await reminderSlot(store, child)
    if (!slot) return
    const off = slot.offset
    const prefs = await readCalendarPrefs(store, child.id)
    let plan: Planned[] = []
    if (prefs.medication && child.data.born !== false) {
      const meds = await store.list<'medication'>({ types: ['medication'], childId: child.id })
      const doses = meds.length ? await store.list<'dose'>({ types: ['dose'], parentIn: meds.map((m) => m.id) }) : []
      plan = planDoseReminders(meds, doses, new Date())
        .slice(0, MED_MAX - MED_MIN)
        .map((r, i) => ({ id: MED_MIN + off + i, title: slot.title(r.title), body: r.body, at: r.at, exact: true, actionTypeId: DOSE_ACTION_TYPE, extra: { path: r.path, medId: r.medId, slot: r.slot, childId: slot.childId } }))
    }
    await replaceRange(MED_MIN + off, MED_MAX + off, plan)
  } catch (e) {
    // Un aviso que no se programa no debe romper lo apuntado.
    console.error(e)
  }
}

/** Citas, vacunas que tocan, plazos de trámites y fotos del mes y del día de los próximos 60 días (D45, D46). */
export async function syncCalendarReminders(store: Store, child: Entry<'child'>): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    const slot = await reminderSlot(store, child)
    if (!slot) return
    const off = slot.offset
    const prefs = await readCalendarPrefs(store, child.id)
    const [visits, vaccines, procs, contacts, monthlies, dailies] = await Promise.all([
      store.list<'health'>({ types: ['health'], childId: child.id, topLevel: true, from: toIsoDate(new Date()) }),
      store.list<'vaccine'>({ types: ['vaccine'], childId: child.id }),
      store.list<'procedure'>({ types: ['procedure'], childId: child.id }),
      // De la casa (017): los contactos son de todos los hermanos.
      store.list<'contact'>({ types: ['contact'] }),
      store.list<'monthly'>({ types: ['monthly'], childId: child.id }),
      store.list<'daily'>({ types: ['daily'], childId: child.id }),
    ])
    const name = new Map(contacts.map((c) => [c.id, c.data.name]))
    const plan = planCalendarReminders({ child: child.data, visits, vaccines, procs, monthlies, dailies, placeOf: (v) => (v.data.contactId ? name.get(v.data.contactId) : undefined) ?? v.data.place, prefs, now: new Date() })
      .slice(0, CAL_MAX - CAL_MIN)
      .map((r, i) => ({ id: CAL_MIN + off + i, title: slot.title(r.title), body: r.body, at: r.at, extra: { path: r.path, childId: slot.childId } }))
    await replaceRange(CAL_MIN + off, CAL_MAX + off, plan)
  } catch (e) {
    console.error(e)
  }
}

/**
 * Apunta una toma dada (D45). Cubre la toma prevista que se diga (la del aviso) o, si no, la más
 * cercana; queda quién la dio (la firma de este móvil). Si la que se dice ya estaba dada, no apunta
 * nada y la devuelve en `already`: apuntarla en la siguiente dejaría sin aviso una que falta.
 */
export async function giveDose(store: Store, med: Entry<'medication'>, opts: { at?: Date; slot?: string | null } = {}): Promise<{ dose: Entry<'dose'> | null; already: GivenDose | null }> {
  const at = opts.at ?? new Date()
  const doses = givenDoses(await store.list<'dose'>({ types: ['dose'], parentId: med.id }))
  // El horario se ha podido mover después de programar el aviso.
  const asked = opts.slot ? currentSlot(med, new Date(opts.slot)) : null
  const already = asked && doseFor(med, asked, doses)
  if (already) {
    await clearDoseNotices(med.id, [opts.slot!, asked.toISOString()])
    return { dose: null, already }
  }
  const slot = (asked ?? pickSlot(med, doses, at))?.toISOString() ?? null
  const by = (await store.getMeta(META_AUTHOR)) ?? undefined
  const dose = await store.create({ type: 'dose', childId: med.childId, parentId: med.id, date: toIsoDate(at), time: toIsoTime(at), data: { at: at.toISOString(), slot, by } })
  await clearDoseNotices(med.id, slot ? [slot, ...(opts.slot ? [opts.slot] : [])] : null)
  return { dose, already: null }
}

/** Quita de la barra los avisos de esas tomas (todos los de la medicina, con `null`), que ya sobran. */
async function clearDoseNotices(medId: string, slots: string[] | null): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    const { notifications } = await LocalNotifications.getDeliveredNotifications()
    if (!notifications.length) return
    // En Android los de la barra llegan sin nuestro `extra` (y en `data`, solo lo del sistema): está en los guardados, por su id.
    const saved = await LocalNotifications.getByIds({ ids: notifications.map((n) => n.id) })
    const stale = notifications.filter((n) => {
      const extra = [n.extra, n.data, saved.notifications.find((s) => s.id === n.id)?.extra].find((x) => x?.medId) as Record<string, string> | undefined
      return extra?.medId === medId && (!slots || slots.includes(extra.slot))
    })
    if (stale.length) await LocalNotifications.removeDeliveredNotifications({ notifications: stale })
  } catch (e) {
    console.error(e)
  }
}
