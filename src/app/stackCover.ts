/**
 * Qué queda tapado en la pila (encargo 014, «Movimiento limpio»; D101). Una pantalla entera (o una cubierta) en su sitio
 * es opaca: lo que tiene debajo no se ve. Se oculta del todo (`visibility: hidden`) para que no asome en el hueco del eje
 * X, cuando la de encima se apaga antes de que aparezca la nueva (`screenMotion.ts`), y para no pintarlo.
 *
 * Cuenta todo lo que se ve, también lo que sale de la pila: lo que se va no tapa (deja ver lo de debajo mientras sale),
 * y la de arriba del todo tampoco (está entrando o saliendo). Lo que tapa es la primera pantalla entera, quieta, por
 * debajo de la de arriba.
 */
export type CoverLayer = { index: number; opaque: boolean; leaving: boolean }

/** El índice de la pantalla que tapa todo lo de debajo (pestaña incluida); -1 si no hay ninguna y la pestaña se ve. */
export function coverIndex(layers: readonly CoverLayer[]): number {
  if (!layers.length) return -1
  const top = Math.max(...layers.map((l) => l.index))
  // La última de la pila, si ocupa el sitio de una que aún sale, está entrando: no tapa, aunque lo que sale quede por
  // encima. Dos atrás seguidos y abrir otra mientras salen dejaba la de debajo oculta y la nueva entrando sobre nada
  // (revisión del 014).
  const staying = layers.filter((l) => !l.leaving)
  const last = staying.length ? Math.max(...staying.map((l) => l.index)) : -1
  const entering = layers.some((l) => l.leaving && l.index === last) ? last : -1
  for (let i = top - 1; i >= 0; i--) if (i !== entering && layers.some((l) => l.index === i && l.opaque && !l.leaving)) return i
  return -1
}
