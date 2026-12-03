import { Icon } from '../../ui/icons/Icon'
import { ageInMonthsExact } from '../../domain/age'
import { isAppointment } from '../../domain/calendar'
import { groupContacts, healthContacts } from '../../domain/contacts'
import { formatCompactDate, parseDate } from '../../domain/dates'
import { measurementSummary, visitKindLabel } from '../../domain/kinds'
import { to } from '../../domain/paths'
import type { Entry, IsoDate } from '../../domain/types'
import { doseStates, planForChild, vaccineSummary } from '../../domain/vaccines'
import { HubRow } from '../../ui/rows'
import { Section } from '../../ui/Screen'
import type { GrowthPoint } from '../growth/GrowthChart'
import { GrowthSpark } from '../growth/GrowthSpark'
import { useNav } from '../router'
import { useLive } from '../services'
import { keep } from '../../ui/text'
import { useAssistant } from '../assistant/AssistantContext'

export interface HealthData {
  vaccines: Entry<'vaccine'>[]
  /** Sus medidas hasta hoy, de la primera a la última. */
  measures: Entry<'measurement'>[]
  /** La última consulta (no una cita que aún no ha llegado). */
  lastVisit: Entry<'health'> | null
  contacts: Entry<'contact'>[]
  /** Medicinas apuntadas alguna vez: sin ninguna, la fila de Medicación no sale. */
  medications: number
  /** Las dudas guardadas (005 P7) y cuántas van para el pediatra. */
  doubts: { total: number; ped: number }
}

/** Lo que pintan las filas de «Su salud». `null` mientras carga; `'error'` si no se ha podido leer. */
export function useHealthData(child: Entry<'child'>, day: IsoDate): HealthData | 'error' | null {
  const { data, error } = useLive(
    async ({ store }) => {
      const id = child.id
      const [vaccines, measures, visits, contacts, medications, questions] = await Promise.all([
        store.list<'vaccine'>({ types: ['vaccine'], childId: id }),
        store.list<'measurement'>({ types: ['measurement'], childId: id, to: day, order: 'asc' }),
        store.list<'health'>({ types: ['health'], childId: id, topLevel: true, to: day }),
        // De la casa (017): los contactos son de todos los hermanos.
        store.list<'contact'>({ types: ['contact'] }),
        store.count({ types: ['medication'], childId: id }),
        store.list<'question'>({ types: ['question'], childId: id }),
      ])
      const doubts = { total: questions.length, ped: questions.filter((q) => q.data.forPediatrician === true).length }
      return { vaccines, measures, lastVisit: visits.find((v) => v.date && !isAppointment(v.date, v.time)) ?? null, contacts, medications, doubts }
    },
    [child.id, day],
    ['vaccine', 'measurement', 'health', 'contact', 'medication', 'question'],
  )
  if (error && data === undefined) return 'error'
  return data ?? null
}

/**
 * «Su salud» (N1, D68): cada fila con su contenido y a un toque. Vacunas con la fecha de la siguiente;
 * Crecimiento con su última medida y la curva en miniatura; la última consulta; sus médicos; y Medicación,
 * solo si le habéis dado alguna. Lo que antes era la pantalla Salud. Y Dudas (005 P7), con el asistente activado en
 * este móvil o con alguna duda guardada (llegan por Drive desde el otro).
 */
export function HealthSection({ data, child, day }: { data: HealthData; child: Entry<'child'>; day: IsoDate }) {
  const nav = useNav()
  const assistantOn = !!useAssistant().settings?.enabled
  const birth = child.data.birthDate
  const now = parseDate(day)
  const measured = data.measures.filter((m) => measurementSummary(m.data))
  const last = measured.at(-1)
  const weights: GrowthPoint[] = data.measures.flatMap((m) => (m.data.weightKg != null && m.date && m.date >= birth ? [{ id: m.id, months: ageInMonthsExact(birth, m.date), value: m.data.weightKg, date: m.date, percentile: null }] : []))
  // La escuela infantil no es sanitaria: no cuenta aquí (tarea 12).
  const doctors = healthContacts(data.contacts)
  const firstContact = groupContacts(doctors)[0]?.items[0]
  const visit = data.lastVisit

  return (
    <Section kicker="Su salud">
      <ul className="list group hub">
        <HubRow icon={<Icon name="syringe" size="lg" />} cat="health" title="Vacunas" sub={keep(vaccineSummary(doseStates(planForChild(child), birth, day, data.vaccines), day, { born: child.data.born !== false }))} onClick={() => nav.push(to.vaccines)} />
        <HubRow
          icon={<Icon name="straighten" size="lg" />}
          cat="growth"
          title="Crecimiento"
          // Peso y longitud: con el perímetro, al lado de la curvita se partía en cuatro líneas a 375 px (015); está en la pantalla.
          sub={last ? keep(`${measurementSummary({ weightKg: last.data.weightKg, lengthCm: last.data.lengthCm }) || measurementSummary(last.data)} · ${formatCompactDate(last.date!, now)}`) : undefined}
          aside={weights.length > 0 && <GrowthSpark indicator="weight" sex={child.data.sex} points={weights} />}
          onClick={() => nav.push(to.growth)}
        />
        <HubRow
          icon={<Icon name="medical_services" size="lg" />}
          cat="health"
          title="Consultas"
          sub={visit ? keep(`La última, ${formatCompactDate(visit.date!, now)} · ${visit.data.title || visitKindLabel(visit)}`) : 'Ninguna todavía'}
          onClick={() => nav.push(to.consultations)}
        />
        <HubRow
          icon={<Icon name="person" size="lg" />}
          cat="papers"
          title="Médicos y centros"
          sub={firstContact ? `${firstContact.data.name}${doctors.length > 1 ? ` y ${doctors.length - 1} más` : ''}` : undefined}
          onClick={() => nav.push(to.contacts)}
        />
        {data.medications > 0 && (
          <HubRow icon={<Icon name="medication" size="lg" />} cat="health" title="Medicación" sub={`${data.medications} ${data.medications === 1 ? 'medicina apuntada' : 'medicinas apuntadas'}`} onClick={() => nav.push(to.medications)} />
        )}
        {(assistantOn || data.doubts.total > 0) && (
          <HubRow
            icon={<Icon name="help" size="lg" />}
            cat="health"
            title="Dudas"
            sub={data.doubts.total ? `${data.doubts.total} ${data.doubts.total === 1 ? 'guardada' : 'guardadas'}${data.doubts.ped ? ` · ${data.doubts.ped} para preguntar al pediatra` : ''}` : undefined}
            onClick={() => nav.push(to.doubts())}
          />
        )}
      </ul>
    </Section>
  )
}
