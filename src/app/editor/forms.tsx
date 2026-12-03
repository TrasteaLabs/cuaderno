import { useState } from 'react'
import { formatLongDate, toIsoDate, toIsoTime } from '../../domain/dates'
import type { Draft } from '../../domain/draft'
import type { DataByType, Entry, FileMeta, RecordType } from '../../domain/types'
import { DateField, TimeField } from '../../ui/fields'

export interface FormProps<K extends RecordType> {
  draft: Draft<K>
  setData: (patch: Partial<DataByType[K]>) => void
  setDraft: (patch: Partial<Draft<K>>) => void
  child: Entry<'child'>
  /** El registro que se edita (null o sin pasar: uno nuevo). */
  existing?: Entry | null
}

/** Fecha y hora del registro. Si una foto trae otra fecha, se ofrece usarla. */
export function WhenRow({ draft, setDraft, label = 'Cuándo', timeLabel = 'Hora (opcional)', noTime = false }: { draft: Draft; setDraft: (p: Partial<Draft>) => void; label?: string; timeLabel?: string; noTime?: boolean }) {
  return (
    <div className="field-row">
      <DateField
        label={label}
        value={draft.date}
        onChange={(date) =>
          // La hora puesta automáticamente (la de ahora) no tiene sentido en otro día: se quita.
          setDraft(draft.autoTime && date !== draft.date ? { date, time: '', autoTime: false } : { date })
        }
      />
      {!noTime && <TimeField label={timeLabel} value={draft.time} onChange={(time) => setDraft({ time, autoTime: false })} />}
    </div>
  )
}

/** Tras añadir fotos con fecha EXIF distinta, propone usar esa fecha. */
export function usePhotoDateSuggestion(draft: Draft, setDraft: (p: Partial<Draft>) => void) {
  const [suggestion, setSuggestion] = useState<{ date: string; time: string } | null>(null)
  const onFilesAdded = (files: FileMeta[]) => {
    const taken = files.find((f) => f.takenAt)?.takenAt
    if (!taken) return
    const d = new Date(taken)
    const date = toIsoDate(d)
    if (date !== draft.date) setSuggestion({ date, time: toIsoTime(d) })
  }
  const banner = suggestion ? (
    <div className="suggest-banner">
      <span>La foto es del {formatLongDate(suggestion.date)}.</span>
      <button
        type="button"
        className="btn btn--ghost"
        onClick={() => {
          setDraft({ date: suggestion.date, time: suggestion.time })
          setSuggestion(null)
        }}
      >
        Usar esa fecha
      </button>
    </div>
  ) : null
  return { onFilesAdded, banner }
}
