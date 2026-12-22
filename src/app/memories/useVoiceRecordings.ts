import { memoryFiles, monthOf, type MemoryEntry } from '../../domain/memories'
import type { FileMeta, IsoDate } from '../../domain/types'
import { isAudio } from '../../store/media'
import { useFileMap, useMemoriesLive } from './parts'

export interface VoiceRecording {
  entry: MemoryEntry
  file: FileMeta
}

/**
 * Las grabaciones de Su voz, de la más reciente a la más antigua (una por archivo de audio de cada recuerdo). `loaded`,
 * cuando ya se han leído los recuerdos. Lo usan Su voz y, para la voz de cada mes, Sus palabras.
 */
export function useVoiceRecordings(): { loaded: boolean; items: VoiceRecording[]; error: unknown } {
  const { data: entries, error } = useMemoriesLive()
  const files = useFileMap(entries)
  const items: VoiceRecording[] = []
  for (const e of [...(entries ?? [])].reverse()) {
    for (const id of memoryFiles(e)) {
      const f = files.get(id)
      if (f && isAudio(f)) items.push({ entry: e, file: f })
    }
  }
  return { loaded: !!entries, items, error }
}

/** Las grabaciones por mes de su vida (`monthOf`), con los recuerdos de cada uno sin repetir. */
export function recordingsByMonth(items: VoiceRecording[], birth: IsoDate): Map<number, MemoryEntry[]> {
  const out = new Map<number, MemoryEntry[]>()
  for (const { entry } of items) {
    if (!entry.date) continue
    const n = monthOf(birth, entry.date)
    const list = out.get(n) ?? []
    if (!list.includes(entry)) list.push(entry)
    out.set(n, list)
  }
  return out
}
