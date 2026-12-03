/**
 * Los ajustes de la voz del asistente (006, plan.md › «El dictado con servidor»).
 *
 * El dictado con servidor (el reconocedor del sistema que manda el audio a Google o a Apple) está planificado y
 * **apagado** hasta que quien mantiene la app lo apruebe (spec › condición previa, H14). Con `false`: Ajustes › Asistente no pinta su
 * interruptor y el dictado solo arranca dentro del móvil. Encenderlo es un paquete aparte, no cambiar esta línea.
 */
export const SERVER_DICTATION_APPROVED = false

/** Si Ajustes › Asistente pinta el interruptor «Dictar aunque el móvil no tenga el idioma». */
export function serverDictationSwitch(): boolean {
  return SERVER_DICTATION_APPROVED
}

/** Las opciones con que arranca el dictado: siempre dentro del móvil; pedir el de servidor sin aprobación es un error. */
export function dictationOptions(opts: { server?: boolean } = {}): { onDevice: boolean } {
  if (opts.server && !SERVER_DICTATION_APPROVED) throw new Error('El dictado con servidor no está aprobado')
  return { onDevice: !opts.server }
}
