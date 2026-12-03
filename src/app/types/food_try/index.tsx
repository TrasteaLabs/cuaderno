import { Icon } from '../../../ui/icons/Icon'
import { type FormProps, WhenRow } from '../../editor/forms'
import { FoodPicker } from '../../food/FoodPicker'
import { syncFoodReminders } from '../../food/foodReminders'
import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { foodTryView } from './view'
import { ageAt } from '../../../domain/age'
import { type Draft, draftBase, entryDraft } from '../../../domain/draft'
import { earlyOffer, FORMS } from '../../../domain/foodPrep'
import { REACTION_LABEL } from '../../../domain/kinds'
import { to } from '../../../domain/paths'
import type { Entry } from '../../../domain/types'
import { foodTrySpec, REACTIONS } from '../../../domain/types/food_try'
import { ChoiceChips, TextArea, TextField } from '../../../ui/fields'
import { AttachmentsEditor } from '../../../ui/photos'

/**
 * Si se apunta antes de la edad que indica la información verificada (D26): se avisa, con el motivo,
 * pero se puede guardar igual. Se calcula con su edad el día del registro.
 */
function EarlyNotice({ draft, child }: { draft: Draft<'food_try'>; child: Entry<'child'> }) {
  if (child.data.born === false || !draft.date || !draft.data.foodId) return null
  const w = earlyOffer(draft.data.foodId, ageAt(child.data.birthDate, draft.date).months)
  if (!w) return null
  return (
    <p className="form-notice" role="note">
      <Icon name="warning" size="md" />
      <span>
        <strong>
          Según la app, «{draft.data.foodName}» es a partir de los {w.from}.
        </strong>{' '}
        {w.reason} Podéis guardarlo igualmente.
      </span>
    </p>
  )
}

export function FoodTryForm({ draft, setData, setDraft, child }: FormProps<'food_try'>) {
  return (
    <>
      <FoodPicker childId={child.id} value={{ foodId: draft.data.foodId, foodName: draft.data.foodName }} onChange={(v) => setData(v)} />
      <WhenRow draft={draft} setDraft={setDraft as never} />
      <EarlyNotice draft={draft} child={child} />
      <ChoiceChips
        label="¿Cómo le sentó?"
        options={[...(draft.data.reaction && !REACTIONS.includes(draft.data.reaction) ? [draft.data.reaction] : []), ...REACTIONS].map((r) => ({ value: r, label: REACTION_LABEL[r] }))}
        value={draft.data.reaction}
        onChange={(reaction) => setData({ reaction })}
        allowNone
      />
      {(draft.data.reaction === 'algo' || draft.data.reaction === 'diagnosticada') && (
        <p className="field__hint" style={{ marginTop: -8, marginBottom: 16 }}>
          {draft.data.reaction === 'algo' ? 'Si os preocupa, consultad con su pediatra.' : 'Solo si lo confirmó su pediatra.'}
        </p>
      )}
      <ChoiceChips
        label="¿Le gustó?"
        options={[
          { value: 1, label: 'Le gustó' },
          { value: 0, label: 'Indiferente' },
          { value: -1, label: 'No le gustó' },
        ]}
        value={draft.data.liked ?? null}
        onChange={(liked) => setData({ liked: liked as -1 | 0 | 1 | null })}
        allowNone
      />
      <ChoiceChips label="Cómo lo tomó" options={FORMS.map((f) => ({ value: f.label, label: f.label }))} value={FORMS.some((f) => f.label === draft.data.form) ? draft.data.form! : null} onChange={(form) => setData({ form: form ?? '' })} allowNone />
      {!FORMS.some((f) => f.label === draft.data.form) && draft.data.form ? <TextField label="Cómo lo tomó (texto)" value={draft.data.form} onChange={(form) => setData({ form })} /> : null}
      <TextArea label="Notas" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} rows={2} placeholder="Cantidad, síntomas, lo que observasteis…" />
      <AttachmentsEditor value={draft.data.files} onChange={(files) => setData({ files })} />
    </>
  )
}

export const foodTryModule: TypeModule<'food_try'> = {
  spec: foodTrySpec,
  icon,
  view: foodTryView,
  capture: {
    food: { icon: 'restaurant', label: 'Alimento', tileLabel: 'Ali­mento', sub: 'Uno nuevo o repetir uno', cat: 'food', target: () => to.create('food_try') },
  },
  editor: {
    Form: FoodTryForm,
    title: () => 'Alimento',
    newDraft: (params) => ({ ...draftBase('food_try', params, new Date()), data: { foodId: params.food ?? '', foodName: params.foodName ?? '', reaction: null, liked: null, form: '', text: '', files: [] } }),
    draftFromEntry: entryDraft,
    afterSave: ({ store, child }) => void syncFoodReminders(store, child),
  },
}
