import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { useFeedback } from '../../ui/feedback'
import { useNow } from '../../ui/clock'
import { haptic } from '../../native/haptics'
import { alreadyGivenText, atText, doseTarget, givenDoses, graceMs, isActive, LATE_MS, medStatus, pickSlot, shiftFrom, slotsBetween, statusText, type GivenDose } from '../../domain/medication'
import { combine, toIsoDate, toIsoTime, theHour } from '../../domain/dates'
import { Sheet } from '../../ui/Sheet'
import { TimeField } from '../../ui/fields'
import type { Entry } from '../../domain/types'
import { giveDose } from '../reminders/sync'
import { to } from '../../domain/paths'

export interface MedNow {
  med: Entry<'medication'>
  doses: GivenDose[]
}

/** Las medicinas en curso (o por empezar) con sus tomas dadas. */
export function useActiveMeds(childId: string) {
  return useActiveMedsLive(childId).data
}

/** Lo mismo, con el estado entero de la consulta: quien lo pinta dice si no se ha podido leer (su expediente). */
export function useActiveMedsLive(childId: string) {
  // Una puede acabar con la pantalla abierta, sin que cambie nada en el almacén: se mira con la hora de ahora.
  const now = useNow()
  const live = useLive(
    async ({ store }) => {
      const meds = await store.list<'medication'>({ types: ['medication'], childId, order: 'asc' })
      const doses = meds.length ? await store.list<'dose'>({ types: ['dose'], parentIn: meds.map((m) => m.id) }) : []
      return meds.map((med) => ({ med, doses: givenDoses(doses.filter((d) => d.parentId === med.id)) }))
    },
    [childId],
    ['medication', 'dose'],
  )
  return { ...live, data: live.data?.filter((x) => isActive(x.med, now, x.doses)) }
}

/**
 * Una fila por medicina en curso (D45): qué toca o qué se dio, y «Dada». Si la toma no encaja con la
 * pauta (otra ya apuntada hace poco, o antes de lo que dice la pauta), pregunta antes de apuntarla.
 */
