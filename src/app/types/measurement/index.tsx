import { type FormProps, WhenRow } from '../../editor/forms'
import type { TypeModule } from '../registry'
import { emptyMeasure, icon } from '../shared'
import { measurementView } from './view'
import { decimalText, draftBase, entryDraft } from '../../../domain/draft'
import { measurementSummary } from '../../../domain/kinds'
import { to } from '../../../domain/paths'
import { measurementSpec } from '../../../domain/types/measurement'
import { NumberField, TextField } from '../../../ui/fields'

export function MeasurementForm({ draft, setDraft, setData }: FormProps<'measurement'>) {
  const m = draft.measurement!
  return (
    <>
      <div className="field-row field-row--3">
        <NumberField label="Peso" unit="kg" value={m.weight} onChange={(weight) => setDraft({ measurement: { ...m, weight } })} placeholder="5,2" />
        <NumberField label="Longitud" unit="cm" value={m.length} onChange={(length) => setDraft({ measurement: { ...m, length } })} placeholder="58" />
        <NumberField label="P. craneal" unit="cm" value={m.head} onChange={(head) => setDraft({ measurement: { ...m, head } })} placeholder="39" />
      </div>
      <p className="field__hint" style={{ marginTop: -8, marginBottom: 16 }}>
        Rellenad lo que tengáis.
      </p>
      <WhenRow draft={draft} setDraft={setDraft as never} />
      <TextField label="Nota (opcional)" value={draft.data.note ?? ''} onChange={(note) => setData({ note })} placeholder="En casa, en la farmacia…" />
    </>
  )
}

export const measurementModule: TypeModule<'measurement'> = {
  spec: measurementSpec,
  icon,
  view: measurementView,
  timeline: { inParent: (list) => list.map((m) => measurementSummary(m.data)).filter(Boolean) },
  capture: {
    measurement: {
      icon: 'straighten',
      label: 'Medida',
      tileLabel: 'Me­dida',
      sub: (c) => (c.born && c.ageMonths >= 24 ? 'Peso y talla' : 'Peso, longitud, perímetro craneal'),
      cat: 'growth',
      target: () => to.create('measurement'),
    },
  },
  editor: {
    Form: MeasurementForm,
    title: () => 'Nueva medida',
    newDraft: (params) => ({ ...draftBase('measurement', params, new Date()), data: { weightKg: null, lengthCm: null, headCm: null, note: '' }, measurement: emptyMeasure() }),
    draftFromEntry(e) {
      const draft = entryDraft(e)
      draft.measurement = { weight: decimalText(e.data.weightKg), length: decimalText(e.data.lengthCm), head: decimalText(e.data.headCm) }
      return draft
    },
  },
}
