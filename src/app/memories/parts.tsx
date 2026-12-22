import { Icon } from '../../ui/icons/Icon'
import { useEffect, useState } from 'react'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { AudioPlayer, Photo, useFiles } from '../../ui/photos'
import { formatAgeShort } from '../../domain/age'
import { formatShortDate, today } from '../../domain/dates'
import { firstLine } from '../../domain/kinds'
import { altText, isLetter, isSealed, MEMORY_TYPES, memoryFields, memoryFiles, ofAge, type MemoryEntry } from '../../domain/memories'
import { INTERVIEW_QUESTIONS } from '../../content/memoryPrompts'
import type { AnyEntry, FileMeta } from '../../domain/types'
import { isAudio, isVisual } from '../../store/media'
import { to } from '../../domain/paths'

/** Todos sus recuerdos, del más antiguo al más reciente. Unos pocos miles: se cargan de una vez. */
export function useMemories() {
  const live = useMemoriesLive()
  if (live.error && !live.data) throw live.error
  return live
}

/** Los mismos para quien ya dice por su cuenta que no se han podido leer. */
export function useMemoriesLive() {
  const child = useChild()
  return useLive(async ({ store }) => (await store.list({ types: MEMORY_TYPES, childId: child.id, order: 'asc' })) as MemoryEntry[], [child.id], [...MEMORY_TYPES, 'file'])
}

/** Metadatos de todos los archivos de unos recuerdos, por id. */
export function useFileMap(entries: AnyEntry[] | undefined) {
  const ids = (entries ?? []).flatMap(memoryFiles)
  const { data } = useFiles(ids)
  return new Map((data ?? []).map((f) => [f.id, f]))
}

/** Quién apunta desde este móvil («Mamá», «Papá»…). Se guarda en los ajustes locales (D32). */
export const META_AUTHOR = 'author'

export function useAuthor(): [string | null, (v: string) => Promise<void>] {
  const { store } = useServices()
  const [author, setAuthor] = useState<string | null>(null)
  useEffect(() => {
    void store.getMeta(META_AUTHOR).then(setAuthor)
  }, [store])
  const save = async (v: string) => {
    await store.setMeta(META_AUTHOR, v.trim() || null)
    setAuthor(v.trim() || null)
  }
  return [author, save]
}

/** Primer archivo visual (foto o vídeo) de un recuerdo. */
export function firstVisual(e: AnyEntry, files: Map<string, FileMeta>): FileMeta | null {
  for (const id of memoryFiles(e)) {
    const f = files.get(id)
    if (f && isVisual(f)) return f
  }
  return null
}

function firstAudio(e: AnyEntry, files: Map<string, FileMeta>): FileMeta | null {
  for (const id of memoryFiles(e)) {
    const f = files.get(id)
    if (f && isAudio(f)) return f
  }
  return null
}

/** Título de un recuerdo para mosaicos y listas. */
export function memoryTitle(e: MemoryEntry): string {
  switch (e.type) {
    case 'milestone':
      return e.data.title
    case 'monthly':
      return 'Foto del mes'
    case 'interview':
      return `Su entrevista ${ofAge(e.data.age, 'de los')}`
    case 'note':
      return e.data.title || firstLine(e.data.text, 70) || (e.data.letter ? 'Carta' : 'Momento')
  }
}

/**
 * Una pieza del mosaico de un mes o de Momentos: la foto manda y el texto va debajo
 * (nunca encima: el contraste no depende de la foto).
 */
function MemoryTile({ entry, files, birth, tall = false }: { entry: MemoryEntry; files: Map<string, FileMeta>; birth: string; tall?: boolean }) {
  const nav = useNav()
  const open = () => nav.push(to.entry(entry.id))
  const f = memoryFields(entry)
  const visual = firstVisual(entry, files)
  const audio = firstAudio(entry, files)
  const count = memoryFiles(entry).filter((id) => {
    const m = files.get(id)
    return m && isVisual(m)
  }).length
  const noteText = entry.type === 'note' && entry.data.title && entry.data.text ? firstLine(entry.data.text, 120) : ''
  const when = entry.date ? `${formatShortDate(entry.date).replace(/ \d{4}$/, '')}${f.author ? ` · ${f.author.toLowerCase()}` : ''}` : ''

  if (isLetter(entry)) {
    const sealed = isSealed(entry, today())
    return (
      <button className="tile tile--letter" onClick={open}>
        <span className="tile__kicker">
          {sealed ? <Icon name="lock" size="sm" /> : <Icon name="mail" size="sm" />}
          {sealed ? 'Carta cerrada' : 'Carta'}
        </span>
        <span className="tile__quote">{sealed ? `Se abre el ${formatShortDate(entry.data.openOn!)}` : `«${firstLine(entry.data.text, 80)}»`}</span>
        <span className="tile__sub">{[f.author, entry.date && formatShortDate(entry.date)].filter(Boolean).join(' · ')}</span>
      </button>
    )
  }
  if (!visual && audio) {
    return (
      <div className="tile tile--audio">
        <button className="tile__title tile__link" onClick={open}>
          {memoryTitle(entry)}
        </button>
        <AudioPlayer file={audio} label={memoryTitle(entry)} />
        <span className="tile__sub">{when}</span>
      </div>
    )
  }
  if (!visual) {
    return (
      <button className={`tile tile--text ${entry.type === 'milestone' ? 'tile--milestone' : ''}`} onClick={open}>
        {entry.type === 'milestone' && <Icon name="star" size="md" className="tile__star" />}
        {entry.type === 'interview' && <Icon name="mic" size="md" className="tile__star" />}
        <span className="tile__title">{memoryTitle(entry)}</span>
        {noteText && <span className="tile__text">{noteText}</span>}
        <span className="tile__sub">{when}</span>
      </button>
    )
  }
  return (
    <button className="tile" onClick={open}>
      <span className="tile__media">
        <Photo file={visual} className={tall ? 'tile__photo tile__photo--tall' : 'tile__photo'} alt={altText(entry, visual.id, birth)} />
        {entry.type === 'milestone' && <Icon name="star" size="md" className="tile__badge tile__badge--star" />}
        {count > 1 && <span className="media-badge media-badge--left">{count} fotos</span>}
      </span>
      <span className="tile__title">{memoryTitle(entry)}</span>
      <span className="tile__sub">{when}</span>
    </button>
  )
}

/** Mosaico de dos columnas (sin tarjetas iguales: cada pieza según lo que tiene). */
export function Mosaic({ entries, files, birth }: { entries: MemoryEntry[]; files: Map<string, FileMeta>; birth: string }) {
  // Dos columnas que se van llenando por turnos (la primera foto de cada columna, más alta).
  const cols: MemoryEntry[][] = [[], []]
  entries.forEach((e, i) => cols[i % 2].push(e))
  return (
    <div className="mosaic">
      {cols.map((col, c) => (
        <div key={c} className="mosaic__col">
          {col.map((e, i) => (
            <MemoryTile key={e.id} entry={e} files={files} birth={birth} tall={(i + c) % 3 === 0} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Respuestas de una entrevista, en el orden de las preguntas. */
export function interviewAnswers(e: { data: { answers: { questionId: string; text?: string; audioFileId?: string | null }[] } }) {
  return INTERVIEW_QUESTIONS.map((q) => ({ q, a: e.data.answers.find((x) => x.questionId === q.id) ?? null }))
}

export const ageShort = (birth: string, date: string | null) => (date && date >= birth ? formatAgeShort(birth, date) : '')
