import { useState } from 'react'
import { useScreenSwipe, type SwipeDir } from './router'

/**
 * Pestañas que se cambian deslizando a los lados (SU-09, AN-06), como las páginas de un cuaderno: el
 * contenido nuevo entra por el lado hacia el que se desliza, también al tocar la pestaña. `cls` va en
 * el contenedor del contenido (con `key` de la pestaña) y `select` sustituye a cambiarla a mano.
 */
export function useTabSwipe<T extends string>(tabs: readonly T[], tab: T, setTab: (t: T) => void, enabled = true) {
  const [dir, setDir] = useState<SwipeDir | null>(null)
  const i = tabs.indexOf(tab)
  const select = (t: T) => {
    const j = tabs.indexOf(t)
    if (j === i) return
    setDir(j > i ? 'next' : 'prev')
    setTab(t)
  }
  useScreenSwipe(
    enabled
      ? {
          inPlace: true,
          prev: i > 0 ? () => select(tabs[i - 1]) : undefined,
          next: i < tabs.length - 1 ? () => select(tabs[i + 1]) : undefined,
        }
      : null,
  )
  return { cls: dir ? `pane pane--from-${dir}` : 'pane', select }
}
