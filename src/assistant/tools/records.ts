import { today } from '../../domain/dates'
import { summarize, TYPE_LABEL } from '../../domain/kinds'
import { isHouseType } from '../../domain/household'
import { isSealed, memoryFields } from '../../domain/memories'
import { ALL_SPECS } from '../../domain/types/registry'
import type { AnyEntry, RecordType } from '../../domain/types'
import { redactFicha } from '../ficha'
import type { ReadStore } from '../ask'
import type { Tool } from '.'
import { ArgsError, EMPTY, isIsoDate } from './args'

/**
 * `list_records` y `search_records`: lo apuntado, con su id, su tipo, su fecha y el resumen de la app (`summarize`),
 * nunca el registro entero. La ficha de la niña (`child`) no sale nunca: sus datos van en el contexto y sus números
 * no van a ningún sitio (H28). Tampoco salen los recuerdos «Solo para nosotros» (`private`) ni las cartas cerradas
 * (C4: sale lo que la pregunta necesita; decidido por la coordinación en la revisión de P2).
 */

/**
 * Lo que no se lista: la ficha; las dudas, que son respuestas de la IA y volverían como si fueran del cuaderno; y los
 * hechos de «Lo que sabe de vosotros», que ya van en el contexto (005 P4, decidido por la coordinación).
 */
const NOT_LISTABLE: RecordType[] = ['child', 'question', 'family_fact']

/** Todos los tipos menos los de `NOT_LISTABLE`. */
const LISTABLE: RecordType[] = ALL_SPECS.map((s) => s.type).filter((t) => !NOT_LISTABLE.includes(t))

const MAX_LIMIT = 30
const NOTEBOOK = { kind: 'notebook' } as const

const types = { type: 'array', items: { type: 'string', enum: LISTABLE }, description: 'Solo estos tipos de registro' } as const
const limit = { type: 'integer', minimum: 1, maximum: MAX_LIMIT, description: `Cuántos, como mucho ${MAX_LIMIT} (por defecto 20)` } as const

interface RecordRow {
  id: string
  type: RecordType
  typeLabel: string
  date: string | null
  title: string
  subtitle?: string
}

const row = (e: AnyEntry): RecordRow => {
  const { title, subtitle } = summarize(e)
  // El subtítulo de un documento es su número (un DNI, un pasaporte): no sale (H28).
  return { id: e.id, type: e.type, typeLabel: TYPE_LABEL[e.type], date: e.date, title, ...(subtitle && e.type !== 'document' ? { subtitle } : {}) }
}

/** Lo que no sale hacia el modelo aunque esté apuntado: lo privado y las cartas cerradas. */
export const isHidden = (e: AnyEntry, at: string) => !!memoryFields(e).private || isSealed(e, at)

/** Los tipos pedidos, partidos en los de un niño y los de la casa (017): los primeros se piden con su `childId`. */
function splitTypes(types: RecordType[]): { own: RecordType[]; house: RecordType[] } {
  return { own: types.filter((t) => !isHouseType(t)), house: types.filter(isHouseType) }
}

/** De más nuevo a más viejo, como lo ordena el almacén. */
const newestFirst = (a: AnyEntry, b: AnyEntry): number =>
  (b.date ?? '').localeCompare(a.date ?? '') || (b.time ?? '').localeCompare(a.time ?? '') || b.createdAt.localeCompare(a.createdAt)

/**
 * Lo que da `list`, sin lo oculto y con el límite pedido (se pide de más para que lo oculto no deje la lista corta).
 * Solo lo del niño y lo de la casa (017): lo de sus hermanos no sale nunca.
 */
