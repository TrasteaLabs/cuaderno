import { formatAgeOrExpected } from '../domain/age'
import { toIsoTime, today } from '../domain/dates'
import type { Entry } from '../domain/types'

/**
 * Lo mínimo que sale con cada pregunta (H27): el nombre, si ha nacido, su edad (o la cuenta atrás), el día y la hora
 * de hoy (006 H9) y «Lo que sabe de vosotros». Nada de la Ficha: ni `ids` ni `insurance` (H28). Antes de nacer, sin edades (H21).
 */
export interface ContextInput {
  child: Entry<'child'> | null
  now: Date
  facts: string[]
  /** Los nombres de pila de los otros hijos del cuaderno (017), sin más datos suyos. */
  siblings?: string[]
}

/** Como mucho, los últimos hechos que salen con cada pregunta: «Lo que sabe de vosotros» es una lista corta (H24). */
export const MAX_FACTS = 30

/**
 * Las líneas de «Lo que sabe de vosotros» a partir de sus registros (`family_fact`), de los más viejos a los más
 * nuevos: sin los borrados, sin vacíos ni repetidos, y solo los `MAX_FACTS` últimos.
 */
export function factLines(entries: Entry<'family_fact'>[]): string[] {
  const out: string[] = []
  for (const e of entries) {
    if (e.deletedAt) continue
    const text = typeof e.data.text === 'string' ? e.data.text.replace(/\s+/g, ' ').trim() : ''
    if (text && !out.includes(text)) out.push(text)
  }
  return out.slice(-MAX_FACTS)
}

export function buildContext({ child, now, facts, siblings = [] }: ContextInput): string {
  const at = today(now)
  // La hora del móvil (006 H9): con ella el modelo sabe qué es «ahora» al apuntar; las horas las resuelve la app.
  const lines = [`Hoy es ${at}.`, `Ahora son las ${toIsoTime(now)}.`]
  if (!child) lines.push('Todavía no hay ficha del bebé.')
  else {
    const { name, born, birthDate, sex } = child.data
    lines.push(`Se llama ${name}.`)
    // Para que hable de él como toca (016): sin sexo, sin suponerlo.
    lines.push(sex === 'f' ? 'Es niña.' : sex === 'm' ? 'Es niño.' : 'No han dicho si es niña o niño.')
    // Antes de nacer, ni edad ni cuenta atrás (H21): solo la fecha prevista.
    if (born === false) lines.push(`Aún no ha nacido (fecha prevista: ${birthDate}).`)
    else lines.push(`Edad: ${formatAgeOrExpected({ born, birthDate }, at)} (nació el ${birthDate}).`)
  }
  // Con hermanos, que no los confunda con el niño de la pregunta (017): solo sus nombres.
  const others = siblings.map((s) => s.trim()).filter(Boolean)
  if (child && others.length) lines.push(`Tiene hermanos en el cuaderno: ${others.join(', ')}. Lo que preguntan y lo que lees es solo de ${child.data.name}.`)
  if (facts.length) lines.push('Lo que sabe de vosotros:', ...facts.map((f) => `- ${f}`))
  return lines.join('\n')
}
