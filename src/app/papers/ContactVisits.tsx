import { Icon } from '../../ui/icons/Icon'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav } from '../router'
import { AgendaList } from '../agenda'
import { appointmentItems } from '../../domain/upcoming'
import { isComing } from '../../domain/calendar'
import { visitKindLabel, visitKindNote } from '../../domain/kinds'
import { centerOf, contactKind, contactLabel } from '../../domain/contacts'
import { addDays, formatCompactDate } from '../../domain/dates'
import { useToday } from '../../ui/clock'
import type { Entry } from '../../domain/types'
import { to } from '../../domain/paths'

/**
 * Las visitas con un médico o centro (D46): sus próximas citas, lo que pasó en cada consulta y
 * «Apuntar una cita» con él ya elegido.
 */
export function ContactVisits({ contact }: { contact: Entry<'contact'> }) {
  const child = useChild()
  const nav = useNav()
  const day = useToday()
  const { data } = useLive(
    async ({ store }) => (await store.list<'health'>({ types: ['health'], childId: child.id, topLevel: true })).filter((v) => v.data.contactId === contact.id && v.date),
    [child.id, contact.id],
    ['health'],
  )
  const visits = data ?? []
  const coming = visits.filter((v) => isComing(v))
  const past = visits.filter((v) => !coming.includes(v))
  const agenda = appointmentItems(coming, day, () => undefined, Infinity).sort((a, b) => a.date!.localeCompare(b.date!))

  return (
    <>
      <section className="entry__block">
        <div className="entry__block-head">
          <h2 className="entry__label">Citas</h2>
          <button className="link-btn" onClick={() => nav.push(to.create('health', { kind: 'revision', cita: true, date: addDays(day, 1), contact: contact.id }))}>
            Apuntar una cita
          </button>
        </div>
        {agenda.length > 0 ? <AgendaList items={agenda} day={day} /> : data && <p className="quiet-note">Ninguna cita apuntada con {contact.data.name}.</p>}
      </section>
      {past.length > 0 && (
        <section className="entry__block">
          <h2 className="entry__label">Consultas ({past.length})</h2>
          <ul className="list">
            {past.map((v) => (
              <li key={v.id}>
                <button className="row" onClick={() => nav.push(to.entry(v.id))}>
                  <span className="row__main">
                    <span className="row__title">{v.data.title || visitKindLabel(v)}</span>
                    <span className="row__sub">{[visitKindNote(v), formatCompactDate(v.date!), v.data.diagnosis].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Icon name="chevron_right" size="md" className="faint" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/**
 * Dónde atiende una persona (D58): si es un centro guardado, su nombre lleva a él; si se escribió a
 * mano, queda como texto.
 */
export function CenterLink({ contact }: { contact: Entry<'contact'> }) {
  const nav = useNav()
  // De la casa (017): los contactos son de todos los hermanos.
  const { data: center } = useLive(async ({ store }) => centerOf(contact.data, await store.list<'contact'>({ types: ['contact'], order: 'asc' })), [contact.data.centerId, contact.data.center], ['contact'])
  if (!center) return <>{contact.data.center}</>
  return (
    <button className="link-btn facts__link" onClick={() => nav.push(to.entry(center.id))}>
      {center.data.name}
    </button>
  )
}

/** En un centro: quién atiende en él (D58), las personas guardadas que lo tienen como su centro. */
export function CenterPeople({ center }: { center: Entry<'contact'> }) {
  const nav = useNav()
  const { data } = useLive(
    async ({ store }) => (await store.list<'contact'>({ types: ['contact'], order: 'asc' })).filter((c, _, all) => c.id !== center.id && contactKind(c.data) === 'persona' && centerOf(c.data, all)?.id === center.id),
    [center.id],
    ['contact'],
  )
  if (!data?.length) return null
  return (
    <section className="entry__block">
      <h2 className="entry__label">Quién atiende aquí</h2>
      <ul className="list">
        {data.map((p) => (
          <li key={p.id}>
            <button className="row" onClick={() => nav.push(to.entry(p.id))}>
              <span className="row__main">
                <span className="row__title">{p.data.name}</span>
                <span className="row__sub">{contactLabel(p.data, { sector: false })}</span>
              </span>
              <Icon name="chevron_right" size="md" className="faint" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