async function visible(store: ReadStore, childId: string, q: NonNullable<Parameters<ReadStore['list']>[0]>, limit: number, now: Date): Promise<AnyEntry[]> {
  const at = today(now)
  const { own, house } = splitTypes(q.types ?? LISTABLE)
  const rows: AnyEntry[] = []
  if (own.length) rows.push(...(await store.list({ ...q, types: own, childId, limit: limit + 50 })))
  // De la casa (017): los contactos y el catálogo de alimentos se ven con todos los hermanos.
  if (house.length) rows.push(...(await store.list({ ...q, types: house, limit: limit + 50 })))
  return rows
    .sort(newestFirst)
    .filter((e) => !isHidden(e, at))
    .slice(0, limit)
}

/** ¿Hay algo apuntado del niño (o de la casa) además de la ficha? */
async function hasRecords(store: ReadStore, childId: string): Promise<boolean> {
  const { own, house } = splitTypes(LISTABLE)
  if ((await store.count({ types: own, childId })) > 0) return true
  // De la casa (017): sin filtrar por niño.
  return (await store.count({ types: house })) > 0
}

const CITE = 'Para citar un registro en la respuesta, escribe su id entre corchetes, así: [id].'

interface ListArgs {
  types?: RecordType[]
  from?: string
  to?: string
  limit?: number
}

export const listRecordsTool: Tool = {
  def: {
    name: 'list_records',
    description: `Lista lo apuntado en el cuaderno, de lo más reciente a lo más antiguo, con su id, tipo, fecha y resumen. ${CITE}`,
    parameters: {
      type: 'object',
      properties: {
        types,
        from: { type: 'string', description: 'Desde este día (AAAA-MM-DD), incluido' },
        to: { type: 'string', description: 'Hasta este día (AAAA-MM-DD), incluido' },
        limit,
      },
    },
  },
  async run(raw, { store, child, now }) {
    const args = raw as ListArgs
    for (const k of ['from', 'to'] as const) if (args[k] !== undefined && !isIsoDate(args[k])) throw new ArgsError(`${k}: tiene que ser una fecha AAAA-MM-DD que exista`)
    if (!(await hasRecords(store, child.id))) return { content: EMPTY, origin: null, status: 'Mirando el cuaderno' }
    const list = await visible(store, child.id, { types: args.types?.length ? args.types : LISTABLE, from: args.from, to: args.to, order: 'desc' }, args.limit ?? 20, now)
    return { content: list.length ? { records: list.map(row) } : { records: [], note: 'No hay nada apuntado con eso' }, origin: list.length ? NOTEBOOK : null, status: 'Mirando el cuaderno' }
  },
}

interface SearchArgs {
  text: string
  types?: RecordType[]
  limit?: number
}

export const searchRecordsTool: Tool = {
  def: {
    name: 'search_records',
    description: `Busca en el cuaderno los registros que contienen todas las palabras del texto, con su id, tipo, fecha y resumen. ${CITE}`,
    parameters: {
      type: 'object',
      properties: { text: { type: 'string', maxLength: 200, description: 'Las palabras que buscar' }, types, limit },
      required: ['text'],
    },
  },
  async run(raw, { store, child, fichaValues, now }) {
    const args = raw as SearchArgs
    if (!args.text.trim()) throw new ArgsError('text: no puede estar vacío')
    if (!(await hasRecords(store, child.id))) return { content: EMPTY, origin: null, status: 'Buscando en el cuaderno' }
    // Buscar un número de la Ficha diría si está en el cuaderno: no se busca (H28).
    if (redactFicha(args.text, fichaValues) !== args.text) return { content: { records: [], note: 'Los números de la Ficha no se buscan: la familia los ve en la Ficha' }, origin: null, status: 'Buscando en el cuaderno' }
    const list = await visible(store, child.id, { types: args.types?.length ? args.types : LISTABLE, search: args.text, order: 'desc' }, args.limit ?? 20, now)
    return { content: list.length ? { records: list.map(row) } : { records: [], note: 'No hay nada apuntado con eso' }, origin: list.length ? NOTEBOOK : null, status: 'Buscando en el cuaderno' }
  },
}
