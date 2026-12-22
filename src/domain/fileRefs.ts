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
 * en las listas desaparece, en un campo suelto queda a null y lo guardado con su id (el pie de una foto) se va con él.
 * Devuelve el mismo objeto si no lo usaba.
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
        if (k === from) {
          changed = true
          if (to) out[to] = walk(x)
          continue
        }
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

/**
 * Los archivos de la lista `before` que en `after` son otro (un vídeo aligerado, una foto recortada): el que ocupa su
 * sitio, o el único nuevo si solo falta uno. Lo que no se sabe emparejar no sale.
 */
export function swapsIn(before: string[], after: string[], gone: (id: string) => boolean = () => true, fresh: (id: string) => boolean = () => true): [string, string][] {
  const left = before.filter((id) => !after.includes(id) && gone(id))
  const added = after.filter((id) => !before.includes(id) && fresh(id))
  if (before.length === after.length) return before.flatMap((id, i) => (left.includes(id) && added.includes(after[i]) ? [[id, after[i]] as [string, string]] : []))
  return left.length === 1 && added.length === 1 ? [[left[0], added[0]]] : []
}

/**
 * Lo mismo en todo un registro: `incoming` usa archivos ya borrados (`gone`) y `local`, en el mismo sitio, los que los
 * sustituyen (`fresh`).
 */
export function swapsBetween(incoming: unknown, local: unknown, gone: (id: string) => boolean, fresh: (id: string) => boolean, out = new Map<string, string>()): Map<string, string> {
  if (typeof incoming === 'string' && typeof local === 'string') {
    if (incoming !== local && gone(incoming) && fresh(local)) out.set(incoming, local)
  } else if (Array.isArray(incoming) && Array.isArray(local)) {
    const texts = (v: unknown[]) => v.filter((x): x is string => typeof x === 'string')
    for (const [from, to] of swapsIn(texts(incoming), texts(local), gone, fresh)) out.set(from, to)
    if (incoming.length === local.length) incoming.forEach((v, i) => typeof v !== 'string' && swapsBetween(v, local[i], gone, fresh, out))
  } else if (incoming && local && typeof incoming === 'object' && typeof local === 'object' && !Array.isArray(incoming) && !Array.isArray(local)) {
    for (const [k, v] of Object.entries(incoming)) swapsBetween(v, (local as Record<string, unknown>)[k], gone, fresh, out)
  }
  return out
}
