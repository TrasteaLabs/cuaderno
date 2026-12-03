import type { Store } from '../../store/records'
import { readChildMeta, writeChildMeta } from '../childMeta'

/**
 * Avisos de salud y calendario (D45). Encendidos por defecto: son cosas que la familia ha apuntado
 * (una cita, una medicina) o fechas del calendario oficial, no recomendaciones.
 */
export interface CalendarReminderPrefs {
  /** Cada toma de una medicina con pauta. */
  medication: boolean
  /** Citas: unos días antes y el mismo día. */
  appointments: boolean
  daysBefore: number
  sameDay: boolean
  /** El día que le toca una vacuna del calendario sin cita cerca. */
  vaccines: boolean
  /** Plazos de trámites abiertos. */
  procedures: boolean
  /** La foto del mes el día que cumple meses y, en su primer mes, la foto del día. */
  photos: boolean
}

export const DEFAULT_CALENDAR_PREFS: CalendarReminderPrefs = { medication: true, appointments: true, daysBefore: 2, sameDay: true, vaccines: true, procedures: true, photos: true }
export const META_CALENDAR_REMINDERS = 'calendar_reminders'

export async function readCalendarPrefs(store: Store, childId: string): Promise<CalendarReminderPrefs> {
  const raw = await readChildMeta(store, META_CALENDAR_REMINDERS, childId)
  if (!raw) return DEFAULT_CALENDAR_PREFS
  try {
    return { ...DEFAULT_CALENDAR_PREFS, ...(JSON.parse(raw) as Partial<CalendarReminderPrefs>) }
  } catch {
    return DEFAULT_CALENDAR_PREFS
  }
}

export async function writeCalendarPrefs(store: Store, childId: string, prefs: CalendarReminderPrefs) {
  await writeChildMeta(store, META_CALENDAR_REMINDERS, childId, JSON.stringify(prefs))
}
