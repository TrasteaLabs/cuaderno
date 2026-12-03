import { addDays, addMonths, parseDate, toIsoDate } from '../../domain/dates'
import type { JsonSchema } from '../provider'

/**
 * Validador pequeño de los argumentos que manda el modelo (plan del 005, sin dependencias): el subconjunto de JSON
 * Schema de `ToolDef` (object, string, number, integer, boolean, enum, array, mínimo, máximo y largo). Lo que no
 * está en el esquema se quita; lo que no lo cumple vuelve al modelo como error, sin ejecutar la herramienta.
 */

export type ArgsResult = { ok: true; value: Record<string, unknown> } | { ok: false; error: string }

function check(schema: JsonSchema, value: unknown, path: string): string | null {
  const where = path || 'los argumentos'
  switch (schema.type) {
    case 'string':
      if (typeof value !== 'string') return `${where}: tiene que ser texto`
      if (schema.maxLength != null && value.length > schema.maxLength) return `${where}: como mucho ${schema.maxLength} caracteres`
      break
    case 'number':
    case 'integer':
      if (typeof value !== 'number' || !Number.isFinite(value)) return `${where}: tiene que ser un número`
      if (schema.type === 'integer' && !Number.isInteger(value)) return `${where}: tiene que ser un número entero`
      if (schema.minimum != null && value < schema.minimum) return `${where}: como poco ${schema.minimum}`
      if (schema.maximum != null && value > schema.maximum) return `${where}: como mucho ${schema.maximum}`
      break
    case 'boolean':
      if (typeof value !== 'boolean') return `${where}: tiene que ser true o false`
      break
    case 'array':
      if (!Array.isArray(value)) return `${where}: tiene que ser una lista`
      if (schema.items) {
        for (const [i, v] of value.entries()) {
          const e = check(schema.items, v, `${where}[${i}]`)
          if (e) return e
        }
      }
      break
    case 'object':
      if (typeof value !== 'object' || value === null || Array.isArray(value)) return `${where}: tiene que ser un objeto`
      break
  }
  if (schema.enum && !schema.enum.includes(value as string | number)) return `${where}: tiene que ser uno de ${schema.enum.join(', ')}`
  return null
}

export function readArgs(schema: JsonSchema, args: unknown): ArgsResult {
  const raw = args ?? {}
  if (typeof raw === 'object' && raw !== null && '_raw' in raw) return { ok: false, error: 'Los argumentos no son JSON válido' }
  const e = check({ ...schema, type: 'object' }, raw, '')
  if (e) return { ok: false, error: e }
  const obj = raw as Record<string, unknown>
  const value: Record<string, unknown> = {}
  for (const name of schema.required ?? []) if (obj[name] === undefined || obj[name] === null) return { ok: false, error: `Falta ${name}` }
  for (const [name, prop] of Object.entries(schema.properties ?? {})) {
    const v = obj[name]
    if (v === undefined || v === null) continue
    const err = check(prop, v, name)
    if (err) return { ok: false, error: err }
    value[name] = v
  }
  return { ok: true, value }
}

/** Una fecha `YYYY-MM-DD` que existe de verdad. */
export function isIsoDate(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && toIsoDate(parseDate(v)) === v
}

// ── Lo que comparten las herramientas ─────────────────────────────────────

/** Lo que devuelve cualquier herramienta con el cuaderno vacío (plan del 005). */
export const EMPTY = { empty: true, note: 'No hay nada apuntado' } as const

/** Antes de nacer no hay edades (H21). */
export const UNBORN = { born: false, note: 'Aún no ha nacido: no hay edades ni fechas suyas' } as const

/** «4,2», «1», «57,5»: como se escribe en español, sin ceros de más. */
export const formatNumber = (n: number, decimals = 2) => n.toLocaleString('es-ES', { maximumFractionDigits: decimals, useGrouping: false })

/** «1 h 30 min», «45 min», «13 h». */
export function formatMinutes(min: number): string {
  const m = Math.round(min)
  const h = Math.floor(m / 60)
  const r = m % 60
  if (!h) return `${r} min`
  return r ? `${h} h ${r} min` : `${h} h`
}

/** Los argumentos de fecha o de edad que comparten `growth` y `photos`. */
export const DATE_OR_AGE = {
  date: { type: 'string', description: 'Un día, en formato AAAA-MM-DD' },
  ageDays: { type: 'integer', minimum: 0, maximum: 2000, description: 'O su edad en días («cuando tenía 4 días»: 4)' },
  ageMonths: { type: 'integer', minimum: 0, maximum: 72, description: 'O su edad en meses cumplidos' },
} as const satisfies Record<string, JsonSchema>

/** El día que piden `date`, `ageDays` o `ageMonths` (en ese orden); null si no piden ninguno. Lanza `ArgsError`. */
export function targetDay(args: Record<string, unknown>, birth: string): string | null {
  if (args.date !== undefined) {
    if (!isIsoDate(args.date)) throw new ArgsError('date: tiene que ser una fecha AAAA-MM-DD que exista')
    return args.date
  }
  if (typeof args.ageDays === 'number') return addDays(birth, args.ageDays)
  if (typeof args.ageMonths === 'number') return addMonths(birth, args.ageMonths)
  return null
}

/** Unos argumentos que no valen: vuelven al modelo como error (`isError`), sin más. */
export class ArgsError extends Error {}
