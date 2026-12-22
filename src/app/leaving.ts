import { useBackHandler, useUnsaved } from '../ui/back'
import { useFeedback } from '../ui/feedback'
import { useNav } from './router'

/** La pregunta antes de perder lo escrito. */
export const DISCARD = { title: '¿Descartar los cambios?', confirm: 'Descartar', cancel: 'Seguir editando', danger: true }

/** Evita perder lo escrito por un «atrás» accidental: con cambios (`dirty`), pregunta antes de cerrar la pantalla. */
export function useAskBeforeLeaving(dirty: boolean, active = true) {
  const nav = useNav()
  const { confirm } = useFeedback()
  useUnsaved(dirty)
  useBackHandler(dirty && active, () => {
    void confirm(DISCARD).then((ok) => ok && nav.back())
    return false
  })
}
