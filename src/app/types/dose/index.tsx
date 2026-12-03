import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { doseSpec } from '../../../domain/types/dose'

export const doseModule: TypeModule<'dose'> = { spec: doseSpec, icon, view: {} }
