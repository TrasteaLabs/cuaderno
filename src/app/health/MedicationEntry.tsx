import { Icon } from '../../ui/icons/Icon'
import { useNav } from '../router'
import { useLive, useServices } from '../services'
import { useFeedback } from '../../ui/feedback'
import { givenDoses, isActive, lastDay, medEnd, scheduleText, withoutDose, type GivenDose } from '../../domain/medication'
import { formatCompactDate, formatLongDate, toIsoDate, toIsoTime, weekday } from '../../domain/dates'
import { visitKindLabel, visitKindNote } from '../../domain/kinds'
import { plural } from '../../domain/plural'
import type { AnyEntry, Entry } from '../../domain/types'
import { MedicationRows } from './MedicationNow'
import { to } from '../../domain/paths'

const MAX_SHOWN = 30

/**
 * Ficha de una medicina (D45): la pauta, la toma que toca, las tomas apuntadas (con quién las dio) y
 * «Dejar de darla». Si la mandaron en una visita, un enlace a ella.
 */
export function MedicationEntry({ e, children }: { e: Entry<'medication'>; children: AnyEntry[] }) {
  const nav = useNav()
  const { store } = useServices()
  const { confirm, toast } = useFeedback()
  const { data: visit } = useLive(({ store }) => (e.parentId ? store.get<'health'>(e.parentId) : Promise.resolve(null)), [e.parentId], ['health'])
  const doses = givenDoses(children.filter((c): c is Entry<'dose'> => c.type === 'dose'))
  const now = new Date()
  const active = isActive(e, now, doses)
  const d = e.data
  const end = lastDay(e)

  async function stop() {
    const ok = await confirm({ title: `¿Dejar de darle ${d.name}?`, text: 'No habrá más avisos. Las tomas apuntadas se quedan.', confirm: 'Dejar de darla', cancel: 'Seguir' })
    if (!ok) return
    await store.update(e.id, { data: { ...d, stoppedAt: new Date().toISOString() } })
    toast('Medicina terminada', { label: 'Deshacer', run: () => void store.update(e.id, { data: { ...d, stoppedAt: null } }) })
  }

  async function removeDose(dose: GivenDose) {
    const data = withoutDose(e, dose, doses.filter((x) => x.id !== dose.id))
    const moved = data !== e.data
    await store.remove(dose.id)
    if (moved) await store.update<'medication'>(e.id, { data })
    const undo = async () => {
      await store.restore(dose.id)
      if (moved) await store.update<'medication'>(e.id, { data: e.data })
    }
    toast('Toma quitada', { label: 'Deshacer', run: () => void undo() })
  }

  return (
    <>
      <dl className="facts">
        {[
          ['Cuánto', d.dose],
          ['Pauta', scheduleText({ data: { ...d, dose: undefined } })],
          [d.everyHours ? 'Primera toma' : 'Desde', `${formatLongDate(e.date!)}${e.time && d.everyHours ? ` · ${e.time}` : ''}`],
          ['Último día', end ? formatLongDate(end) : d.everyHours ? 'Sin fecha de fin' : null],
          ['Entre tomas', d.minHours ? `al menos ${d.minHours} h, según la pauta` : null],
          // Solo si se dejó antes de lo previsto (si no, manda el último día).
          ['Se dejó', d.stoppedAt && medEnd(e)?.getTime() === new Date(d.stoppedAt).getTime() ? `el ${formatCompactDate(toIsoDate(new Date(d.stoppedAt)))}` : null],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="facts__row">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {d.text && (
        <div className="entry__text">
          {d.text.split('\n').map((p, i) => (p.trim() ? <p key={i}>{p}</p> : null))}
        </div>
      )}

      {active && (
        <section className="entry__block">
          <h2 className="entry__label">Ahora</h2>
          <MedicationRows items={[{ med: e, doses }]} />
        </section>
      )}

      <section className="entry__block">
        <h2 className="entry__label">Tomas apuntadas{doses.length ? ` (${doses.length})` : ''}</h2>
        {doses.length === 0 ? (
          <p className="quiet-note">Ninguna toma todavía.</p>
        ) : (
          <ul className="list dose-list">
            {[...doses]
              .reverse()
              .slice(0, MAX_SHOWN)
              .map((x) => {
                const at = new Date(x.at)
                return (
                  <li key={x.id} className="row dose-list__row">
                    <span className="row__main">
                      <span className="row__title">
                        {weekday(toIsoDate(at))} {formatCompactDate(toIsoDate(at))} · {toIsoTime(at)}
                      </span>
                      <span className="row__sub">{[x.by, x.slot ? (toIsoTime(new Date(x.slot)) !== toIsoTime(at) ? `la de las ${toIsoTime(new Date(x.slot))}` : null) : d.everyHours ? 'fuera de pauta' : null].filter(Boolean).join(' · ')}</span>
                    </span>
                    <button className="icon-btn icon-btn--small" aria-label="Quitar esta toma" onClick={() => void removeDose(x)}>
                      <Icon name="close" size="md" />
                    </button>
                  </li>
                )
              })}
            {doses.length > MAX_SHOWN && <li className="row quiet-note">Y {plural(doses.length - MAX_SHOWN, 'anterior', 'anteriores')}.</li>}
          </ul>
        )}
      </section>

      {visit && !visit.deletedAt && (
        <section className="entry__block">
          <h2 className="entry__label">Recetada en</h2>
          <ul className="list">
            <li>
              <button className="row" onClick={() => nav.push(to.entry(visit.id))}>
                <span className="row__main">
                  <span className="row__title">{visit.data.title || visitKindLabel(visit)}</span>
                  <span className="row__sub">{[visitKindNote(visit), formatCompactDate(visit.date!), visit.data.diagnosis].filter(Boolean).join(' · ')}</span>
                </span>
                <Icon name="chevron_right" size="md" className="faint" />
              </button>
            </li>
          </ul>
        </section>
      )}

      {active && (
        <button className="btn btn--secondary btn--block med-stop" onClick={() => void stop()}>
          Dejar de darla
        </button>
      )}
    </>
  )
}

/** Las medicinas de una visita, en su ficha. */
export function VisitMedications({ meds }: { meds: Entry<'medication'>[] }) {
  const nav = useNav()
  if (!meds.length) return null
  return (
    <section className="entry__block">
      <h2 className="entry__label">Medicación</h2>
      <ul className="list">
        {[...meds]
          .sort((x, y) => x.createdAt.localeCompare(y.createdAt))
          .map((m) => (
            <li key={m.id}>
              <button className="row" onClick={() => nav.push(to.entry(m.id))}>
                <span className="row__main">
                  <span className="row__title">{m.data.name}</span>
                  <span className="row__sub">{scheduleText(m)}{isActive(m, new Date()) ? ' · en curso' : ''}</span>
                </span>
                <Icon name="chevron_right" size="md" className="faint" />
              </button>
            </li>
          ))}
      </ul>
    </section>
  )
}
