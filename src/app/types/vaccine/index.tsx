import { type FormProps, WhenRow } from '../../editor/forms'
import { VaccineDosePicker } from '../../health/VaccineDosePicker'
import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { vaccineView } from './view'
import { draftBase, entryDraft } from '../../../domain/draft'
import { to } from '../../../domain/paths'
import { vaccineSpec } from '../../../domain/types/vaccine'
import { Fold, Folds, TextArea, TextField } from '../../../ui/fields'
import { AttachmentsEditor } from '../../../ui/photos'

export function VaccineForm({ draft, setData, setDraft, child }: FormProps<'vaccine'>) {
  return (
    <>
      <VaccineDosePicker birth={child.data.birthDate} at={draft.date} value={{ name: draft.data.name, doseIds: draft.data.doseIds }} onChange={(v) => setData(v)} />
      <WhenRow draft={draft} setDraft={setDraft as never} />
      <TextField label="Dónde (opcional)" value={draft.data.place ?? ''} onChange={(place) => setData({ place })} placeholder="Centro de salud…" />
      <TextArea label="Notas" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} rows={2} placeholder="Cómo lo llevó, fiebre después…" />
      <Folds>
        <Fold title="Lote y cartilla" summary={[draft.data.lot && `Lote ${draft.data.lot}`, draft.data.files.length ? 'con foto' : ''].filter(Boolean).join(' · ') || undefined} open={!!draft.data.lot || draft.data.files.length > 0}>
          <TextField label="Lote" value={draft.data.lot ?? ''} onChange={(lot) => setData({ lot })} />
          <AttachmentsEditor label="Foto de la cartilla" accept="image/*,application/pdf" value={draft.data.files} onChange={(files) => setData({ files })} />
        </Fold>
      </Folds>
    </>
  )
}

export const vaccineModule: TypeModule<'vaccine'> = {
  spec: vaccineSpec,
  icon,
  view: vaccineView,
  timeline: { inParent: (list) => (list.length ? [list.length === 1 ? '1 vacuna' : `${list.length} vacunas`] : []) },
  capture: {
    vaccine: { icon: 'syringe', label: 'Vacuna', cat: 'health', target: () => to.create('vaccine') },
  },
  editor: {
    Form: VaccineForm,
    title: () => 'Vacuna',
    newDraft: (params) => ({ ...draftBase('vaccine', params, new Date()), data: { name: params.name ?? '', doseIds: params.dose ? [params.dose] : [], lot: '', place: '', text: '', files: [] } }),
    draftFromEntry: entryDraft,
  },
}
