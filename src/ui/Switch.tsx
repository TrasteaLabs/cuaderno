import { useId } from 'react'
import { haptic } from '../native/haptics'

/**
 * Interruptor de Cristal (plan, «Hoy, el expediente y el sueño»): una fila entera que se toca, con su etiqueta, su detalle
 * y, a la derecha, un carril con su marca. No es el interruptor del iPhone (cristal.md, «evita»): el carril es
 * bajo y la marca va dentro, como en Material 3, con la luz de la casa. Es un `<button role="switch">` nativo,
 * así que Intro y Espacio lo activan sin código propio. Quien lo usa lo pone dentro de su `<li>`.
 */
export function Switch({ checked, onChange, label, detail }: { checked: boolean; onChange: (v: boolean) => void; label: string; detail?: string }) {
  const id = useId()
  return (
    <button type="button" className="switch-row" role="switch" aria-checked={checked} aria-labelledby={`${id}-l`} aria-describedby={detail ? `${id}-d` : undefined} onClick={() => {
        haptic()
        onChange(!checked)
      }}>
      <span className="switch-row__main">
        <span className="switch-row__label" id={`${id}-l`}>{label}</span>
        {detail && (
          <span className="switch-row__detail" id={`${id}-d`}>
            {detail}
          </span>
        )}
      </span>
      <span className="switch__track" aria-hidden="true">
        <span className="switch__thumb" />
      </span>
    </button>
  )
}
