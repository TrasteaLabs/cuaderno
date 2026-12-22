import { Icon } from '../../ui/icons/Icon'
import { useRef, useState } from 'react'
import { Sheet } from '../../ui/Sheet'
import { Switch as SwitchControl } from '../../ui/Switch'
import { TextArea, TextField } from '../../ui/fields'
import { Photo, useFileUrl } from '../../ui/photos'
import { ThumbRow } from '../../ui/rows'
import { geometry, innerBox, isLowRes } from '../../domain/albumTemplates'
import type { AlbumPage, PoolPhoto } from '../../domain/album'
import type { AlbumData, FileMeta } from '../../domain/types'

type Prefs = NonNullable<AlbumData['photo']>

/** Tocar una foto del álbum: cambiarla, recolocarla, escribir su pie, usarla de portada o quitarla. */
export function PhotoSheet({
  page,
  photo,
  index,
  files,
  prefs,
  candidates,
  selection,
  onClose,
  onReplace,
  onPrefs,
  onRemove,
  onCover,
}: {
  page: AlbumPage
  photo: PoolPhoto
  index: number
  files: Map<string, FileMeta>
  prefs: Prefs
  candidates: PoolPhoto[]
  selection: string[]
  onClose: () => void
  onReplace: (fileId: string) => void
  onPrefs: (fileId: string, p: Prefs[string]) => void
  onRemove: () => void
  onCover: (fileId: string) => void
}) {
  const [mode, setMode] = useState<'menu' | 'swap' | 'frame'>('menu')
  const slot = geometry(page.template, page.photos.map((p) => p.w / p.h)).slots[index]
  const inner = slot ? innerBox(slot) : { w: 1, h: 1 }
  const file = files.get(photo.fileId)
  const [caption, setCaption] = useState(prefs[photo.fileId]?.caption ?? page.captions[photo.fileId] ?? '')
  const hasCaption = !!slot?.caption
  const savedCaption = prefs[photo.fileId]?.caption ?? page.captions[photo.fileId] ?? ''
  const saveCaption = () => {
    if (caption.trim() !== savedCaption) onPrefs(photo.fileId, { caption: caption.trim() })
  }
  // Con «atrás» o bajando la hoja, el campo se quita sin perder antes el foco: se guarda también al cerrar.
  const close = () => {
    saveCaption()
    onClose()
  }
  const special = page.template === 'cover' || page.template === 'back'
  const low = file?.width && file.height ? isLowRes({ w: file.width, h: file.height }, inner) : false
  const others = candidates.filter((p) => p.fileId !== photo.fileId)

  if (mode === 'swap') {
    return (
      <Sheet open full onClose={close} title="Cambiar por otra">
        {!special && (
          <p className="quiet-note" style={{ marginTop: 0 }}>
            Fotos del mismo apartado.
          </p>
        )}
        {others.length === 0 ? (
          <p className="quiet-note">No hay otras fotos aquí.</p>
        ) : (
          <div className="pick-grid">
            {others.map((p) => (
              <button key={p.fileId} type="button" className={`pick-grid__item ${selection.includes(p.fileId) ? 'is-on' : ''}`} aria-label={`Usar ${p.title ?? p.caption ?? 'esta foto'}`} onClick={() => onReplace(p.fileId)}>
                <Photo file={files.get(p.fileId)} />
              </button>
            ))}
          </div>
        )}
      </Sheet>
    )
  }

  if (mode === 'frame') {
    return (
      <Sheet
        open
        onClose={close}
        title="Recolocar"
        footer={
          <button className="btn btn--primary btn--block" onClick={close}>
            Listo
          </button>
        }
      >
        <Reframe file={file} aspect={inner.w / inner.h} value={prefs[photo.fileId]} onChange={(fx, fy) => onPrefs(photo.fileId, { fx, fy })} />
        <p className="reframe__hint">Arrastrad para elegir qué parte se ve.</p>
      </Sheet>
    )
  }

  return (
    <Sheet open onClose={close} title={page.template === 'cover' ? 'Foto de portada' : page.template === 'back' ? 'Foto de la contraportada' : 'Foto'}>
      <div style={{ display: 'flex', gap: 'var(--s-3)', alignItems: 'center', marginBottom: 'var(--s-4)' }}>
        <Photo file={file} style={{ width: 72, height: 72, borderRadius: 'var(--r-sm)', flex: 'none' }} />
        <span className="muted">{[photo.title, page.label].filter(Boolean).join(' · ')}</span>
      </div>
      {low && <p className="form-notice">Esta foto es pequeña y puede verse borrosa en papel.</p>}
      {hasCaption && (
        <TextField
          label="Pie de foto (opcional)"
          value={caption}
          onChange={setCaption}
          onBlur={saveCaption}
          placeholder={photo.kind === 'milestone' ? photo.title : 'Con los pies en el agua…'}
          maxLength={40}
        />
      )}
      <ul className="group">
        <ThumbRow icon={<Icon name="photo_library" size="lg" />} title="Cambiar por otra" onClick={() => setMode('swap')} />
        <ThumbRow icon={<Icon name="open_with" size="lg" />} title="Recolocar" onClick={() => setMode('frame')} />
        {!special && <ThumbRow icon={<Icon name="star" size="lg" />} title="Usar de portada" onClick={() => onCover(photo.fileId)} />}
        {page.template !== 'firsts' && (
          <ThumbRow
            icon={page.template === 'cover' || page.template === 'back' ? <Icon name="close" size="lg" /> : <Icon name="delete" size="lg" />}
            title={page.template === 'cover' ? 'Portada ilustrada, sin foto' : page.template === 'back' ? 'Contraportada sin foto' : 'Quitar del álbum'}
            sub={special ? undefined : 'Sigue en Recuerdos'}
            onClick={onRemove}
          />
        )}
      </ul>
    </Sheet>
  )
}

