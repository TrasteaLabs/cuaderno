import { isAppointment } from '../../domain/calendar'
import { addDays } from '../../domain/dates'
import { to } from '../../domain/paths'
import type { Entry, IsoDate } from '../../domain/types'
import { appointmentItems, type Upcoming } from '../../domain/upcoming'
import { Section } from '../../ui/Screen'
import { AgendaList } from '../agenda'
import { MedicationRows, useActiveMedsLive, type MedNow } from '../health/MedicationNow'
import { useNav } from '../router'
import { useLive } from '../services'

export interface NowData {
  meds: MedNow[]
  /** La próxima cita, la que sea: sin el horizonte de 60 días de Hoy (la revisión de los 4 meses puede estar a 70). */
  next: Upcoming | null
}

/** Lo de ahora: las pautas en curso y la próxima cita. `null` mientras carga; `'error'` si no se ha podido leer. */
export function useNowData(child: Entry<'child'>, day: IsoDate): NowData | 'error' | null {
  const meds = useActiveMedsLive(child.id)
  const { data: next, error } = useLive(
    async ({ store }) => {
      const [visits, contacts] = await Promise.all([store.list<'health'>({ types: ['health'], childId: child.id, topLevel: true, from: day, order: 'asc' }), store.list<'contact'>({ types: ['contact'] })])
      const names = new Map(contacts.map((c) => [c.id, c.data.name]))
      const placeOf = (v: Entry<'health'>) => (v.data.contactId ? names.get(v.data.contactId) : undefined) ?? v.data.place
      const coming = visits.filter((v) => v.date && isAppointment(v.date, v.time)).sort((a, b) => `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`))
      return appointmentItems(coming, day, placeOf, Infinity)[0] ?? null
    },
    [child.id, day],
    ['health', 'contact'],
  )
  if ((error && next === undefined) || (meds.error && meds.data === undefined)) return 'error'
  if (!meds.data || next === undefined) return null
  return { meds: meds.data, next }
}

/**
 * «Ahora» (N1): lo que toca dar y la próxima cita, en una sola lista, con «Apuntar una cita» al lado. Sin nada de
 * eso no sale: la cita se apunta desde «+» (la primera fila) o desde el calendario.
 */
export function NowSection({ data, day }: { data: NowData; day: IsoDate }) {
  const nav = useNav()
  if (!data.meds.length && !data.next) return null
  return (
    <Section
      kicker="Ahora"
      className="expediente__now"
      action={
        <button className="link-btn" onClick={() => nav.push(to.create('health', { kind: 'revision', cita: true, date: addDays(day, 1) }))}>
          Apuntar una cita
        </button>
      }
    >
      <div className="expediente__now-list">
        {data.meds.length > 0 && <MedicationRows items={data.meds} />}
        {data.next && <AgendaList items={[data.next]} day={day} />}
      </div>
    </Section>
  )
}
