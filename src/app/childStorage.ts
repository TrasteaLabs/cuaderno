import { useMemo } from 'react'
import { useChild, useSiblings } from './child'

/**
 * Lo que este móvil recuerda en `localStorage` de un niño (017): el Diario como se dejó, la forma de preparar un
 * alimento, la luz de la escena y dónde se estaba. Cada niño, con su id detrás de la clave (`cuaderno.diario.<id>`).
 * Como en `childMeta.ts`, el primer niño lee la clave vieja (sin id) mientras no tenga la suya, y la vieja no se
 * borra. Sin almacenamiento (modo privado, lleno), quien llama decide: estas funciones no capturan.
 */
export interface ChildSlot {
  id: string
  /** Si es el primero creado: el único que hereda la clave de antes de haber hermanos. */
  first: boolean
}

export const childItemKey = (key: string, childId: string) => `${key}.${childId}`

export function readChildItem(key: string, child: ChildSlot): string | null {
  const own = localStorage.getItem(childItemKey(key, child.id))
  if (own !== null) return own
  return child.first ? localStorage.getItem(key) : null
}

export function writeChildItem(key: string, child: ChildSlot, value: string): void {
  localStorage.setItem(childItemKey(key, child.id), value)
}

/** El niño abierto, para estas claves. Sin hermanos conocidos (tests, el alta), es el primero. */
export function useChildSlot(): ChildSlot {
  const id = useChild().id
  const [oldest] = useSiblings().children
  const first = !oldest || oldest.id === id
  return useMemo(() => ({ id, first }), [id, first])
}
