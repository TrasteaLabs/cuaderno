import type { TypeSpec } from './registry'

export const reminderSpec: TypeSpec<'reminder'> = { type: 'reminder', label: 'Recordatorio', category: 'other', summarize: (e) => ({ title: e.data.title }) }
