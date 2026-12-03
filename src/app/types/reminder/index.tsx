import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { reminderSpec } from '../../../domain/types/reminder'

export const reminderModule: TypeModule<'reminder'> = { spec: reminderSpec, icon, view: {} }