/** Recolocar: la foto se arrastra dentro del marco y se guarda el punto que queda en el centro. */
function Reframe({ file, aspect, value, onChange }: { file: FileMeta | undefined; aspect: number; value?: { fx?: number; fy?: number }; onChange: (fx: number, fy: number) => void }) {
  const url = useFileUrl(file)
  const [pos, setPos] = useState({ fx: value?.fx ?? 50, fy: value?.fy ?? 40 })
  const drag = useRef<{ x: number; y: number; fx: number; fy: number } | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const imgAspect = file?.width && file.height ? file.width / file.height : 4 / 3
  const clamp = (v: number) => Math.max(0, Math.min(100, v))
  return (
    <div
      ref={boxRef}
      className="reframe"
      style={{ aspectRatio: String(aspect), width: aspect >= 1 ? '100%' : `${Math.round(aspect * 100)}%` }}
      onPointerDown={(e) => {
        ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, ...pos }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        const el = boxRef.current
        if (!d || !el) return
        const bw = el.clientWidth
        const bh = el.clientHeight
        // Lo que sobra de la foto por cada lado al cubrir el marco.
        const overX = imgAspect > bw / bh ? bh * imgAspect - bw : 0
        const overY = imgAspect < bw / bh ? bw / imgAspect - bh : 0
        setPos({ fx: overX ? clamp(d.fx - ((e.clientX - d.x) / overX) * 100) : 50, fy: overY ? clamp(d.fy - ((e.clientY - d.y) / overY) * 100) : 50 })
      }}
      onPointerUp={() => {
        drag.current = null
        onChange(Math.round(pos.fx), Math.round(pos.fy))
      }}
      role="img"
      aria-label="Foto para recolocar"
    >
      {url && <img src={url} alt="" style={{ objectPosition: `${pos.fx}% ${pos.fy}%` }} />}
    </div>
  )
}

