import type { Category } from '../domain/kinds'
import { withFallback } from '../domain/types/registry'
import type { AnyEntry, RecordType } from '../domain/types'
import type { IconName } from './icons/names'

/** El icono de cada tipo; para uno que este móvil no conoce, un documento sin más. */
export const TYPE_ICON: Record<RecordType, IconName> = withFallback<IconName>(
  {
    note: 'edit_note',
    milestone: 'star',
    monthly: 'photo_frame',
    health: 'medical_services',
    vaccine: 'syringe',
    health_fact: 'warning',
    measurement: 'straighten',
    food_try: 'restaurant',
    food: 'restaurant',
    sleep: 'bed',
    procedure: 'folder',
    document: 'badge',
    contact: 'person',
    child: 'child_care',
    album: 'photo_album',
    reminder: 'notifications',
    interview: 'mic',
    daily: 'grid_view',
    medication: 'medication',
    dose: 'medication',
    word: 'chat',
    question: 'help',
    family_fact: 'chat_bubble',
  },
  'draft',
)

export const CATEGORY_ICON: Record<Category, IconName> = {
  memory: 'auto_awesome',
  health: 'monitor_heart',
  growth: 'straighten',
  food: 'restaurant',
  sleep: 'bed',
  papers: 'description',
  other: 'photo_library',
}

export function iconFor(e: AnyEntry): IconName {
  if (e.type === 'note') return e.data.letter ? 'mail' : e.data.files.length ? 'photo_camera' : 'edit_note'
  return TYPE_ICON[e.type]
}
