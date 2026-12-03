import type { TypeSpec } from './registry'

export const albumSpec: TypeSpec<'album'> = { type: 'album', label: 'Libro', category: 'memory', summarize: (e) => ({ title: e.data.title }) }
