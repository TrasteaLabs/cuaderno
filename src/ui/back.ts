import { useEffect, useLayoutEffect, useRef } from 'react'

/** Lo que hace «atrás» con lo abierto. `false`: no se ha cerrado (pregunta antes, o está a mitad de algo). */
type OnBack = () => void | boolean

/** Lo que va por encima de las pantallas (una hoja, un diálogo, el visor): `unsaved` dice si tiene algo sin guardar. */
interface Cover {
  unsaved?: () => boolean
}

interface Handler {
  run: OnBack
  cover?: Cover
  mounted: boolean
}

/**
 * Botón «atrás» de Android. Los diálogos y menús abiertos se registran aquí y se cierran
 * antes de navegar hacia atrás. El último en abrirse es el primero en cerrarse.
 */
const handlers: Handler[] = []

/** Lo saca de la lista antes de cerrarlo (otro atrás seguido va a lo de debajo) y, si no se ha cerrado, vuelve a su sitio. */
function runHandler(h: Handler) {
  const at = handlers.indexOf(h)
  handlers.splice(at, 1)
  if (h.run() === false && h.mounted) handlers.splice(at, 0, h)
}

/** Intenta cerrar lo último abierto. Devuelve true si había algo que cerrar. */
export function handleBack(): boolean {
  const last = handlers.at(-1)
  if (!last) return false
  runHandler(last)
  return true
}

/** Si hay algo abierto que se cerraría (o preguntaría) antes de navegar hacia atrás. */
export function hasBackHandlers(): boolean {
  return handlers.length > 0
}

/** Cierra lo que tapa las pantallas, para que se vea la que se va a abrir (al tocar un aviso). */
export function closeCovers() {
  for (const h of handlers.filter((x) => x.cover).reverse()) runHandler(h)
}

export function useBackHandler(active: boolean, onBack: OnBack, cover?: Cover) {
  const ref = useRef({ onBack, cover })
  useLayoutEffect(() => {
    ref.current = { onBack, cover }
  })
  const covers = !!cover
  useEffect(() => {
    if (!active) return
    const h: Handler = { run: () => ref.current.onBack(), cover: covers ? { unsaved: () => ref.current.cover?.unsaved?.() ?? false } : undefined, mounted: true }
    handlers.push(h)
    return () => {
      h.mounted = false
      const i = handlers.lastIndexOf(h)
      if (i >= 0) handlers.splice(i, 1)
    }
  }, [active, covers])
}

/** Los formularios con cambios sin guardar, también los que han quedado debajo de otra pantalla. */
let unsavedForms = 0

export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    unsavedForms++
    return () => void unsavedForms--
  }, [dirty])
}

/** Si algo de lo que tapa las pantallas tiene cambios sin guardar; con `everything`, también los formularios. */
export function hasUnsaved(everything: boolean): boolean {
  return (everything && unsavedForms > 0) || handlers.some((h) => h.cover?.unsaved?.())
}
