import type { Tool } from '.'

/**
 * Las dos herramientas que no miran nada ni escriben nada: piden algo a la app.
 * - `show_ficha_card`: la app enseña la tarjeta local de la Ficha (`ask` emite `ficha`); al modelo le vuelve
 *   «Tarjeta enseñada», nunca el número (H28).
 * - `propose_fact`: la app propone a la familia apuntar un hecho (`ask` emite `fact`); no se guarda nada hasta que
 *   la familia lo acepte, y eso lo hace `writes.ts` (P4).
 */

export const FACT_MAX = 140

export const fichaCardTool: Tool = {
  def: {
    name: 'show_ficha_card',
    description:
      'Enseña a la familia, en una tarjeta de la app, los números de su Ficha: field ids (NUHSA, DNI, tarjeta sanitaria, Seguridad Social) o insurance (la póliza del seguro). Tú nunca ves el número: no lo escribas ni lo inventes.',
    parameters: { type: 'object', properties: { field: { type: 'string', enum: ['ids', 'insurance'] } }, required: ['field'] },
  },
  async run() {
    return { content: { result: 'Tarjeta enseñada' }, origin: { kind: 'notebook' }, status: 'Abriendo la Ficha' }
  },
}

export const proposeFactTool: Tool = {
  def: {
    name: 'propose_fact',
    description: `Propone a la familia apuntar algo que conviene recordar de ellos en las próximas preguntas (como mucho ${FACT_MAX} caracteres). No se guarda hasta que la familia lo acepte.`,
    parameters: { type: 'object', properties: { text: { type: 'string', maxLength: FACT_MAX } }, required: ['text'] },
  },
  async run() {
    return { content: { result: 'Propuesto, a la espera de la familia' }, origin: null, status: 'Apuntando la propuesta' }
  },
}
