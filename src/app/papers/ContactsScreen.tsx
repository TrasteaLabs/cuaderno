import type { IconName } from '../../ui/icons/names'
import { Icon } from '../../ui/icons/Icon'
import { useLiveOrFail } from '../services'
import { useNav } from '../router'
import { Screen, EmptyState, PageHead, Section } from '../../ui/Screen'
import { contactKind, contactLabel, groupContacts } from '../../domain/contacts'
import type { Entry } from '../../domain/types'
import { to } from '../../domain/paths'

export function ContactsScreen() {
  const nav = useNav()
  // De la casa (017): los contactos son de todos los hermanos.
  const { data } = useLiveOrFail(({ store }) => store.list<'contact'>({ types: ['contact'], order: 'asc' }), [], ['contact'])
  return (
    <Screen
      title="Médicos y centros"
      actions={
        <button className="icon-btn" aria-label="Añadir médico o centro" onClick={() => nav.push(to.create('contact'))}>
          <Icon name="add" size="lg" />
        </button>
      }
    >
      <PageHead title="Médicos y centros" />
      {data && data.length === 0 ? (
        <EmptyState
          icon={<Icon name="person" size="xl" />}
          title="Sin médicos ni centros apuntados"
          text="Pediatra, matrona, centro de salud, escuela infantil…"
          action={
            <button className="btn btn--primary" onClick={() => nav.push(to.create('contact'))}>
              Añadir médico o centro
            </button>
          }
        />
      ) : (
        groupContacts(data ?? []).map((g) => (
          <Section key={g.title} kicker={g.title}>
            <ul className="list group">
              {g.items.map((c) => (
                <ContactRow key={c.id} c={c} onOpen={() => nav.push(to.entry(c.id))} />
              ))}
            </ul>
          </Section>
        ))
      )}
    </Screen>
  )
}

export function ContactRow({ c, onOpen }: { c: Entry<'contact'>; onOpen: () => void }) {
  const kind = contactKind(c.data)
  const icon: IconName = kind === 'escuela' ? 'backpack' : kind === 'centro' ? 'apartment' : 'person'
  const sub = kind === 'escuela' ? c.data.address : [contactLabel(c.data, { sector: false }), c.data.center].filter(Boolean).join(' · ')
  return (
    <li className="contact-row">
      <button className="row" onClick={onOpen}>
        <span className="row__icon">
          <Icon name={icon} size="md" />
        </span>
        <span className="row__main">
          <span className="row__title">{c.data.name}</span>
          {/* En la escuela, su grupo ya dice qué es: debajo, la dirección, si la hay. */}
          {sub && <span className="row__sub">{sub}</span>}
        </span>
        {!c.data.phone && <Icon name="chevron_right" size="md" className="faint" />}
      </button>
      {c.data.phone && (
        <a className="icon-btn contact-row__call" href={`tel:${c.data.phone.replace(/\s/g, '')}`} aria-label={`Llamar a ${c.data.name}`}>
          <Icon name="call" size="md" />
        </a>
      )}
    </li>
  )
}
