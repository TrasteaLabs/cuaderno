import type { FormProps } from '../../editor/forms'
import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { procedureView } from './view'
import { draftBase, entryDraft } from '../../../domain/draft'
import { PROCEDURE_STATUS_LABEL } from '../../../domain/kinds'
import { to } from '../../../domain/paths'
import type { ProcedureStatus } from '../../../domain/types'
import { procedureSpec } from '../../../domain/types/procedure'
import { ChoiceChips, DateField, TextArea, TextField } from '../../../ui/fields'
import { AttachmentsEditor } from '../../../ui/photos'

const STATUSES: ProcedureStatus[] = ['pendiente', 'en_curso', 'hecho', 'no_aplica']

export function ProcedureForm({ draft, setData }: FormProps<'procedure'>) {
  return (
    <>
      {/* Con su etiqueta, como los demás títulos de formulario (014: antes, solo el ejemplo, sin nombre para el lector). */}
      <TextField label="Nombre" className="input input--title" value={draft.data.title} onChange={(title) => setData({ title })} placeholder="Empadronamiento, DNI…" />
      <ChoiceChips label="Estado" options={STATUSES.map((s) => ({ value: s, label: PROCEDURE_STATUS_LABEL[s] }))} value={draft.data.status} onChange={(status) => status && setData({ status })} />
      <DateField label="Plazo (opcional)" value={draft.data.dueDate ?? ''} onChange={(dueDate) => setData({ dueDate: dueDate || null })} />
      <TextField label="Próximo paso" value={draft.data.nextStep ?? ''} onChange={(nextStep) => setData({ nextStep })} placeholder="Pedir cita, llevar el libro de familia…" />
      <TextField label="Resultado (opcional)" value={draft.data.result ?? ''} onChange={(result) => setData({ result })} placeholder="Nº de expediente, de DNI, de afiliación…" />
      <TextArea label="Notas" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} rows={3} />
      <AttachmentsEditor label="Documentos" accept="image/*,application/pdf" value={draft.data.files} onChange={(files) => setData({ files })} />
    </>
  )
}

export const procedureModule: TypeModule<'procedure'> = {
  spec: procedureSpec,
  icon,
  view: procedureView,
  capture: {
    procedure: { icon: 'folder', label: 'Trámite', cat: 'papers', target: () => to.create('procedure') },
  },
  editor: {
    Form: ProcedureForm,
    title: () => 'Trámite',
    newDraft: (params) => ({
      ...draftBase('procedure', params, new Date()),
      data: { title: params.title ?? '', category: params.category ?? 'otros', status: 'pendiente', dueDate: null, nextStep: '', text: '', templateId: params.template ?? null, documentIds: [], files: [], result: '', history: [] },
    }),
    draftFromEntry: entryDraft,
  },
}
