import { Icon } from './icons/Icon'
import { useId, useState, type ReactNode } from 'react'
import { Sheet } from './Sheet'

/**
 * Elegir de una lista (D49): en el formulario, una sola línea con lo elegido; al tocarla, una hoja con
 * las opciones agrupadas, de una en una o varias. Sustituye a los grupos largos de chips: ocupa poco,
 * tiene orden y se lee bien con TalkBack (cada opción es una fila de 56 px con su estado).
 */

export interface PickOption<T extends string = string> {
  value: T
  label: string
  /** Una línea debajo: «Pediatra», «Ya está apuntado»… */
  sub?: string
  /** Título del grupo; las opciones seguidas con el mismo grupo van juntas. */
  group?: string
  disabled?: boolean
}

/** El campo: la etiqueta encima y una línea con lo elegido (o qué falta) que abre la hoja. */
export function PickField({ label, value, sub, placeholder, onOpen, hint }: { label: string; value?: string | null; sub?: string | null; placeholder: string; onOpen: () => void; hint?: ReactNode }) {
  const id = useId()
  return (
    <div className="field">
      <span className="field__label" id={id}>
        {label}
      </span>
      <button type="button" className={`pick ${value ? '' : 'is-empty'}`} aria-haspopup="dialog" aria-labelledby={`${id} ${id}-v`} onClick={onOpen}>
        <span className="pick__main" id={`${id}-v`}>
          <span className="pick__value">{value || placeholder}</span>
          {value && sub && <span className="pick__sub">{sub}</span>}
        </span>
        <Icon name="chevron_right" size="md" className="pick__caret" />
      </button>
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  )
}

/** Una fila dentro de los pliegues (`Folds`) que abre una hoja en vez de desplegarse. */
export function PickRow({ title, summary, onOpen }: { title: string; summary?: string; onOpen: () => void }) {
  return (
    <div className="fold">
      <button type="button" className="fold__head" aria-haspopup="dialog" onClick={onOpen}>
        <span>{title}</span>
        <span className="fold__end">
          <span className="fold__summary">{summary || 'Añadir'}</span>
          <Icon name="chevron_right" size="sm" />
        </span>
      </button>
    </div>
  )
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * La hoja con las opciones. Con `multiple`, cada toque marca o desmarca y se cierra con «Listo»; si no,
 * elegir cierra. Con más de 8 opciones aparece un buscador. `before` y `after` van encima y debajo de
 * la lista (un campo para añadir, «Otro sitio», «Guardar uno nuevo»…).
 */
export function OptionSheet<T extends string>({
  open,
  onClose,
  title,
  options,
  value,
  onChange,
  multiple = false,
  before,
  after,
  empty,
}: {
  open: boolean
  onClose: () => void
  title: string
  options: PickOption<T>[]
  value: T | T[] | null
  onChange: (v: T) => void
  multiple?: boolean
  before?: ReactNode
  after?: ReactNode
  empty?: ReactNode
}) {
  const [q, setQ] = useState('')
  const selected = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v)
  const shown = q.trim() ? options.filter((o) => fold(`${o.label} ${o.sub ?? ''}`).includes(fold(q.trim()))) : options
  const groups: { title?: string; items: PickOption<T>[] }[] = []
  for (const o of shown) {
    const last = groups[groups.length - 1]
    if (last && last.title === o.group) last.items.push(o)
    else groups.push({ title: o.group, items: [o] })
  }
  const close = () => {
    setQ('')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={close}
      title={title}
      footer={
        multiple ? (
          <button type="button" className="btn btn--primary btn--block" onClick={close}>
            Listo
          </button>
        ) : undefined
      }
    >
      {options.length > 8 && (
        <label className="search-field picker__search">
          <Icon name="search" size="md" />
          <input className="search-field__input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label={`Buscar en ${title.toLowerCase()}`} />
        </label>
      )}
      {before}
      {groups.map((g, i) => (
        <div key={`${g.title ?? ''}-${i}`} className="picker__group" role={multiple ? 'group' : 'radiogroup'} aria-label={g.title ?? title}>
          {g.title && <h3 className="picker__title">{g.title}</h3>}
          <div className="picker__list">
            {g.items.map((o) => {
              const on = selected(o.value)
              return (
                <button
                  key={o.value}
                  type="button"
                  role={multiple ? 'checkbox' : 'radio'}
                  aria-checked={on}
                  disabled={o.disabled}
                  className={`picker__opt ${on ? 'is-on' : ''}`}
                  onClick={() => {
                    onChange(o.value)
                    if (!multiple) close()
                  }}
                >
                  <span className="picker__main">
                    <span className="picker__label">{o.label}</span>
                    {o.sub && <span className="picker__sub">{o.sub}</span>}
                  </span>
                  <span className={`picker__mark ${multiple ? 'is-box' : ''}`} aria-hidden>
                    {on && <Icon name="check" size="sm" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {shown.length === 0 && (q.trim() ? <p className="picker__none">Sin resultados para «{q.trim()}».</p> : empty)}
      {after}
    </Sheet>
  )
}

/** Una fila de acción al final de la hoja: «Otro sitio», «Guardar uno nuevo»… */
export function PickerAction({ icon, label, sub, onClick }: { icon: ReactNode; label: string; sub?: string; onClick: () => void }) {
  return (
    <button type="button" className="picker__action" onClick={onClick}>
      <span className="picker__action-icon" aria-hidden>
        {icon}
      </span>
      <span className="picker__main">
        <span className="picker__label">{label}</span>
        {sub && <span className="picker__sub">{sub}</span>}
      </span>
    </button>
  )
}
