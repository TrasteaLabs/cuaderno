import { Icon } from '../../../ui/icons/Icon'
import { useState } from 'react'
import { type FormProps, usePhotoDateSuggestion, WhenRow } from '../../editor/forms'
import { captionsAfter, MemoryExtras } from '../../memories/memoryFields'
import { useParams } from '../../router'
import { useLive } from '../../services'
import { memoryView } from '../memoryView'
import type { TypeModule } from '../registry'
import { icon, withAuthor } from '../shared'
import { ageAt } from '../../../domain/age'
import { today } from '../../../domain/dates'
import { coveredIds, ideaTitle, milestoneIdeas } from '../../../domain/development'
import { draftBase, entryDraft, type Draft } from '../../../domain/draft'
import { to } from '../../../domain/paths'
import type { MemoryFields } from '../../../domain/types'
import { milestoneSpec } from '../../../domain/types/milestone'
import { TextArea, TextField } from '../../../ui/fields'
import { AttachmentsEditor } from '../../../ui/photos'
import { OptionSheet, type PickOption } from '../../../ui/picker'

/**
 * Hito del desarrollo (D56): qué ha aprendido, fotos, cuándo y cómo fue. Las ideas salen de las
 * listas de su edad (CDC) y de los hitos más apuntados; las primeras veces que no son desarrollo
 * (su primer baño, conocer a los abuelos) van como momento. Sin favoritos ni «Otros detalles» (D44).
 */
function MilestoneForm({ draft, setData, setDraft, child }: FormProps<'milestone'>) {
  const editingId = useParams().id
  const { onFilesAdded, banner } = usePhotoDateSuggestion(draft, setDraft as never)
  const [ideasOpen, setIdeasOpen] = useState(false)
  // Ideas en una hoja, agrupadas (D49); las ya apuntadas no salen.
  const { data: done } = useLive(async ({ store }) => new Set((await store.list<'milestone'>({ types: ['milestone'], childId: child.id })).filter((m) => m.id !== editingId).flatMap((m) => coveredIds(m.data.suggestionId))), [child.id, editingId], ['milestone'])
  const ageMonths = child.data.born === false ? 0 : ageAt(child.data.birthDate, draft.date ?? today()).months
  const groups = milestoneIdeas(ageMonths, child.data.sex, done ?? new Set())
  const ideas: PickOption[] = groups.flatMap((g) => g.ideas.map((i) => ({ value: i.id, label: i.title, group: g.label })))
  // El mismo borrador, con el formulario del momento: ni se pierde lo escrito ni se borran las fotos ya elegidas.
  const asMoment = () => {
    const { suggestionId: _s, ...data } = draft.data
    ;(setDraft as (p: Partial<Draft>) => void)({ type: 'note', data })
  }
  return (
    <>
      <TextField label="Qué ha aprendido" className="input input--title" value={draft.data.title} onChange={(title) => setData({ title, suggestionId: null })} placeholder="Sostiene la cabeza, gatea…" />
      {ideas.length > 0 && (
        <button type="button" className="link-btn ideas-btn" aria-haspopup="dialog" onClick={() => setIdeasOpen(true)}>
          <Icon name="lightbulb" size="md" /> Elegir entre {ideas.length} ideas de su edad
        </button>
      )}
      <OptionSheet
        open={ideasOpen}
        onClose={() => setIdeasOpen(false)}
        title="Ideas de su edad"
        options={ideas}
        value={draft.data.suggestionId ?? null}
        onChange={(id) => setData({ title: ideaTitle(id, child.data.sex) ?? draft.data.title, suggestionId: id })}
      />
      <AttachmentsEditor label="Fotos, vídeo y sonido" media value={draft.data.files} onChange={(files, r) => setData({ files, ...captionsAfter(draft.data, files, r) })} onFilesAdded={onFilesAdded} />
      {banner}
      <WhenRow draft={draft} setDraft={setDraft as never} />
      <TextArea label="Cómo fue" value={draft.data.text ?? ''} onChange={(text) => setData({ text })} placeholder="Dónde estabais, quién lo vio, qué hizo después…" />
      <MemoryExtras data={draft.data} setData={setData as (p: Partial<MemoryFields>) => void} entry={{ type: draft.type, date: draft.date }} />
      {!editingId && (
        <div className="milestone-moment">
          <p className="field__hint">Una primera vez va mejor como momento.</p>
          <button type="button" className="link-btn" onClick={asMoment}>
            Apuntarlo como momento
          </button>
        </div>
      )}
    </>
  )
}

export const milestoneModule: TypeModule<'milestone'> = {
  spec: milestoneSpec,
  icon,
  view: memoryView<'milestone'>(),
  timeline: { special: () => true },
  capture: {
    milestone: { icon: 'star', label: 'Hito', sub: 'Algo nuevo que ya hace', cat: 'memory', target: () => to.create('milestone') },
  },
  editor: {
    Form: MilestoneForm,
    title: () => 'Nuevo hito',
    newDraft: (params) => ({ ...draftBase('milestone', params, new Date()), data: { title: params.title ?? '', text: '', files: [], suggestionId: params.suggestion ?? null } }),
    draftFromEntry: entryDraft,
    enrich: withAuthor,
  },
}
