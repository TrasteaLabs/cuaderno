import { Icon } from '../../ui/icons/Icon'
import { useChild } from '../child'
import { useLive } from '../services'
import { candidateDoses, doseCovers, doseOrdinal, doseStates, planForChild, type DoseState } from '../../domain/vaccines'
import { today } from '../../domain/dates'
import { TextField } from '../../ui/fields'
import type { VaccinePlan } from '../../content/vaccines'

/** A día de hoy, aunque se apunte una de otro día: las puestas después de esa fecha también lo están. */
function useDoseStates() {
  const child = useChild()
  const { data } = useLive(({ store }) => store.list<'vaccine'>({ types: ['vaccine'], childId: child.id }), [child.id], ['vaccine'])
  const plan = planForChild(child)
  return { plan, states: doseStates(plan, child.data.birthDate, today(), data ?? []) }
}

/** Una vacuna: se elige la dosis del calendario (sugerida por la edad) o se escribe el nombre. */
export function VaccineDosePicker({ at, value, onChange }: { birth: string; at: string; value: { name: string; doseIds: string[] }; onChange: (v: { name: string; doseIds: string[] }) => void }) {
  const { plan, states } = useDoseStates()
  const candidates = candidateDoses(states, at)
  const selected = states.filter((s) => value.doseIds.includes(s.dose.id))
  const options = [...selected, ...candidates.filter((c) => !value.doseIds.includes(c.dose.id))]
  return (
    <div className="field">
      {options.length > 0 && (
        <>
          <span className="field__label">Del calendario</span>
          <div className="chips" style={{ marginBottom: 10 }}>
            {options.map((s) => {
              const on = value.doseIds.includes(s.dose.id)
              return (
                <button
                  key={s.dose.id}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  onClick={() => (on ? onChange({ name: '', doseIds: [] }) : onChange({ name: s.dose.name, doseIds: [s.dose.id] }))}
                >
                  {on && <Icon name="check" size="sm" />} {doseLabel(plan, s)}
                </button>
              )
            })}
          </div>
        </>
      )}
      <TextField label="Vacuna" value={value.name} onChange={(name) => onChange({ name, doseIds: value.doseIds })} placeholder="Nombre de la vacuna" />
    </div>
  )
}

function doseLabel(plan: VaccinePlan, s: DoseState) {
  const ordinal = doseOrdinal(plan, s.dose)
  return ordinal ? `${s.dose.name} · ${ordinal}` : s.dose.name
}

type VaccineLine = { id?: string; name: string; doseIds: string[]; lot: string }

/** Revisión: lista para marcar las vacunas que tocan por edad, y añadir otras. */
export function VaccineChecklist({ at, value, onChange }: { at: string; value: VaccineLine[]; onChange: (v: VaccineLine[]) => void }) {
  const { plan, states } = useDoseStates()
  const inValue = new Set(value.flatMap((v) => v.doseIds))
  // Orden estable (el del calendario): marcar una vacuna no debe mover la lista.
  const near = new Set(candidateDoses(states, at).map((c) => c.dose.id))
  const candidates = states.filter((s) => inValue.has(s.dose.id) || near.has(s.dose.id))
  const free = value.filter((v) => v.doseIds.length === 0)

  const toggle = (s: DoseState) => {
    if (inValue.has(s.dose.id)) onChange(value.filter((v) => !v.doseIds.includes(s.dose.id)))
    else onChange([...value, { name: s.dose.name, doseIds: [s.dose.id], lot: '' }])
  }

  return (
    <div>
      {candidates.length > 0 && (
        <ul className="list check-list">
          {candidates.map((s) => (
            <li key={s.dose.id}>
              <label className="check-row check-row--boxed">
                <input type="checkbox" checked={inValue.has(s.dose.id)} onChange={() => toggle(s)} />
                <span>
                  <span className="row__title">{doseLabel(plan, s)}</span>
                  {doseCovers(s.dose) && <span className="row__sub">{s.dose.covers}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {free.map((v) => {
        const i = value.indexOf(v)
        return (
          <TextField
            key={i}
            label="Otra vacuna"
            value={v.name}
            onChange={(name) => onChange(value.map((x, j) => (j === i ? { ...x, name } : x)))}
            placeholder="Nombre"
          />
        )
      })}
      <button type="button" className="link-btn" onClick={() => onChange([...value, { name: '', doseIds: [], lot: '' }])}>
        + Otra vacuna
      </button>
    </div>
  )
}