export function MedicationRows({ items }: { items: MedNow[] }) {
  // «Toca ahora» cambia con la hora (y se pone al día al volver a la pestaña).
  const now = useNow()
  const nav = useNav()
  const { store } = useServices()
  const { toast, confirm } = useFeedback()

  const [ask, setAsk] = useState<{ med: Entry<'medication'>; slot: Date; at: Date } | null>(null)

  async function give({ med, doses }: MedNow) {
    const at = new Date()
    // Lejos de su hora (más de 15 min), se pregunta si se acaba de dar o se dio a su hora (D55).
    const target = doseTarget(med, doses, at)
    if (target && Math.abs(at.getTime() - target.getTime()) > LATE_MS) {
      setAsk({ med, slot: target, at })
      return
    }
    const s = medStatus(med, doses, at)
    const last = s.last
    const every = med.data.everyHours
    const tooSoon = every ? !pickSlot(med, doses, at) && !!last && at.getTime() - new Date(last.at).getTime() < graceMs(every) : !!s.notBefore
    if (tooSoon && last) {
      const ok = await confirm({
        title: '¿Apuntar otra toma?',
        text: `Ya hay una a ${theHour(toIsoTime(new Date(last.at)))}${last.by ? ` (${last.by})` : ''}.${s.notBefore ? ` Según vuestra pauta, no antes de ${theHour(toIsoTime(s.notBefore))}.` : ''}`,
        confirm: 'Apuntarla',
        cancel: 'No',
      })
      if (!ok) return
    }
    const { dose } = await giveDose(store, med, { at })
    haptic()
    toast(`Toma de ${med.data.name} apuntada`, { label: 'Deshacer', run: () => void (dose && store.remove(dose.id)) })
  }

  /** Apunta la toma de `slot` dada a las `at`; si no fue a su hora, esa y las siguientes se mueven. */
  async function record(med: Entry<'medication'>, slot: Date, at: Date) {
    setAsk(null)
    const moved = Math.abs(at.getTime() - slot.getTime()) > LATE_MS
    const s = moved ? shiftFrom(med, slot, at) : null
    if (s) await store.update<'medication'>(med.id, { data: s.data })
    const { dose, already } = await giveDose(store, s ? { ...med, data: s.data } : med, { at, slot: (s?.slot ?? slot).toISOString() })
    if (!dose) {
      // La apuntó la otra persona con la hoja abierta.
      if (moved) await store.update<'medication'>(med.id, { data: med.data })
      if (already) toast(alreadyGivenText(already, new Date()))
      return
    }
    haptic()
    const undo = async () => {
      await store.remove(dose.id)
      if (moved) await store.update<'medication'>(med.id, { data: med.data })
    }
    toast(moved ? `Apuntada a ${theHour(toIsoTime(at))}: las siguientes tomas cambian de hora` : `Toma de ${med.data.name} apuntada`, { label: 'Deshacer', run: () => void undo() })
  }

  return (
    <>
      {ask && <DoseTimeSheet {...ask} onClose={() => setAsk(null)} onPick={(at) => void record(ask.med, ask.slot, at)} />}
      <ul className="list med-now">
        {items.map((it) => {
          const s = medStatus(it.med, it.doses, now)
          const due = !!s.due && s.due.getTime() <= now.getTime() + 30 * 60_000
          return (
            <li key={it.med.id} className="med-now__item">
              <button className="row cat-health med-now__open" onClick={() => nav.push(to.entry(it.med.id))}>
                <span className="cat-icon">
                  <Icon name="medication" size="lg" />
                </span>
                <span className="row__main">
                  <span className="row__title">{[it.med.data.name, it.med.data.dose].filter(Boolean).join(' · ')}</span>
                  <span className={`row__sub ${due ? 'med-now__due' : ''}`}>{statusText(it.med, s, now)}</span>
                </span>
              </button>
              {!s.startsAt && (
                <button className={`btn ${due ? 'btn--primary' : 'btn--secondary'} med-now__give`} onClick={() => void give(it)} aria-label={`Apuntar una toma de ${it.med.data.name}`}>
                  Dada
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** La siguiente toma después de `slot`. */
function nextAfter(med: Entry<'medication'>, slot: Date): Date | null {
  const every = med.data.everyHours ?? 24
  return slotsBetween(med, new Date(slot.getTime() + 1), new Date(slot.getTime() + 3 * every * 3600_000))[0] ?? null
}

/** «la próxima, a las 14:40» o «era la última», según cómo quede el horario si se da a las `at`. */
function nextLine(med: Entry<'medication'>, slot: Date, at: Date, now: Date): string {
  const s = Math.abs(at.getTime() - slot.getTime()) > LATE_MS ? shiftFrom(med, slot, at) : null
  const next = s ? nextAfter({ ...med, data: s.data }, s.slot) : nextAfter(med, slot)
  return next ? `la próxima, ${atText(next, now)}` : 'era la última'
}

/**
 * «Dada» lejos de su hora (D55): si se acaba de dar, el horario se mueve desde esa toma; si se dio a su
 * hora y se olvidó apuntarla, se queda como estaba. O a otra hora, que también lo mueve si está lejos.
 */
function DoseTimeSheet({ med, slot, at, onClose, onPick }: { med: Entry<'medication'>; slot: Date; at: Date; onClose: () => void; onPick: (at: Date) => void }) {
  const [other, setOther] = useState<string | null>(null)
  const late = at.getTime() > slot.getTime()
  // La hora elegida a mano: hoy, o ayer si aún no ha llegado.
  let otherAt: Date | null = null
  if (other) {
    otherAt = combine(toIsoDate(at), other)
    if (otherAt.getTime() > at.getTime()) otherAt.setDate(otherAt.getDate() - 1)
  }
  return (
    <Sheet open onClose={onClose} title={`${med.data.name}: la de ${theHour(toIsoTime(slot))}`}>
      <ul className="list">
        <li>
          <button className="row" onClick={() => onPick(at)}>
            <span className="row__main">
              <span className="row__title">Se la acabo de dar · {toIsoTime(at)}</span>
              <span className="row__sub">El horario se mueve: {nextLine(med, slot, at, at)}</span>
            </span>
          </button>
        </li>
        {late && (
          <li>
            <button className="row" onClick={() => onPick(slot)}>
              <span className="row__main">
                <span className="row__title">Se la di a su hora · {toIsoTime(slot)}</span>
                <span className="row__sub">Se olvidó apuntarla: {nextLine(med, slot, slot, at)}</span>
              </span>
            </button>
          </li>
        )}
        <li>
          {other === null ? (
            <button className="row" onClick={() => setOther(toIsoTime(late ? slot : at))}>
              <span className="row__main">
                <span className="row__title">A otra hora…</span>
              </span>
            </button>
          ) : (
            <div className="dose-other">
              <TimeField label="Se la di a las" value={other} onChange={setOther} />
              {otherAt && (
                <>
                  <p className="quiet-note">
                    {Math.abs(otherAt.getTime() - slot.getTime()) > LATE_MS ? 'El horario se mueve' : 'A su hora'}: {nextLine(med, slot, otherAt, at)}
                  </p>
                  <button className="btn btn--primary btn--block" onClick={() => onPick(otherAt)}>
                    Apuntarla a las {toIsoTime(otherAt)}
                  </button>
                </>
              )}
            </div>
          )}
        </li>
      </ul>
    </Sheet>
  )
}
