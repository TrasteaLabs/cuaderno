import { reducedMotion } from './presence'

/**
 * Los tokens de movimiento de `tokens.css`, leídos desde JS (D61, D63). Así lo que se anima con
 * Web Animations o espera a que algo termine usa los mismos valores que el CSS, y con «menos
 * animaciones» también le llegan a 0. Ningún tiempo de una animación se escribe a mano en JS.
 * Los muelles (D83) se leen con `tokenSpring`, que vive con ellos en `motion/spring.ts`.
 */

export { tokenSpring } from './motion/spring'

/** Un token de duración de `tokens.css`, en milisegundos (0 con «menos animaciones»). */
export function tokenMs(name: string): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const n = parseFloat(v)
  if (!Number.isFinite(n)) return 0
  return v.endsWith('ms') ? n : n * 1000
}

/** Una curva de `tokens.css`, para Web Animations. */
export function tokenEase(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'ease-out'
}

/**
 * Un fundido de entrada corto (--dur-reduced, 150 ms): para cambiar de pestaña o de sección (D83: lo que no sube ni
 * se arrastra, se funde). Sin Web Animations (jsdom), nada.
 */
export function fadeIn(el: HTMLElement): void {
  if (typeof el.animate !== 'function') return
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs('--dur-reduced'), easing: tokenEase('--ease-standard') })
}

/**
 * Cambiar de pestaña (encargo 002, M4): el *fade through* de Material 3. La que entra aparece creciendo de 0,92 a 1 en
 * `--dur` (300 ms) con la curva estándar. La que sale no se puede apagar: `<Activity>` la oculta en el mismo pintado
 * (D63, para no repintar el Diario), así que el hueco del primer 35 % lo cubre la nueva al empezar transparente. Con
 * «menos animaciones», solo el fundido de `--dur-reduced`.
 */
export function fadeThrough(el: HTMLElement): void {
  if (typeof el.animate !== 'function') return
  if (reducedMotion()) return fadeIn(el)
  // La opacidad con la que frena al final (empieza rápida: la pestaña de antes ya no está y no debe quedar un hueco) y
  // el tamaño con la estándar (revisión de diseño de P3).
  const duration = tokenMs('--dur')
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: tokenEase('--ease-enter') })
  el.animate([{ transform: 'scale(0.92)' }, { transform: 'none' }], { duration, easing: tokenEase('--ease-standard') })
}
