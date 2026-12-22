import { useMemo } from 'react'
import { useChild } from '../child'
import { useLive } from '../services'
import { useFileMap, useMemories } from '../memories/parts'
import { dailyPool, photoPool } from '../../domain/album'

/** Todo lo que necesitan los álbumes: recuerdos, archivos, fotos disponibles, medidas y álbumes guardados. */
export function useAlbumWorld() {
  const child = useChild()
  const { data: entries } = useMemories()
  // Su primer mes, día a día (P-04): su propia página en el álbum del primer año.
  const { data: dailies } = useLive(({ store }) => store.list<'daily'>({ types: ['daily'], childId: child.id }), [child.id], ['daily', 'file'])
  const files = useFileMap(entries && dailies ? [...entries, ...dailies] : undefined)
  const { data: measures } = useLive(({ store }) => store.list<'measurement'>({ types: ['measurement'], childId: child.id, order: 'asc' }), [child.id], ['measurement'])
  const { data: albums } = useLive(({ store }) => store.list<'album'>({ types: ['album'], childId: child.id }), [child.id], ['album'])
  const pool = useMemo(() => (entries ? photoPool(child.data.birthDate, entries, files) : null), [entries, files, child.data.birthDate])
  const letterPhotos = useMemo(() => (entries ? photoPool(child.data.birthDate, entries, files, true) : []), [entries, files, child.data.birthDate])
  const daily = useMemo(() => (dailies ? dailyPool(dailies, files) : []), [dailies, files])
  const ready = !!entries && !!dailies && !!measures && !!albums && !!pool && (files.size > 0 || entries.every((e) => !(e.data as { files?: string[] }).files?.length))
  return { child, entries: entries ?? [], files, pool: pool ?? [], measures: measures ?? [], albums: albums ?? [], dailies: daily, letterPhotos, ready }
}
