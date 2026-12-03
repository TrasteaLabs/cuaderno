import { useEffect, useState } from 'react'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { Sheet } from '../../ui/Sheet'
import { ChoiceChips, TextArea } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { haptic } from '../../native/haptics'
import { REACTION_LABEL } from '../../domain/kinds'
import type { Entry, Reaction } from '../../domain/types'
import { REACTIONS } from '../../domain/types/food_try'
import { to } from '../../domain/paths'

/**
 * «¿Qué tal le sentó?» en el sitio (SU-09): desde Pendiente se contesta en una hoja, sin ir al
 * registro y de ahí al formulario. Lo demás del registro (fotos, cómo lo tomó) sigue en «Abrir el registro».
 */
export function FoodReactionSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const nav = useNav()
  const { store } = useServices()
  const { toast } = useFeedback()
  const { data: t } = useLive(async ({ store }) => (id ? await store.get<'food_try'>(id) : null), [id], ['food_try'])
  const [reaction, setReaction] = useState<Reaction | null>(null)
  const [liked, setLiked] = useState<-1 | 0 | 1 | null>(null)
  const [text, setText] = useState('')
  useEffect(() => {
    if (!t) return
    setReaction(t.data.reaction)
    setLiked(t.data.liked ?? null)
    setText(t.data.text ?? '')
  }, [t?.id]) // eslint-disable-line react-hooks/exhaustive-deps -- el formulario se rellena al abrir otra prueba; con cada cambio pisaría lo que se está escribiendo

  async function save(entry: Entry<'food_try'>) {
    await store.update<'food_try'>(entry.id, { data: { ...entry.data, reaction, liked, text } })
    haptic()
    toast(`${entry.data.foodName}: apuntado`)
    onClose()
  }

  return (
    <Sheet
      open={!!id && !!t}
      onClose={onClose}
      title={t ? `${t.data.foodName}: ¿qué tal le sentó?` : ''}
      footer={
        t && (
          <button type="button" className="btn btn--primary btn--block" disabled={!reaction} onClick={() => void save(t)}>
            Guardar
          </button>
        )
      }
    >
      <ChoiceChips label="¿Cómo le sentó?" options={REACTIONS.map((r) => ({ value: r, label: REACTION_LABEL[r] }))} value={reaction} onChange={(r) => setReaction(r)} allowNone />
      {(reaction === 'algo' || reaction === 'diagnosticada') && (
        <p className="field__hint" style={{ marginTop: -8, marginBottom: 16 }}>
          {reaction === 'algo' ? 'Si os preocupa, consultad con su pediatra.' : 'Solo si lo confirmó su pediatra.'}
        </p>
      )}
      <ChoiceChips
        label="¿Le gustó?"
        options={[
          { value: 1, label: 'Le gustó' },
          { value: 0, label: 'Indiferente' },
          { value: -1, label: 'No le gustó' },
        ]}
        value={liked}
        onChange={(v) => setLiked(v as -1 | 0 | 1 | null)}
        allowNone
      />
      <TextArea label="Notas" value={text} onChange={setText} rows={2} placeholder="Cantidad, síntomas, lo que observasteis…" />
      {t && (
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            onClose()
            nav.push(to.entry(t.id))
          }}
        >
          Abrir el registro (fotos, cómo lo tomó…)
        </button>
      )}
    </Sheet>
  )
}
