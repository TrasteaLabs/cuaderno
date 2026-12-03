import { Icon } from '../../../ui/icons/Icon'
import { useState } from 'react'
import type { FormProps } from '../../editor/forms'
import { syncSleepReminders } from '../../sleep/reminders'
import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { sleepView } from './view'
import { addDays, combine, today, toIsoDate, toIsoTime } from '../../../domain/dates'
import { draftBase, entryDraft } from '../../../domain/draft'
import { classifySleep, sleepConflict, wakeCount } from '../../../domain/sleep'
import { FED, placeClock, wakesProblem, withFed } from '../../../domain/sleepEdit'
import type { SleepData, SleepWake } from '../../../domain/types'
import { sleepSpec } from '../../../domain/types/sleep'
import { ChoiceChips, DateField, NumberField, TextArea, TimeField } from '../../../ui/fields'

/** Cómo se durmió: opciones cortas y neutras (S3). */
export const FELL_ASLEEP = ['en su cuna', 'en brazos', 'tomando', 'en el carrito', 'en el coche']

export function SleepForm({ draft, setData }: FormProps<'sleep'>) {
  const s = draft.data
  const start = new Date(s.start)
  const end = s.end ? new Date(s.end) : null
  const setStart = (date: string, time: string) => setData({ start: combine(date, time).toISOString() })
  const setEnd = (date: string, time: string) => setData({ end: date && time ? combine(date, time).toISOString() : null })
  // Noche o siesta lo decide la app por las horas (D20): aquí solo se informa.
  const kind = classifySleep(start, end)
  return (
    <>
      <div className="field-row">
        <DateField label="Se durmió" value={toIsoDate(start)} onChange={(d) => setStart(d, toIsoTime(start))} />
        <TimeField label="a las" value={toIsoTime(start)} onChange={(t) => setStart(toIsoDate(start), t)} />
      </div>
      <label className="check-row">
        <input type="checkbox" checked={!end} onChange={(e) => setData({ end: e.target.checked ? null : new Date().toISOString(), ...(e.target.checked ? { wakings: null } : {}) })} />
        <span>Sigue durmiendo: el cronómetro cuenta desde esa hora</span>
      </label>
      {end && (
        <div className="field-row">
          <DateField label="Se despertó" value={toIsoDate(end)} onChange={(d) => setEnd(d, toIsoTime(end))} />
          <TimeField label="a las" value={toIsoTime(end)} onChange={(t) => setEnd(toIsoDate(end), t)} />
        </div>
      )}
      <p className="field__hint" style={{ marginTop: -4 }}>
        Se guardará como <strong>{kind === 'noche' ? 'sueño de noche' : 'siesta'}</strong>.
      </p>
      <NightWakes s={s} setData={setData} />
      <ChoiceChips
        label="Cómo se durmió (opcional)"
        options={FELL_ASLEEP.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))}
        value={s.fellAsleep ?? null}
        onChange={(v) => setData({ fellAsleep: (v as string | null) ?? null })}
        allowNone
      />
      <TextArea label="Notas" value={s.text ?? ''} onChange={(text) => setData({ text })} rows={2} placeholder="Lo que queráis recordar" />
    </>
  )
}

const hhmm = (iso: string) => new Date(iso).toTimeString().slice(0, 5)

/**
 * Despertares de un sueño (D22, D52). El número se puede escribir sin más; si se recuerda, se
 * añade la hora a la que se despertó y a la que se volvió a dormir, y si ha tomado. Vale también
 * para siestas y para un sueño que sigue en marcha. Lo de cada día se apunta en la hoja del sueño.
 */
