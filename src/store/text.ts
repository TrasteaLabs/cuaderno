/** Minúsculas y sin acentos, para buscar sin que importen tildes ni mayúsculas. */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Recoge todos los textos de un objeto JSON (para indexar en la búsqueda). */
export function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    // Se omiten ids y fechas: no aportan a la búsqueda.
    if (!/^[0-9a-f-]{36}$/.test(value) && !/^\d{4}-\d{2}-\d{2}/.test(value)) out.push(value)
  } else if (Array.isArray(value)) {
    for (const v of value) collectStrings(v, out)
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectStrings(v, out)
  }
  return out
}
