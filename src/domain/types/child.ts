import type { TypeSpec } from './registry'

export const childSpec: TypeSpec<'child'> = { type: 'child', label: 'Perfil', category: 'other', summarize: (e) => ({ title: e.data.name }) }
