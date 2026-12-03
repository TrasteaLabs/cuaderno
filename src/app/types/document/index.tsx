import type { FormProps } from '../../editor/forms'
import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { documentView } from './view'
import { formatShortDate } from '../../../domain/dates'
import { draftBase, entryDraft } from '../../../domain/draft'
import { to } from '../../../domain/paths'
import type { DocumentCategory } from '../../../domain/types'
import { documentSpec } from '../../../domain/types/document'
import { ChoiceChips, DateField, Fold, Folds, TextArea, TextField } from '../../../ui/fields'
import { AttachmentsEditor } from '../../../ui/photos'

const DOC_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: 'identidad', label: 'Identidad' },
  { value: 'salud', label: 'Salud' },
  { value: 'familia', label: 'Familia' },
  { value: 'prestaciones', label: 'Ayudas' },
  { value: 'otros', label: 'Otros' },
]

export function DocumentForm({ draft, setData, setDraft }: FormProps<'document'>) {
  return (
    <>
      {/* Con su etiqueta, como los demás títulos de formulario (014: antes, solo el ejemplo, sin nombre para el lector). */}
      <TextField label="Nombre" className="input input--title" value={draft.data.title} onChange={(title) => setData({ title })} placeholder="DNI, tarjeta sanitaria, libro de familia…" />
      <AttachmentsEditor label="Archivo o fotos" accept="image/*,application/pdf" value={draft.data.files} onChange={(files) => setData({ files })} />
      <ChoiceChips label="Tipo" options={DOC_CATEGORIES} value={draft.data.category} onChange={(category) => category && setData({ category })} />
      <TextField label="Número (opcional)" value={draft.data.number ?? ''} onChange={(number) => setData({ number })} inputMode="text" autoCapitalize="characters" />
      <TextArea label="Notas" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} rows={2} />
      <Folds>
        <Fold title="Fechas" summary={draft.data.expiresOn ? `Caduca el ${formatShortDate(draft.data.expiresOn)}` : undefined} open={!!(draft.data.issuedOn || draft.data.expiresOn)}>
          <div className="field-row">
            <DateField label="Expedido" value={draft.data.issuedOn ?? ''} onChange={(issuedOn) => setData({ issuedOn: issuedOn || null })} />
            <DateField label="Caduca" value={draft.data.expiresOn ?? ''} onChange={(expiresOn) => setData({ expiresOn: expiresOn || null })} />
          </div>
          <DateField label="Añadido al cuaderno" value={draft.date} onChange={(date) => setDraft({ date })} />
        </Fold>
      </Folds>
    </>
  )
}

export const documentModule: TypeModule<'document'> = {
  spec: documentSpec,
  icon,
  view: documentView,
  capture: {
    document: { icon: 'badge', label: 'Documento', cat: 'papers', target: () => to.create('document') },
  },
  editor: {
    Form: DocumentForm,
    title: () => 'Documento',
    newDraft: (params) => ({
      ...draftBase('document', params, new Date()),
      data: { title: params.title ?? '', category: (params.category as DocumentCategory) ?? 'identidad', number: '', issuedOn: null, expiresOn: null, text: '', files: [] },
    }),
    draftFromEntry: entryDraft,
  },
}
