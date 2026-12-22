import { useLayoutEffect, useRef } from 'react'

/** En una fila de opciones que se desliza, la elegida queda a la vista al entrar y al cambiar (028), sin mover la pantalla. */
export function useChosenInView<T extends HTMLElement>(chosen: unknown) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const row = ref.current
    const chip = row?.querySelector<HTMLElement>('[aria-checked="true"], [aria-pressed="true"], [aria-selected="true"]')
    if (!row || !chip) return
    const a = row.getBoundingClientRect()
    const b = chip.getBoundingClientRect()
    row.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2)
  }, [chosen])
  return ref
}