/** Tocar un texto: título y frase, con «Volver a la sugerencia». */
export function TextSheet({ page, onClose, onSave }: { page: AlbumPage; onClose: () => void; onSave: (v: { title?: string; text?: string; sub?: string }) => void }) {
  const [title, setTitle] = useState(page.title ?? '')
  const [text, setText] = useState(page.text ?? '')
  const [sub, setSub] = useState(page.sub ?? '')
  const e = page.editable
  const save = () => onSave({ ...(e.title ? { title } : {}), ...(e.text ? { text } : {}), ...(e.sub ? { sub } : {}) })
  return (
    <Sheet
      open
      onClose={onClose}
      title={page.label}
      footer={
        <button className="btn btn--primary btn--block" onClick={save}>
          Guardar
        </button>
      }
    >
      {e.title && <TextField label={page.key === 'cover' ? 'Título del álbum' : 'Título'} value={title} onChange={setTitle} maxLength={40} />}
      {e.text && <TextArea label="Frase" value={text} onChange={setText} rows={3} maxLength={160} hint={page.suggested.text && text !== page.suggested.text ? `Sugerencia: «${page.suggested.text}»` : undefined} />}
      {e.sub && <TextField label="Subtítulo" value={sub} onChange={setSub} maxLength={80} />}
      <button
        type="button"
        className="link-btn"
        onClick={() => {
          setTitle(page.suggested.title ?? '')
          setText(page.suggested.text ?? '')
          setSub(page.suggested.sub ?? '')
        }}
      >
        Volver a la sugerencia
      </button>
    </Sheet>
  )
}

/** Ajustes del álbum: título, portada, medidas, cartas, volver a empezar y borrar. */
export function SettingsSheet({ album, saved, onClose, onChange, onReset, onDelete }: { album: AlbumData; saved: boolean; onClose: () => void; onChange: (p: Partial<AlbumData>) => void; onReset: () => void; onDelete: () => void }) {
  const [title, setTitle] = useState(album.title)
  const saveTitle = () => {
    if (title.trim() && title.trim() !== album.title) onChange({ title: title.trim() })
  }
  // Como el pie: al cerrar con «atrás» el campo no llega a perder el foco.
  const close = () => {
    saveTitle()
    onClose()
  }
  return (
    <Sheet open onClose={close} title="Ajustes del álbum">
      <TextField label="Título" value={title} onChange={setTitle} onBlur={saveTitle} maxLength={40} />
      <div className="field">
        <span className="field__label">Portada</span>
        <div className="chips" role="radiogroup" aria-label="Portada">
          <button type="button" className="chip" role="radio" aria-checked={album.coverStyle !== 'illustrated'} onClick={() => onChange({ coverStyle: 'photo' })}>
            Con una foto
          </button>
          <button type="button" className="chip" role="radio" aria-checked={album.coverStyle === 'illustrated'} onClick={() => onChange({ coverStyle: 'illustrated' })}>
            Ilustrada
          </button>
        </div>
      </div>
      <ul className="group">
        <Switch on={!!album.measures} onChange={(v) => onChange({ measures: v })} title="Sus medidas" />
        <Switch on={!!album.letters} onChange={(v) => onChange({ letters: v })} title="Cartas" sub="Las cerradas no entran nunca" />
      </ul>
      <ul className="group" style={{ marginTop: 'var(--s-5)' }}>
        <ThumbRow icon={<Icon name="photo_library" size="lg" />} title="Volver a la selección de la app" onClick={onReset} />
        {saved && <ThumbRow icon={<Icon name="delete" size="lg" />} title="Borrar el álbum" onClick={onDelete} />}
      </ul>
    </Sheet>
  )
}

function Switch({ on, onChange, title, sub }: { on: boolean; onChange: (v: boolean) => void; title: string; sub?: string }) {
  return (
    <li>
      <SwitchControl checked={on} onChange={onChange} label={title} detail={sub} />
    </li>
  )
}
