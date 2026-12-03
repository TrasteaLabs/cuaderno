import type { Tool } from '.'

/**
 * `open_pediatrician` (006 P6, H16, D95): «prepárame lo del pediatra». No mira nada ni redacta nada: pide a la app la
 * fila que lleva a `/pediatra` (la tarjeta `{ kind: 'pediatrician' }`), donde el resumen lo calcula la app y funciona
 * también con el asistente apagado. Al modelo solo le vuelve «Fila enseñada», sin ninguna cifra, así que no puede
 * redactar el resumen. Su origen es el cuaderno (lo que se abre es lo apuntado), así que la respuesta no se guarda
 * como duda.
 */
export const openPediatricianTool: Tool = {
  def: {
    name: 'open_pediatrician',
    description:
      'Enseña a la familia una fila que abre «Para el pediatra», el resumen que hace la app antes de una cita (medidas, vacunas, sueño, alimentos nuevos y dudas marcadas). Úsala cuando pidan preparar lo del pediatra o un resumen para la consulta. Tú no lo redactas ni das sus cifras: di en una frase que lo tienen preparado.',
    parameters: { type: 'object', properties: {} },
  },
  async run() {
    return { content: { result: 'Fila enseñada' }, cards: [{ kind: 'pediatrician' }], origin: { kind: 'notebook' }, status: 'Preparando lo del pediatra' }
  },
}
