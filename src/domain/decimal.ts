/** «3,45» → 3.45; vacío o inválido → null. */
export function parseDecimal(s: string): number | null {
  const n = Number(s.trim().replace(',', '.'))
  return s.trim() === '' || !isFinite(n) ? null : n
}
