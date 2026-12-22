import type { FormProps } from '../../editor/forms'
import { fitToDoses } from '../../health/fitToDoses'
import { MedicationFields } from '../../health/MedicationFields'
import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { medicationView } from './view'
import { today, toIsoTime } from '../../../domain/dates'
import { draftBase, entryDraft } from '../../../domain/draft'
import { emptyMedication } from '../../../domain/medication'
import { to } from '../../../domain/paths'
import { medicationSpec } from '../../../domain/types/medication'
import { TextArea } from '../../../ui/fields'

/** Una medicina suelta (D45), o una de una visita al editarla desde su ficha. */
function MedicationForm({ draft, setData, setDraft }: FormProps<'medication'>) {
  return (
    <>
      <MedicationFields
        line={{ date: draft.date, time: draft.time, data: draft.data }}
        onChange={(p) => {
          if (p.data) setData(p.data)
          if (p.date != null) setDraft({ date: p.date })
          if (p.time != null) setDraft({ time: p.time, autoTime: false })
        }}
      />
      <TextArea label="Notas" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} rows={2} placeholder="Quién la mandó, con o sin comida, en la nevera…" />
    </>
  )
}

export const medicationModule: TypeModule<'medication'> = {
  spec: medicationSpec,
  icon,
  view: medicationView,
  timeline: { inParent: (list) => (list.length ? [list.map((m) => m.data.name).join(', ')] : []) },
  capture: {
    medication: { icon: 'medication', label: 'Medicación', sub: 'Medicina y pauta', cat: 'health', target: () => to.create('medication') },
  },
  editor: {
    Form: MedicationForm,
    title: () => 'Medicación',
    newDraft(params) {
      // La primera toma, a la siguiente hora en punto (si no se pide otro día).
      const now = new Date()
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1)
      return { ...draftBase('medication', params, now), date: params.date ?? today(next), time: params.date ? '' : toIsoTime(next), autoTime: false, data: { ...emptyMedication(), name: params.name ?? '' } }
    },
    draftFromEntry: entryDraft,
    async saveChildren({ store, tx, existing, saved }) {
      if (existing) await fitToDoses(store, tx, existing, saved)
    },
  },
}
