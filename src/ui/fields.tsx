import { Icon } from './icons/Icon'
import { formatFieldDate } from '../domain/dates'
import { useId, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type TextareaHTMLAttributes } from 'react'

/** Campos de formulario. Todos con etiqueta visible y zona táctil de 48 px. */

export function Field({ label, hint, error, children, htmlFor }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="field">
      {label && (
        <label className="field__label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {hint && !error && (
        <span className="field__hint" id={htmlFor && `${htmlFor}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field__error" id={htmlFor && `${htmlFor}-error`}>
          {error}
        </span>
      )}
    </div>
  )
}

/** Lo que describe a un campo para el lector de pantalla: su pista o su error (los de `Field`) y lo de fuera que se pase. */
function descriptionIds(id: string, hint?: ReactNode, error?: ReactNode, extra?: string): string | undefined {
  return [error ? `${id}-error` : hint ? `${id}-hint` : null, extra].filter(Boolean).join(' ') || undefined
}

export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  ...rest
}: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; value: string; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={descriptionIds(id, hint, error)} aria-invalid={error ? true : undefined} {...rest} />
    </Field>
  )
}

export function TextArea({
  label,
  hint,
  value,
  onChange,
  ...rest
}: { label?: ReactNode; hint?: ReactNode; value: string; onChange: (v: string) => void } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <textarea id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={descriptionIds(id, hint)} {...rest} />
    </Field>
  )
}

/**
 * Fecha y hora (014): un campo de la casa que dice lo elegido en palabras («Hoy, 29 nov», «13:57») y, al tocarlo, abre
 * el selector del sistema (en Android, el calendario de Material; nada de ruedas). Debajo va el campo nativo,
 * transparente y del tamaño del campo: recibe el toque, el foco y la etiqueta, y el lector de pantalla lo lee como
 * siempre. Con ratón, `showPicker()`, porque en el PC el campo nativo solo abre el calendario desde su icono.
 */
function PickerField({ id, type, value, empty, text, icon, inputProps }: { id: string; type: 'date' | 'time'; value: string; empty: string; text: string; icon: 'calendar_today' | 'schedule'; inputProps: InputHTMLAttributes<HTMLInputElement> }) {
  return (
    <div className="when-field" data-empty={!value}>
      <span className="when-field__text" aria-hidden="true">
        {value ? text : empty}
      </span>
      <Icon name={icon} size="md" className="when-field__icon" />
      <input
        id={id}
        type={type}
        className="when-field__input"
        value={value}
        onClick={(e) => {
          const el = e.currentTarget
          if (!el.showPicker || !window.matchMedia?.('(pointer: fine)').matches) return
          e.preventDefault()
          try {
            el.showPicker()
          } catch {
            // Ya abierto, o el navegador no lo deja: se queda el campo nativo tal cual.
          }
        }}
        {...inputProps}
      />
    </div>
  )
}

export function DateField({ label, value, onChange, max, min, hint, required }: { label: ReactNode; value: string; onChange: (v: string) => void; max?: string; min?: string; hint?: ReactNode; required?: boolean }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <PickerField
        id={id}
        type="date"
        value={value}
        empty="Elegir fecha"
        text={value ? formatFieldDate(value) : ''}
        icon="calendar_today"
        inputProps={{ max, min, required, 'aria-describedby': descriptionIds(id, hint), onChange: (e) => onChange(e.target.value) }}
      />
    </Field>
  )
}

export function TimeField({ label, value, onChange }: { label: ReactNode; value: string; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <Field label={label} htmlFor={id}>
      <PickerField id={id} type="time" value={value} empty="Elegir" text={value} icon="schedule" inputProps={{ onChange: (e) => onChange(e.target.value) }} />
    </Field>
  )
}

/** Número con unidad. Acepta coma decimal. Devuelve el texto tal cual (se convierte al guardar). */
export function NumberField({
  label,
  value,
  onChange,
  unit,
  placeholder,
  hint,
  autoFocus,
  describedBy,
}: {
  label: ReactNode
  value: string
  onChange: (v: string) => void
  unit: string
  placeholder?: string
  hint?: ReactNode
  /** Con el teclado ya abierto. */
  autoFocus?: boolean
  /** El id de un aviso de fuera del campo que lo explica (la cifra que parece mal escrita). */
  describedBy?: string
}) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="input-unit">
        <input id={id} className="input" inputMode="decimal" value={value} placeholder={placeholder} autoFocus={autoFocus} aria-describedby={descriptionIds(id, hint, undefined, describedBy)} onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ''))} />
        <span className="input-unit__unit">{unit}</span>
      </div>
    </Field>
  )
}

export { parseDecimal } from '../domain/decimal'

/** 3.45 → «3,45» */
export function formatDecimal(n: number | null | undefined, decimals = 2): string {
  if (n == null) return ''
  return n.toLocaleString('es-ES', { maximumFractionDigits: decimals, useGrouping: false })
}

/** Elección única con chips (pocas opciones, todas visibles). */
export function ChoiceChips<T extends string | number>({
  label,
  ariaLabel,
  options,
  value,
  onChange,
  allowNone = false,
}: {
  label?: ReactNode
  /** El nombre del grupo para el lector de pantalla cuando no lleva `label` (lo dice ya el título de su sección). */
  ariaLabel?: string
  options: { value: T; label: ReactNode }[]
  value: T | null
  onChange: (v: T | null) => void
  allowNone?: boolean
}) {
  const id = useId()
  // Como un grupo de radio (ARIA): se entra con el tabulador por la elegida (o la primera) y se cambia con las flechas.
  const checked = options.findIndex((o) => o.value === value)
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const j = (i + step + options.length) % options.length
    onChange(options[j].value)
    ;(e.currentTarget.parentElement?.children[j] as HTMLElement | undefined)?.focus()
  }
  return (
    <div className="field" role="radiogroup" aria-labelledby={label ? id : undefined} aria-label={label ? undefined : ariaLabel}>
      {label && (
        <span className="field__label" id={id}>
          {label}
        </span>
      )}
      <div className="chips">
        {options.map((o, i) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            className="chip"
            aria-checked={value === o.value}
            tabIndex={i === Math.max(checked, 0) ? 0 : -1}
            onKeyDown={(e) => onKeyDown(e, i)}
            onClick={() => onChange(value === o.value && allowNone ? null : o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Pliegue de un formulario: más campos sin alargarlo de entrada. */
export function Fold({ title, summary, children, open: initial = false }: { title: string; summary?: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial)
  const id = useId()
  return (
    <div className="fold">
      <button type="button" className="fold__head" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span>{title}</span>
        <span className="fold__end">
          <span className="fold__summary">{open ? 'Ocultar' : summary || 'Añadir'}</span>
          <Icon name="expand_more" size="sm" className={open ? 'icon--turned' : undefined} />
        </span>
      </button>
      {open && (
        <div className="fold__body" id={id} role="region" aria-label={title}>
          {children}
        </div>
      )}
    </div>
  )
}

/** Pliegues seguidos, sobre una superficie: lo opcional de un formulario. */
export function Folds({ children }: { children: ReactNode }) {
  return <div className="folds">{children}</div>
}
