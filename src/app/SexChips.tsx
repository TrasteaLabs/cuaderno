import { ChoiceChips } from '../ui/fields'
import type { ChildData } from '../domain/types'

/** Lo que se elige en los chips: `'x'` es «sin decirlo» (en el registro, `sex: null`). */
export type SexChoice = 'f' | 'm' | 'x'

export const toSexChoice = (sex: ChildData['sex']): SexChoice => sex ?? 'x'
export const fromSexChoice = (c: SexChoice): ChildData['sex'] => (c === 'x' ? null : c)

/** Cómo se dice en la Ficha. */
export const sexLabel = (sex: ChildData['sex']) => (sex === 'f' ? 'Niña' : sex === 'm' ? 'Niño' : 'Sin indicar')

/**
 * Niña, niño o sin decirlo (016): en el alta y en la Ficha. Sin decirlo vale para el bebé que aún no ha nacido y no
 * se sabe, y para quien no quiere decirlo; Crecimiento enseña entonces las medidas sin percentiles.
 */
export function SexChips({ value, onChange, unborn = false, label = '¿Es niña o niño?' }: { value: SexChoice | null; onChange: (v: SexChoice) => void; unborn?: boolean; label?: string }) {
  return (
    <ChoiceChips<SexChoice>
      label={label}
      options={[
        { value: 'f', label: 'Niña' },
        { value: 'm', label: 'Niño' },
        { value: 'x', label: unborn ? 'Aún no lo sabemos' : 'Preferimos no decirlo' },
      ]}
      value={value}
      onChange={(v) => v && onChange(v)}
    />
  )
}
