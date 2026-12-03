import type { FileMeta } from '../../domain/types'
import { Photo } from '../../ui/photos'

/** Cuál de las fotos es la portada (la del mes o la del día). */
export function CoverPicker({ files, cover, onChange }: { files: FileMeta[]; cover: string | undefined; onChange: (id: string) => void }) {
  return (
    <div className="field">
      <span className="field__label">Cuál es la foto del mes</span>
      <div className="cover-pick cover-pick--row" role="radiogroup" aria-label="Foto del mes">
        {files.map((f, i) => (
          <button key={f.id} type="button" role="radio" aria-checked={cover === f.id} aria-label={`Foto ${i + 1}`} className={`cover-pick__item ${cover === f.id ? 'is-on' : ''}`} onClick={() => onChange(f.id)}>
            <Photo file={f} />
          </button>
        ))}
      </div>
    </div>
  )
}

