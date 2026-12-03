import type { TypeSpec } from './registry'

export const doseSpec: TypeSpec<'dose'> = { type: 'dose', label: 'Toma', category: 'health', summarize: (e) => ({ title: 'Toma', subtitle: e.data.by }) }
