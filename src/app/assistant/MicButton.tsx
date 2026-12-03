import { Icon } from '../../ui/icons/Icon'
import type { DictationState } from './useDictation'

/**
 * El micrófono dentro del campo (006 P5, A · En el campo; diseno.md §9–§12): un botón de icono de M3 al final del
 * campo. `mic` en contorno; escuchando, relleno sobre un círculo `--action` con su aro que late, y «Parar el dictado»;
 * sin permiso, `mic_off`. Sin dictado en el móvil (`unsupported`) o sin el idioma, no hay botón.
 */
export function MicButton({ state, onStart, onStop }: { state: DictationState; onStart(): void; onStop(): void }) {
  if (state === 'unsupported' || state === 'no_language') return null
  const listening = state === 'listening'
  const denied = state === 'no_permission'
  return (
    <button
      type="button"
      className="chat-mic"
      aria-pressed={listening}
      aria-label={listening ? 'Parar el dictado' : denied ? 'Dictar (sin permiso del micrófono)' : 'Dictar'}
      onClick={listening ? onStop : onStart}
    >
      <Icon name={denied ? 'mic_off' : 'mic'} size="md" filled={listening} />
    </button>
  )
}
