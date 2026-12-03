import { useEffect, useState } from 'react'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { Sheet } from '../../ui/Sheet'
import { TextArea } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { haptic } from '../../native/haptics'
import type { Entry, Reaction } from '../../domain/types'
import { to } from '../../domain/paths'
import { ReactionFields } from './ReactionFields'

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
      <ReactionFields reaction={reaction} onReaction={setReaction} liked={liked} onLiked={setLiked} />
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
