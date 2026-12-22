import { Icon } from '../../ui/icons/Icon'
import { useChild } from '../child'
import { useLiveOrFail } from '../services'
import { useNav } from '../router'
import { Screen, Section, EmptyState } from '../../ui/Screen'
import { doseText, isActive, lastDay } from '../../domain/medication'
import { formatCompactDate } from '../../domain/dates'
import { MedicationRows, useActiveMeds } from './MedicationNow'
import { to } from '../../domain/paths'

/** Medicación (D45): lo que toma ahora y lo que tomó, para saber qué le dieron la otra vez. */
export function MedicationsScreen() {
  const child = useChild()
  const nav = useNav()
  const active = useActiveMeds(child.id)
  const { data: all } = useLiveOrFail(({ store }) => store.list<'medication'>({ types: ['medication'], childId: child.id }), [child.id], ['medication'])
  const now = new Date()
  const past = (all ?? []).filter((m) => !isActive(m, now))
  const add = () => nav.push(to.create('medication'))

  return (
    <Screen
      title="Medicación"
      actions={
        <button className="icon-btn" aria-label="Añadir una medicina" onClick={add}>
          <Icon name="add" size="lg" />
        </button>
      }
    >
      <h1 className="page-title">Medicación</h1>
      {active && active.length > 0 && (
        <Section kicker="Ahora">
          <MedicationRows items={active} />
        </Section>
      )}
      {all && all.length === 0 ? (
        <EmptyState
          icon={<Icon name="medication" size="xl" />}
          title="Sin medicinas apuntadas"
          text="También salen aquí las que apuntéis en una consulta."
          action={
            <button className="btn btn--primary" onClick={add}>
              Añadir una medicina
            </button>
          }
        />
      ) : (
        past.length > 0 && (
          <Section kicker="Anteriores">
            <ul className="list group">
              {past.map((m) => (
                <li key={m.id}>
                  <button className="row" onClick={() => nav.push(to.entry(m.id))}>
                    <span className="row__main">
                      <span className="row__title">{m.data.name}</span>
                      <span className="row__sub">{[doseText(m), `${formatCompactDate(m.date!)}${lastDay(m) && lastDay(m) !== m.date ? ` – ${formatCompactDate(lastDay(m)!)}` : ''}`].join(' · ')}</span>
                    </span>
                    <Icon name="chevron_right" size="md" className="faint" />
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )
      )}
    </Screen>
  )
}
