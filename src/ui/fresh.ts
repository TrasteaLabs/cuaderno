import { useEffect, useRef, useState } from 'react'
import { useScreenActive } from '../app/router'

const NONE: ReadonlySet<string> = new Set()
/** Lo recién apuntado deja de serlo cuando ya ha terminado de dibujarse. */
const FRESH_MS = 2000

/**
 * Lo recién apuntado (D64): las claves que aparecen mientras la pantalla sigue montada, en cuanto
 * vuelve a verse (al cerrar el formulario que las ha creado). Lo que ya estaba al abrirla, o al cambiar
 * de `scope` (de día a noche, de un día a otro), no cuenta: solo se anima lo que acaba de pasar.
 * `keys` es null mientras los datos no han llegado.
 */
export function useFresh(keys: readonly string[] | null, scope = ''): ReadonlySet<string> {
  const active = useScreenActive()
  const known = useRef<{ scope: string; keys: Set<string> } | null>(null)
  const [fresh, setFresh] = useState(NONE)
  const sig = keys?.join('|')
  useEffect(() => {
    if (!keys) return
    const k = known.current
    if (!k || k.scope !== scope) {
      known.current = { scope, keys: new Set(keys) }
      setFresh(NONE)
      return
    }
    if (!active) return
    const added = keys.filter((x) => !k.keys.has(x))
    if (!added.length) return
    for (const x of added) k.keys.add(x)
    setFresh(new Set(added))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig resume keys, que es una lista nueva en cada render
  }, [sig, scope, active])
  useEffect(() => {
    if (!fresh.size) return
    const t = window.setTimeout(() => setFresh(NONE), FRESH_MS)
    return () => window.clearTimeout(t)
  }, [fresh])
  return fresh
}
