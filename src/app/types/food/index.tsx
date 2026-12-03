import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { foodSpec } from '../../../domain/types/food'

export const foodModule: TypeModule<'food'> = { spec: foodSpec, icon, view: {} }
