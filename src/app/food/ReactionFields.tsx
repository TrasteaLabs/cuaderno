import { ChoiceChips } from '../../ui/fields'
import { REACTION_LABEL } from '../../domain/kinds'
import type { Reaction } from '../../domain/types'
import { REACTIONS } from '../../domain/types/food_try'

type Liked = -1 | 0 | 1 | null

/**
 * «¿Qué tal le sentó?» y «¿Le gustó?» de una prueba de alimento: lo comparten el formulario y la hoja de Pendiente.
 * `keepOld`: el formulario enseña también una reacción antigua que ya no está en la lista, para no perderla.
 */
export function ReactionFields({ reaction, onReaction, liked, onLiked, keepOld = false }: { reaction: Reaction | null; onReaction: (r: Reaction | null) => void; liked: Liked; onLiked: (v: Liked) => void; keepOld?: boolean }) {
  const reactions = keepOld && reaction && !REACTIONS.includes(reaction) ? [reaction, ...REACTIONS] : REACTIONS
  return (
    <>
      <ChoiceChips label="¿Qué tal le sentó?" options={reactions.map((r) => ({ value: r, label: REACTION_LABEL[r] }))} value={reaction} onChange={onReaction} allowNone />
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
        onChange={(v) => onLiked(v as Liked)}
        allowNone
      />
    </>
  )
}
