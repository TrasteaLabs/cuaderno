import type { Entry } from '../domain/types'
import { normalizeText } from '../store/text'
import { fichaIds } from '../domain/procedures'
import type { FichaCard, ReadStore } from './ask'

/**
 * Los números de la Ficha no salen del móvil (H28, plan del 005 › «La Ficha»). `fichaValues` los reúne,
 * `redactFicha` los quita de cualquier texto (se aplica a todo resultado de herramienta y a la pregunta antes de
 * enviarla) y `fichaAsk` reconoce que se pregunta por ellos, para que la app enseñe la tarjeta local
 * (`fichaCards`) sin pasar el número por el modelo.
 */

export type FichaField = FichaCard['field']

/** Lo que queda en su lugar. */
export const REDACTED = '[dato de la Ficha]'

/** Los valores de `ids` y los de `insurance` (`policy`, `memberNumber`), sin vacíos. */
export function fichaValues(child: Entry<'child'> | null): string[] {
  if (!child) return []
  const { ids = [], insurance } = child.data
  return [...ids.map((i) => i.value), insurance?.policy, insurance?.memberNumber].map((v) => (v ?? '').trim()).filter((v) => v.length > 0)
}

/** Lo más corto que se tapa de un documento: su «Número» es libre y «2026» taparía el año en toda la conversación. */
const MIN_DOCUMENT_NUMBER = 6

/**
 * Todos los números que no salen: los de la Ficha (también los que enseña del resultado de un trámite, D57) y los de los
 * documentos de Papeles, que suelen ser un DNI o un pasaporte de la familia.
 */
export async function secretValues(store: ReadStore, child: Entry<'child'> | null, procedures: Entry<'procedure'>[]): Promise<string[]> {
  if (!child) return []
  const documents = await store.list<'document'>({ types: ['document'] })
  const numbers = documents.map((d) => (d.data.number ?? '').trim()).filter((n) => n.replace(/[^\p{L}\d]/gu, '').length >= MIN_DOCUMENT_NUMBER)
  return [...new Set([...fichaValues(child), ...fichaIds({ ...child.data, ids: child.data.ids ?? [] }, procedures).map((i) => i.value.trim()), ...numbers])].filter((v) => v.length > 0)
}

const SEPARATORS = '[\\s.\\-/_·]*'
const escape = (c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Un patrón por valor que casa también con espacios, puntos, guiones o barras entre sus caracteres y sin mirar
 * mayúsculas («AN 0123 4567 89», «12.345.678-z»). Los valores de menos de 4 letras o cifras no se buscan: casarían
 * con cualquier cosa.
 */
function patternOf(value: string): RegExp | null {
  const chars = [...normalizeText(value)].filter((c) => /[a-z0-9]/.test(c))
  if (chars.length < 4) return null
  return new RegExp(`(?<![a-z0-9])${chars.map(escape).join(SEPARATORS)}(?![a-z0-9])`, 'gi')
}

/**
 * Cada valor entero y, además, cada tira de 7 o más cifras que lleve dentro («12345678» del DNI «12345678Z»): un
 * número a medias también es el número. Primero los enteros, para que no quede la letra suelta.
 */
export function redactFicha(text: string, values: string[]): string {
  const digitRuns = values.flatMap((v) => v.match(/\d{7,}/g) ?? []).filter((d) => !values.includes(d))
  let out = text
  for (const v of [...values, ...digitRuns]) {
    const re = patternOf(v)
    if (re) out = out.replace(re, REDACTED)
  }
  return out
}

// Las preguntas por la Ficha. «seguro» solo cuenta con lo que lo hace un seguro médico («¿es seguro darle…?» no).
const IDS = [/\bnuhsa\b/, /\bdni\b/, /\bnie\b/, /\bcip\b/, /\bnss\b/, /tarjeta sanitaria/, /seguridad social/, /\bpasaporte\b/]
const INSURANCE = [/\bpoliza\b/, /\basegurad[ao]s?\b/, /\baseguradora\b/, /\b(su|el|del|mi|nuestro|vuestro) seguro\b/, /\bseguro (medico|privado|de salud)\b/]
const BOTH = [/\bficha\b/]

/** Qué partes de la Ficha nombra la pregunta; vacío si ninguna. */
export function fichaAsk(question: string): FichaField[] {
  const q = normalizeText(question)
  const both = BOTH.some((r) => r.test(q))
  const fields: FichaField[] = []
  if (both || IDS.some((r) => r.test(q))) fields.push('ids')
  if (both || INSURANCE.some((r) => r.test(q))) fields.push('insurance')
  return fields
}

/** La tarjeta local, con el número, de los campos pedidos. Solo en el móvil: nunca va al modelo. */
export function fichaCards(child: Entry<'child'> | null, fields: FichaField[], procedures: Entry<'procedure'>[] = []): FichaCard[] {
  if (!child) return []
  const out: FichaCard[] = []
  if (fields.includes('ids')) for (const i of fichaIds({ ...child.data, ids: child.data.ids ?? [] }, procedures)) if (i.value.trim()) out.push({ label: i.label, value: i.value, field: 'ids' })
  if (fields.includes('insurance')) {
    const ins = child.data.insurance
    if (ins?.policy?.trim()) out.push({ label: 'Póliza', value: ins.policy, field: 'insurance' })
    if (ins?.memberNumber?.trim()) out.push({ label: 'Número de afiliación', value: ins.memberNumber, field: 'insurance' })
  }
  return out
}