function NightWakes({ s, setData }: { s: SleepData; setData: (patch: Partial<SleepData>) => void }) {
  const timed = s.wakes ?? []
  const count = wakeCount(s)
  const [adding, setAdding] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [fed, setFed] = useState(false)
  const start = new Date(s.start)
  const end = s.end ? new Date(s.end) : new Date()

  // Las horas se colocan dentro del sueño: la última vez que fue esa hora antes de que terminara.
  let candidate: SleepWake | null = null
  let problem: string | null = null
  if (from && to) {
    const a = placeClock(from, end)
    const b = placeClock(to, end)
    const wake = withFed({ start: a.toISOString(), end: b.toISOString() }, fed)
    problem = wakesProblem({ ...s, wakes: [...timed, wake] })
    if (!problem && a < start) problem = 'Ese despertar es de antes de dormirse: revisa la hora.'
    if (!problem) candidate = wake
  }

  const add = () => {
    if (!candidate) return
    const wakes = [...timed, candidate].sort((a, b) => a.start.localeCompare(b.start))
    setData({ wakes, ...(s.wakings != null && s.wakings < wakes.length ? { wakings: wakes.length } : {}) })
    setFrom('')
    setTo('')
    setFed(false)
    setAdding(false)
  }

  return (
    <>
      <div className="field-row">
        <NumberField
          label="Despertares"
          unit=""
          value={count == null ? '' : String(count)}
          hint={timed.length ? `${timed.length} con hora` : undefined}
          onChange={(v) => setData({ wakings: v === '' ? null : Math.max(timed.length, Math.round(Number(v.replace(',', '.')))) })}
        />
        <div />
      </div>
      {timed.length > 0 && (
        <ul className="wake-list wake-list--edit">
          {timed.map((w) => (
            <li key={w.start}>
              <span>
                {hhmm(w.start)}–{w.end ? hhmm(w.end) : 'sin terminar'}
                {w.what?.length ? <span className="muted"> · {w.what.map((x) => (x === FED ? 'ha tomado' : x)).join(' · ')}</span> : null}
              </span>
              <button type="button" className="icon-btn" aria-label={`Quitar el despertar de las ${hhmm(w.start)}`} onClick={() => setData({ wakes: timed.filter((x) => x !== w) })}>
                <Icon name="close" size="md" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <div className="wake-add">
          <div className="field-row">
            <TimeField label="Se despertó a las" value={from} onChange={setFrom} />
            <TimeField label="Se volvió a dormir" value={to} onChange={setTo} />
          </div>
          <label className="check-row">
            <input type="checkbox" checked={fed} onChange={(e) => setFed(e.target.checked)} />
            <span>Ha tomado</span>
          </label>
          {problem && <p className="field__error">{problem}</p>}
          <div className="field-row">
            <button type="button" className="btn btn--secondary" onClick={() => setAdding(false)}>
              Cancelar
            </button>
            <button type="button" className="btn btn--primary" disabled={!candidate} onClick={add}>
              Añadir
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="link-btn" onClick={() => setAdding(true)}>
          + Añadir un despertar (opcional)
        </button>
      )}
    </>
  )
}

export const sleepModule: TypeModule<'sleep'> = {
  spec: sleepSpec,
  icon,
  view: sleepView,
  capture: {
    // El nombre, el icono y adónde lleva salen de `sleepActions`, como en Hoy (cambian de noche).
    sleep: { icon: 'bed', label: 'Se ha dormido', sub: 'Ahora o antes', cat: 'sleep', target: () => ({ sleep: 'toggle' }) },
    // Un reloj quieto: ni la cama del interruptor ni el reloj hacia atrás, que es «Ir a un mes» en el Diario.
    'past-sleep': { icon: 'schedule', label: 'Sueño pasado', sub: 'Siesta o noche pasadas', cat: 'sleep', target: () => ({ sleep: 'past' }) },
  },
  editor: {
    Form: SleepForm,
    title: () => 'Sueño',
    newDraft(params) {
      // «?sigue=1»: se durmió hace un rato y sigue dormida (el cronómetro arranca en esa hora).
      const now = new Date()
      const sigue = params.sigue === '1'
      const start = new Date(now.getTime() - (sigue ? 30 : 60) * 60000)
      return { ...draftBase('sleep', params, now), date: today(start), time: toIsoTime(start), data: { start: start.toISOString(), end: sigue ? null : now.toISOString(), kind: 'siesta', wakings: null, text: '' } }
    },
    draftFromEntry: entryDraft,
    // Que no choque con lo que ya hay: horas futuras, dos cronómetros, dos sueños a la vez (S9).
    async check(d, { store, child, existing }) {
      const others = await store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: addDays(toIsoDate(new Date(d.data.start)), -3) })
      return sleepConflict(d.data, others, existing?.id ?? null)
    },
    afterSave: ({ store, child }) => void syncSleepReminders(store, child),
  },
}
