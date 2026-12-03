import { COMPLEMENTARY_START } from '../food'
import { REACTION_LABEL } from '../labels'
import type { Reaction } from '../types'
import type { TypeSpec } from './registry'

/** Desde qué mes se apunta un alimento: uno antes de empezar, para el primero que se adelante. */
export const FOOD_FROM_MONTHS = COMPLEMENTARY_START - 1

/** Lo que se ve, sin graduar (D23); los registros antiguos con leve/moderada/grave se conservan. */
export const REACTIONS: Reaction[] = ['ninguna', 'algo', 'diagnosticada']

export const foodTrySpec: TypeSpec<'food_try'> = {
  type: 'food_try',
  label: 'Alimento',
  category: 'food',
  summarize: (e) => ({ title: e.data.foodName, subtitle: e.data.reaction ? REACTION_LABEL[e.data.reaction] : 'Pendiente de ver cómo le sienta' }),
  inTimeline: true,
  capture: [{ kind: 'food', group: 'dia', bornOnly: true, fromMonths: FOOD_FROM_MONTHS }],
  validate: (d) => (String(d.data.foodName ?? '').trim() ? null : 'Elige el alimento'),
}
