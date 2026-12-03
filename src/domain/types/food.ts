import type { TypeSpec } from './registry'

export const foodSpec: TypeSpec<'food'> = { type: 'food', label: 'Alimento', category: 'food', summarize: (e) => ({ title: e.data.name }) }
