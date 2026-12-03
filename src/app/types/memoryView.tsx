import { MemoryEntryView } from '../memories/MemoryEntry'
import type { TypeView } from './registry'
import type { MemoryEntry } from '../../domain/memories'
import type { RecordType } from '../../domain/types'

/** Los recuerdos (momentos, cartas, hitos, fotos del mes y entrevistas) tienen su propia página. */
export function memoryView<K extends RecordType>(extra: Omit<TypeView<K>, 'Page'> = {}): TypeView<K> {
  return { ...extra, Page: ({ entry }) => <MemoryEntryView e={entry as unknown as MemoryEntry} /> }
}
