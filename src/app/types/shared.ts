import { META_AUTHOR } from '../memories/parts'
import type { EditorCtx } from './registry'
import type { Draft } from '../../domain/draft'
import type { AnyEntry, Entry, RecordType } from '../../domain/types'
import { iconFor } from '../../ui/icons'

/** Lo que comparten varios módulos de tipo. */

export const icon = (e: Entry) => iconFor(e as AnyEntry)

/** Los recuerdos llevan la firma de quien apunta desde este móvil (D32), sin preguntarla (U4-02): se elige en Ajustes. */
export async function withAuthor<K extends RecordType>(d: Draft<K>, { store }: EditorCtx): Promise<Draft<K>> {
  const author = await store.getMeta(META_AUTHOR)
  return author ? { ...d, data: { ...d.data, author } } : d
}

export const emptyMeasure = () => ({ weight: '', length: '', head: '' })
