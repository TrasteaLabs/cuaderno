import type { TypeModule } from '../registry'
import { icon } from '../shared'
import { albumSpec } from '../../../domain/types/album'

export const albumModule: TypeModule<'album'> = { spec: albumSpec, icon, view: {} }
