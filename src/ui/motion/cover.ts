import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'
import { sheetMotion } from './sheetDrag'

/**
 * Una cubierta (encargo 002, D84; inventario M8): lo inmersivo a pantalla completa con su propia barra (recortar una
 * foto, recortar un vídeo). Sube desde abajo con `--spring-wide` al abrirse y baja con `--spring-normal` al cerrarse
 * con su cruz, con atrás o al terminar; no se arrastra con el dedo (solo el visor, que tiene su propio gesto).
 * Devuelve `leave(then)`: baja y después llama a `then`, que es quien la quita. Mientras baja no responde a nada
 * (`inert`) y un segundo `leave` no hace nada.
 */
export function useCover(ref: RefObject<HTMLElement | null>): (then: () => void) => void {
  useLayoutEffect(() => {
    if (ref.current) coverMotion(ref.current).open()
  }, [ref])
  const leaving = useRef(false)
  return useCallback(
    (then: () => void) => {
      const el = ref.current
      if (!el || leaving.current) return
      leaving.current = true
      el.inert = true
      void coverMotion(el)
        .close()
        .then(() => then())
    },
    [ref],
  )
}

/** El movimiento de una cubierta: sube con el muelle amplio y baja con el normal. */
export function coverMotion(el: HTMLElement) {
  return sheetMotion(el, { wide: true, closeSpring: '--spring-normal' })
}
