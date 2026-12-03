import { Icon } from '../../ui/icons/Icon'
import { ChoiceChips, DateField, TextField, TimeField } from '../../ui/fields'
import { addDays, toIsoTime, today } from '../../domain/dates'
import { DAYS_OPTIONS, EVERY_OPTIONS, emptyMedication, scheduleText } from '../../domain/medication'
import type { MedicationData } from '../../domain/types'
import type { MedLine } from '../../domain/draft'

export type { MedLine } from '../../domain/draft'

const EVERY_LABEL: Record<number, string> = { 24: 'Una vez al día', 12: 'Cada 12 h', 8: 'Cada 8 h', 6: 'Cada 6 h', 4: 'Cada 4 h' }

type Span = number | 'until' | 'none'
const spanOf = (d: MedicationData): Span => (d.days ? d.days : d.endDate ? 'until' : 'none')

/**
 * La pauta de una medicina (D45): qué, cuánto, cada cuánto, desde cuándo y hasta cuándo. Se apunta
 * lo que os mandaron, tal cual; la app no propone dosis.
 */
export function MedicationFields({ line, onChange }: { line: MedLine; onChange: (patch: Partial<MedLine>) => void }) {
  const d = line.data
  const set = (patch: Partial<MedicationData>) => onChange({ data: { ...d, ...patch } })
  const prn = d.everyHours == null
  const span = spanOf(d)
  return (
    <>
      <TextField label="Medicina" className="input input--title" value={d.name} onChange={(name) => set({ name })} placeholder="Apiretal, amoxicilina, vitamina D…" />
      <TextField label="Cuánto cada vez" value={d.dose ?? ''} onChange={(dose) => set({ dose })} placeholder="2,5 ml, 1 gota, medio sobre…" />
      <ChoiceChips
        label="Cada cuánto"
        options={[...EVERY_OPTIONS.map((h) => ({ value: h as number, label: EVERY_LABEL[h] })), { value: 0, label: 'Solo si hace falta' }]}
        value={d.everyHours ?? 0}
        onChange={(v) => v != null && set({ everyHours: v === 0 ? null : Number(v) })}
      />
      {prn ? (
        <>
          <ChoiceChips
            label="Entre tomas, al menos"
            options={[{ value: 4, label: '4 h' }, { value: 6, label: '6 h' }, { value: 8, label: '8 h' }, { value: 0, label: 'No lo dijeron' }]}
            value={d.minHours ?? 0}
            onChange={(v) => v != null && set({ minHours: v === 0 ? null : Number(v) })}
          />
          <DateField label="Desde" value={line.date} onChange={(date) => onChange({ date })} />
        </>
      ) : (
        <div className="field-row">
          <DateField label="Primera toma" value={line.date} onChange={(date) => onChange({ date })} />
          <TimeField label="A las" value={line.time} onChange={(time) => onChange({ time })} />
        </div>
      )}
      <ChoiceChips
        label="Durante"
        options={[...DAYS_OPTIONS.map((n) => ({ value: n as Span, label: `${n} días` })), { value: 'until' as Span, label: 'Hasta un día' }, { value: 'none' as Span, label: 'Sin fecha de fin' }]}
        value={DAYS_OPTIONS.includes(span as never) || typeof span !== 'number' ? span : 'until'}
        onChange={(v) => {
          if (v == null) return
          if (v === 'until') set({ days: null, endDate: d.endDate ?? addDays(line.date || today(), d.days ? d.days - 1 : 6) })
          else if (v === 'none') set({ days: null, endDate: null })
          else set({ days: Number(v), endDate: null })
        }}
      />
      {span === 'until' && <DateField label="Último día" value={d.endDate ?? ''} min={line.date} onChange={(endDate) => set({ endDate: endDate || null })} />}
      {typeof span === 'number' && !DAYS_OPTIONS.includes(span as never) && <p className="field__hint form-hint">Durante {span} días.</p>}
    </>
  )
}

/** Una medicina nueva para la visita del día `date`: si es hoy, la primera toma a la siguiente hora en punto. */
export function newMedLine(date: string): MedLine {
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1)
  const isToday = date === today(now)
  return { date: isToday ? today(next) : date, time: isToday ? toIsoTime(next) : '', data: emptyMedication() }
}

/** Las medicinas de una visita, cada una en su recuadro, y «Añadir una medicina». */
export function MedicationList({ value, onChange, date }: { value: MedLine[]; onChange: (v: MedLine[]) => void; date: string }) {
  return (
    <div className="med-list">
      {value.map((line, i) => (
        <div key={line.id ?? `new-${i}`} className="med-edit">
          <MedicationFields line={line} onChange={(patch) => onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)))} />
          <button type="button" className="link-btn link-btn--danger" onClick={() => onChange(value.filter((_, j) => j !== i))}>
            Quitar esta medicina
          </button>
        </div>
      ))}
      <button type="button" className="btn btn--secondary med-list__add" onClick={() => onChange([...value, newMedLine(date)])}>
        <Icon name="add" size="md" /> {value.length ? 'Otra medicina' : 'Añadir una medicina'}
      </button>
    </div>
  )
}

/** Resumen para el pliegue: «Apiretal, vitamina D». */
export function medsSummary(value: MedLine[]): string | undefined {
  const named = value.filter((l) => l.data.name.trim())
  if (!named.length) return undefined
  return named.length === 1 ? `${named[0].data.name} · ${scheduleText(named[0])}` : named.map((l) => l.data.name).join(', ')
}
