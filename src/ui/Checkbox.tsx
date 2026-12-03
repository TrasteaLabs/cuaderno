import { haptic } from '../native/haptics'
import { Icon } from './icons/Icon'

/**
 * La casilla de M3 (006 P3; diseno.md del 006, §2): 18 px de dibujo en una diana de 48 (`--tap`). Vacía, con borde
 * `--ink-2`; marcada, rellena de `--action` con `check` en `--on-action` (lo elegido va en tinta). Es un
 * `<button role="checkbox">` nativo, así que Intro y Espacio la activan sin código propio. Su nombre lo pone quien la
 * usa («Apuntar Sueño: Siesta · 2 h»): una casilla sola no se explica.
 */
export function Checkbox({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      className="checkbox"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (disabled) return
        haptic()
        onChange(!checked)
      }}
    >
      <span className="checkbox__box" aria-hidden="true">
        <Icon name="check" size="sm" />
      </span>
    </button>
  )
}
