import { entryDraft, type Draft } from '../../domain/draft'
import type { Entry, RecordType } from '../../domain/types'
import { moduleOf } from '../types/registry'

export type { Draft } from '../../domain/draft'

/** El borrador de uno nuevo, con los parámetros de su ruta (`/nuevo/:type?…`). Solo los tipos con formulario. */
export function newDraft<K extends RecordType>(type: K, params: Record<string, string>, child: Entry<'child'>): Draft<K> {
  const editor = moduleOf(type).editor
  if (!editor) throw new Error(`Tipo no editable: ${type}`)
  return editor.newDraft(params, child) as Draft<K>
}

/** El borrador de un registro guardado, con sus hijos si los lleva dentro (los de una visita). */
export function draftFromEntry<K extends RecordType>(e: Entry<K>, children: Entry[] = []): Draft<K> {
  const editor = moduleOf(e.type).editor
  return (editor ? editor.draftFromEntry(e, children) : entryDraft(e)) as Draft<K>
}
