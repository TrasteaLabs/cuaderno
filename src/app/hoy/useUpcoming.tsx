import { Icon } from '../../ui/icons/Icon'
import type { ComponentProps } from 'react'
import { nextDaily } from '../../domain/daily'
import { addDays } from '../../domain/dates'
import { isAppointment } from '../../domain/calendar'
import { missingStarterTemplates } from '../../domain/procedures'
import { appointmentItems, backupReminder, birthdayItems, foodItems, nextMonthly, procedureItems, visitFollowUps, type Upcoming } from '../../domain/upcoming'
import type { Entry, IsoDate, RecordType } from '../../domain/types'
import { to } from '../../domain/paths'
import { META_SYNC_BACKEND, META_SYNC_LAST } from '../../sync/service'
import { META_LAST_BACKUP } from '../settings/SettingsScreen'
import { vaccineUpcoming } from '../health/vaccinePlan'
import { useSnoozed } from '../reminders/snooze'
import { useLive, useServices } from '../services'
import { useFeedback } from '../../ui/feedback'
import type { AgendaItem, AgendaList } from '../agenda'

export interface UpcomingData {
  /** Lo vencido o pendiente de hacer, con la fecha en que tocaba. */
  pending: Upcoming[]
  /** Lo que viene, en orden de calendario. */
  next: Upcoming[]
  /** Lo que se hace deslizando una fila de Pendiente (SU-09). */
  actions: NonNullable<ComponentProps<typeof AgendaList>['actions']>
}

/** Los tipos de los que sale lo próximo (los alimentos probados y la cuenta llegan de `useTodayFacts`). */
const UPCOMING_TYPES: RecordType[] = ['monthly', 'daily', 'note', 'interview', 'procedure', 'vaccine', 'health', 'contact']

/**
 * Lo próximo y lo pendiente de Hoy: el cumplemés, su primer mes, los cumpleaños, los trámites, las vacunas,
 * las citas y las copias. `shared` trae lo que Hoy ya ha leído para otros bloques (los alimentos probados y la
 * cuenta de registros), para no pedirlo dos veces; hasta que llega, `null`, y `'error'` si no se ha podido leer.
 */
export function useUpcoming(child: Entry<'child'>, day: IsoDate, shared: { tries: Entry<'food_try'>[]; total: number } | undefined): UpcomingData | 'error' | null {
  const expecting = child.data.born === false
  const { notebook, store } = useServices()
  const { data, error } = useLive(
    async ({ store }) => {
      const [monthlies, procs, vaccines, visits, contacts, notes, interviews, dailies] = await Promise.all([
        store.list<'monthly'>({ types: ['monthly'], childId: child.id }),
        store.list<'procedure'>({ types: ['procedure'], childId: child.id }),
        store.list<'vaccine'>({ types: ['vaccine'], childId: child.id }),
        store.list<'health'>({ types: ['health'], childId: child.id, from: addDays(day, -4), topLevel: true }),
        // De la casa (017): los contactos son de todos los hermanos.
        store.list<'contact'>({ types: ['contact'] }),
        store.list<'note'>({ types: ['note'], childId: child.id }),
        store.list<'interview'>({ types: ['interview'], childId: child.id }),
        store.list<'daily'>({ types: ['daily'], childId: child.id }),
      ])
      // Con la sincronización conectada, la carpeta de Drive también es una copia (D39).
      const synced = (await store.getMeta(META_SYNC_BACKEND)) ? await store.getMeta(META_SYNC_LAST) : null
      const lastBackup = [await store.getMeta(META_LAST_BACKUP), synced].filter((x): x is string => !!x).sort().pop() ?? null
      return { monthlies, procs, vaccines, visits, contacts, letters: notes.filter((n) => n.data.letter), interviews, dailies, lastBackup, syncing: !!synced }
    },
    [child.id, day],
    UPCOMING_TYPES,
  )
  // Lo pospuesto con «Mañana» no sale hasta mañana (SU-09).
  const snoozed = useSnoozed(child.id)
  const { toast } = useFeedback()
  if (error && !data) return 'error'
  if (!data || !shared) return null

  const now = new Date()
  const upcoming: Upcoming[] = []
  const m = nextMonthly(child.data.birthDate, day, data.monthlies)
  if (m) upcoming.push(m)
  // Su primer mes, día a día (U3-05).
  const daily = expecting ? null : nextDaily(child.data.birthDate, day, data.dailies)
  if (daily) upcoming.push(daily)
  if (!expecting) upcoming.push(...birthdayItems(child.data.birthDate, day, data.letters, data.interviews))
  upcoming.push(...procedureItems(data.procs, day, child.data), ...foodItems(shared.tries, day), ...vaccineUpcoming(child, day, data.vaccines))
  const contactName = new Map(data.contacts.map((c) => [c.id, c.data.name]))
  // Solo las citas (D44): una consulta de hoy que ya pasó no es «lo próximo».
  upcoming.push(...appointmentItems(data.visits.filter((v) => v.date && isAppointment(v.date, v.time, now)), day, (v) => (v.data.contactId ? contactName.get(v.data.contactId) : undefined) ?? v.data.place))
  // La cita que ya pasó sin apuntar (P-01): sus medidas y vacunas llenan Crecimiento y Vacunas.
  upcoming.push(...visitFollowUps(data.visits, now))
  if (expecting && missingStarterTemplates(data.procs).length > 0) upcoming.push({ id: 'birth-papers', kind: 'procedure', title: 'Trámites del nacimiento', detail: 'Qué hay que hacer y en qué plazo', date: null, path: to.papers, priority: 1 })
  // El cuaderno de prueba no tiene copias (D13).
  const backup = notebook === 'prueba' ? null : backupReminder(data.lastBackup, shared.total, now, data.syncing)
  if (backup) upcoming.push(backup)
  // Con fecha, en orden de calendario; lo pendiente sin fecha, al final por prioridad.
  upcoming.sort((a, b) => (a.date && b.date ? a.date.localeCompare(b.date) || a.priority - b.priority : a.date ? -1 : b.date ? 1 : a.priority - b.priority))

  // Lo vencido o pendiente de hacer va aparte, antes que lo que viene (con su fecha, no «ya»).
  const pending = upcoming.filter((u) => (u.pending || !u.date || u.date < day) && !snoozed.isSnoozed(u.id, day))
  const next = upcoming.filter((u) => !u.pending && u.date && u.date >= day)
  // Deslizando una fila de Pendiente (SU-09): «Mañana» la pospone; un trámite, además, se da por hecho.
  const actions = (u: AgendaItem) => {
    const proc = data.procs.find((p) => p.id === u.id)
    return {
      left: {
        label: 'Mañana',
        icon: <Icon name="event_upcoming" size="md" />,
        tone: 'later' as const,
        run: () => {
          snoozed.snooze(u.id)
          toast('Lo veréis mañana', { label: 'Deshacer', run: () => snoozed.unsnooze(u.id) })
        },
      },
      right: proc && {
        label: 'Hecho',
        icon: <Icon name="check" size="md" />,
        tone: 'done' as const,
        run: () => {
          const prev = proc.data
          void store.update<'procedure'>(proc.id, { data: { ...prev, status: 'hecho', history: [...prev.history, { status: 'hecho', at: new Date().toISOString() }] } })
          toast(`Hecho: ${prev.title}`, { label: 'Deshacer', run: () => void store.update<'procedure'>(proc.id, { data: prev }) })
        },
      },
    }
  }
  return { pending, next, actions }
}
