import type { JSX } from 'react'
import { ICON_CODEPOINTS } from './codepoints.gen'
import type { IconName } from './names'
import './icons.css'

export type IconSize = 'sm' | 'md' | 'lg' | 'xl'

/**
 * Un icono de Material Symbols Rounded (encargo 001, P2). Decorativo por defecto (`aria-hidden`); con `label`, una
 * imagen con nombre. El glifo es su codepoint y lo pinta `::before` desde `data-glyph` (icons.css): así no entra en
 * el texto de la página (copiar, buscar, el lector de pantalla), y el nombre queda en `data-icon` para los tests.
 */
export function Icon(props: { name: IconName; filled?: boolean; size?: IconSize; label?: string; className?: string }): JSX.Element {
  const { name, filled, size, label, className } = props
  const cls = ['icon', filled && 'icon--filled', size && `icon--${size}`, className].filter(Boolean).join(' ')
  const glyph = String.fromCodePoint(ICON_CODEPOINTS[name])
  return label ? (
    <span className={cls} role="img" aria-label={label} data-icon={name} data-glyph={glyph} />
  ) : (
    <span className={cls} aria-hidden="true" data-icon={name} data-glyph={glyph} />
  )
}
