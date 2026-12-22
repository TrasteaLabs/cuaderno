import { type FormProps, WhenRow } from '../../editor/forms'
import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { healthFactView } from './view'
import { draftBase, entryDraft } from '../../../domain/draft'
import { to } from '../../../domain/paths'
import type { FactKind } from '../../../domain/types'
import { healthFactSpec } from '../../../domain/types/health_fact'
import { ChoiceChips, DateField, Fold, Folds, TextArea, TextField } from '../../../ui/fields'
import { AttachmentsEditor } from '../../../ui/photos'

const FACT_KINDS: { value: FactKind; label: string }[] = [
  { value: 'alergia', label: 'Alergia' },
  { value: 'intolerancia', label: 'Intolerancia' },
  { value: 'condicion', label: 'Condición' },
  { value: 'otro', label: 'Otro' },
]

function HealthFactForm({ draft, setData, setDraft }: FormProps<'health_fact'>) {
  return (
    <>
      <ChoiceChips label="Qué es" options={FACT_KINDS} value={draft.data.kind} onChange={(kind) => kind && setData({ kind })} />
      <TextField label={draft.data.kind === 'alergia' ? 'A qué' : 'Nombre'} className="input input--title" value={draft.data.title} onChange={(title) => setData({ title })} placeholder={draft.data.kind === 'alergia' ? 'Proteína de leche de vaca…' : undefined} />
      <WhenRow draft={draft} setDraft={setDraft as never} label="Desde cuándo" noTime />
      <ChoiceChips
        label="Estado"
        options={[
          { value: 'activa', label: 'Vigente' },
          { value: 'resuelta', label: 'Ya no la tiene' },
        ]}
        value={draft.data.status}
        onChange={(status) => status && setData({ status })}
      />
      {draft.data.status === 'resuelta' && <DateField label="Desde cuándo ya no" value={draft.data.resolvedOn ?? ''} onChange={(resolvedOn) => setData({ resolvedOn: resolvedOn || null })} />}
      <TextArea label="Notas" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} rows={3} placeholder="Quién lo diagnosticó, qué hacer…" />
      <Folds>
        <Fold title="Reacción e informes" summary={[draft.data.severity, draft.data.files.length ? `${draft.data.files.length} archivo${draft.data.files.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') || undefined} open={!!draft.data.severity}>
          <TextField label="Cómo reacciona" value={draft.data.severity ?? ''} onChange={(severity) => setData({ severity })} placeholder="Ronchas, vómitos…" />
          <AttachmentsEditor label="Informes" accept="image/*,application/pdf" value={draft.data.files} onChange={(files) => setData({ files })} />
        </Fold>
      </Folds>
    </>
  )
}

export const healthFactModule: TypeModule<'health_fact'> = {
  spec: healthFactSpec,
  icon,
  view: healthFactView,
  capture: {
    fact: { icon: 'warning', label: 'Alergia o condición', cat: 'health', target: () => to.create('health_fact') },
  },
  editor: {
    Form: HealthFactForm,
    title: () => 'Alergia o condición',
    newDraft: (params) => ({ ...draftBase('health_fact', params, new Date()), data: { kind: 'alergia', title: '', status: 'activa', text: '', files: [] } }),
    draftFromEntry: entryDraft,
  },
}
