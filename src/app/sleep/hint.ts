/**
 * El gesto de la flecha de «Ahora» en Sueño de hoy (pedido de la familia, 25/10/2026): enseña que deslizando
 * hacia abajo se pasa de «Ahora» al día y vuelta. Cuando ya se ha pasado al día deslizando tres veces, se sabe y
 * deja de hacerse para siempre: lo que se mueve solo cansa a la décima (D64). Solo de este móvil, no viaja. Es de quien
 * usa el móvil, no de un niño (017): el gesto se aprende una vez, con hermanos también.
 */
const KEY = 'cuaderno.sueno.gesto'
const ENOUGH = 3

function used(): number {
  try {
    const n = Number(localStorage.getItem(KEY))
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

/** Si la flecha aún hace el gesto. */
export function sleepHintPending(): boolean {
  return used() < ENOUGH
}

/** Se ha pasado de «Ahora» al día deslizando (tocar la flecha no cuenta). */
export function countSleepSwipe(): void {
  const n = used()
  if (n >= ENOUGH) return
  try {
    localStorage.setItem(KEY, String(n + 1))
  } catch {
    /* sin almacenamiento: la flecha seguirá haciendo el gesto al entrar */
  }
}
