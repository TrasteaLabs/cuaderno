import { Icon } from '../../ui/icons/Icon'
import { useMemo, useState } from 'react'
import { Sheet } from '../../ui/Sheet'
import { Photo } from '../../ui/photos'
import { sectionsOf, type Grouping, type PoolPhoto } from '../../domain/album'
import { formatShortDate } from '../../domain/dates'
import type { FileMeta } from '../../domain/types'

/**
 * «Fotos del álbum» (D34): todas las fotos del periodo, por meses (o días), con las del álbum
 * marcadas. Se marca o desmarca con un toque y, al terminar, el álbum se vuelve a montar.
 */
export function PhotoPicker({
  title,
  pool,
  files,
  birth,
  grouping,
  selected,
  confirmLabel = 'Listo',
  onClose,
  onDone,
}: {
  title: string
  pool: PoolPhoto[]
  files: Map<string, FileMeta>
  birth: string
  grouping: Grouping
  selected: string[]
  confirmLabel?: string
  onClose: () => void
  onDone: (ids: string[]) => void
}) {
  // Sin las que ya no están: no se pueden desmarcar y descuadrarían la cuenta.
  const [on, setOn] = useState(() => new Set(pool.map((p) => p.fileId).filter((id) => selected.includes(id))))
  const sections = useMemo(() => sectionsOf(birth, pool, grouping), [birth, pool, grouping])
  const toggle = (id: string) =>
    setOn((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const toggleSection = (ids: string[]) =>
    setOn((s) => {
      const n = new Set(s)
      const all = ids.every((id) => n.has(id))
      for (const id of ids) {
        if (all) n.delete(id)
        else n.add(id)
      }
      return n
    })
  // Se devuelven en el orden de las fotos: el álbum conserva el de las que ya estaban.
  const result = () => pool.filter((p) => on.has(p.fileId)).map((p) => p.fileId)

  return (
    <Sheet
      open
      full
      onClose={onClose}
      title={title}
      footer={
        <button className="btn btn--primary btn--block" disabled={on.size === 0} onClick={() => onDone(result())}>
          {confirmLabel} · {on.size} {on.size === 1 ? 'foto' : 'fotos'}
        </button>
      }
    >
      <p className="quiet-note" style={{ marginTop: 0 }}>
        {on.size} de {pool.length} fotos. Tocad una para meterla o sacarla.
      </p>
      {sections.map((s) => {
        const ids = s.photos.map((p) => p.fileId)
        const n = ids.filter((id) => on.has(id)).length
        return (
          <section key={s.key} aria-label={s.title}>
            <div className="pick-head">
              <span className="pick-head__title">{s.title}</span>
              <button type="button" className="link-btn pick-head__count" onClick={() => toggleSection(ids)}>
                {n} de {ids.length} · {n === ids.length ? 'quitar todas' : 'todas'}
              </button>
            </div>
            <div className="pick-grid">
              {s.photos.map((p) => {
                const sel = on.has(p.fileId)
                return (
                  <button key={p.fileId} type="button" className={`pick-grid__item ${sel ? 'is-on' : ''}`} role="checkbox" aria-checked={sel} aria-label={`${p.title ?? p.caption ?? 'Foto'}, ${formatShortDate(p.date)}`} onClick={() => toggle(p.fileId)}>
                    <Photo file={files.get(p.fileId)} />
                    <span className="pick-grid__check" aria-hidden>
                      {sel && <Icon name="check" size="sm" />}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </Sheet>
  )
}
