/**
 * Dónde se usa cada archivo (Almacenamiento, U2-04). Los registros guardan los archivos por su id en
 * sitios distintos (`files`, `coverFileId`, `photoFileId`, `audioFileId`, las páginas de un álbum…),
 * así que se recorre `data` entero buscando los ids conocidos.
 */

/** Ids de `known` que aparecen en cualquier sitio de `data`. */
export function fileRefsIn(data: unknown, known: Set<string>, out = new Set<string>()): Set<string> {
  if (typeof data === 'string') {
    if (known.has(data)) out.add(data)
  } else if (Array.isArray(data)) {
    for (const v of data) fileRefsIn(v, known, out)
  } else if (data && typeof data === 'object') {
    for (const v of Object.values(data)) fileRefsIn(v, known, out)
  }
  return out
}

/**
 * Cambia un archivo por otro en `data` (un vídeo reducido, una foto recortada) o lo quita (`to` null):
 * en las listas desaparece y en un campo suelto queda a null. Devuelve el mismo objeto si no lo usaba.
 */
export function replaceFileRef<T>(data: T, from: string, to: string | null): T {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      let changed = false
      const out: unknown[] = []
      for (const x of v) {
        if (x === from) {
          changed = true
          if (to) out.push(to)
          continue
        }
        const y = walk(x)
        if (y !== x) changed = true
        out.push(y)
      }
      return changed ? out : v
    }
    if (v && typeof v === 'object') {
      let changed = false
      const out: Record<string, unknown> = {}
      for (const [k, x] of Object.entries(v)) {
        const y = x === from ? to : walk(x)
        if (y !== x) changed = true
        out[k] = y
      }
      return changed ? out : v
    }
    return v
  }
  return walk(data) as T
}
