import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { childSpec } from '../../../domain/types/child'

export const childModule: TypeModule<'child'> = { spec: childSpec, icon, view: { editable: () => false } }
