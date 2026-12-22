import { CATALOG, customFoods } from '../../domain/food'
import { runningSleep } from '../../domain/sleep'
import { buildProposal, type DayPart, type RedirectKind, type SpokenDay, type SpokenItem, type SpokenNumber, type SpokenTime } from '../../domain/spoken'
import type { JsonSchema } from '../provider'
import type { Tool } from '.'
import { ArgsError, isIsoDate } from './args'

/**
 * `propose_entries` (006 P2, H1–H4, H8, H9; D93): el modelo da lo dicho en campos sencillos (`SpokenItem`, sin fechas
 * completas, sin unidades convertidas ni ids) y la app lo resuelve con `buildProposal` (`src/domain/spoken.ts`). **No
 * escribe**: la propuesta va a la app (`output.proposal`, que `ask` emite como `proposal`) y solo se apunta cuando la
 * familia toca «Apuntar» en la tarjeta (P3). Al modelo le vuelve solo un recuento y una frase fija: ni el catálogo, ni
 * los alimentos propios, ni los sueños ni las palabras ya apuntados, que se leen aquí, en el móvil (H9).
 */

export const MAX_ITEMS = 10
/**
 * La frase que vuelve al modelo con el recuento (006 P3, deslices de H22a 3, 5, 6 y 7): con algo que apuntar, la familia
 * ya ve la tarjeta, así que no se cuenta lo que hay en ella; con solo lo que no se apunta, no hay tarjeta de la que hablar.
 */
export const PROPOSE_NOTE =
  'La familia ya ve la tarjeta con cada cosa, su día y su hora: no digas que está apuntado, ni repitas lo que hay en la tarjeta (horas, cifras, unidades), ni preguntes por ello. Como mucho, una frase corta para que lo revisen.'
export const REDIRECT_NOTE =
  'No hay nada que apuntar desde aquí: la app enseña adónde va cada cosa. Di en una frase dónde se apunta, sin hablar de tarjeta, sin decir que lo dejas preparado y sin decir que está apuntado.'
/** Lo que dice la conversación mientras corre (el mismo texto que `PROPOSING_STATUS` de la tarjeta). */
const STATUS = 'Preparando lo que habéis dicho'

const DAYS = ['today', 'yesterday', 'day_before', 'last_night'] as const
const PARTS: DayPart[] = ['early_morning', 'morning', 'noon', 'afternoon', 'evening', 'night']
const REDIRECTS: RedirectKind[] = ['vaccine', 'visit', 'medication', 'dose', 'allergy', 'paper', 'procedure', 'appointment', 'sleep_start', 'sleep_end', 'unknown']
const KINDS = ['sleep', 'food', 'measurement', 'word', 'milestone', 'note', 'other'] as const
const UNITS = ['kg', 'g', 'cm', 'mm'] as const

const TIME: JsonSchema = {
  type: 'object',
  description: 'Cuándo, tal como se dijo, sin calcular nada. Sin hora dicha, no pongas time.',
  properties: {
    day: { type: 'string', description: `${DAYS.join(', ')} (anoche) o un día AAAA-MM-DD solo si dijeron la fecha. Sin día dicho, no lo pongas (es hoy).` },
    time: { type: 'string', description: 'La hora como se dijo, H:MM o HH:MM, en 12 o en 24 h: «a las tres» → 3:00; «a las tres y media» → 3:30.' },
    part: {
      type: 'string',
      enum: PARTS,
      description:
        'Solo si la dijeron con palabras: «de la mañana» o «esta mañana» morning, «a mediodía» noon, «por la tarde» afternoon, «por la noche» night, «de madrugada» early_morning. Nunca la deduzcas de la hora: «a las tres» va sin part. Si la dijeron una vez para las dos horas de un sueño («por la tarde, de cuatro a cinco»), ponla en start y en end.',
    },
  },
}
const NUMBER: JsonSchema = {
  type: 'object',
  properties: { value: { type: 'number', description: 'La cifra dicha («seis kilos trescientos» → 6.3; «6300 gramos» → 6300)' }, unit: { type: 'string', enum: [...UNITS], description: 'Solo si dijeron la unidad' } },
  required: ['value'],
}

const ITEM: JsonSchema = {
  type: 'object',
  description:
    'Una cosa dicha. kind sleep: start y end (un sueño ya terminado). food: name y, si lo dicen, reaction (none o some) y liked (1, 0 o -1), con at. measurement: weight, length o head, con at. word: word y means. milestone: un logro de su desarrollo (se sienta sin apoyo, gatea, el primer diente, los primeros pasos), con title y text. note: lo demás que pasó y quieren guardar (a quién ha conocido, adónde fueron, algo que hizo), y lo que piden con «apunta que…» si no es un logro de su desarrollo, con text. other: lo que no se apunta hablando (what y said).',
  properties: {
    kind: { type: 'string', enum: [...KINDS] },
    start: TIME,
    end: TIME,
    at: TIME,
    name: { type: 'string', maxLength: 80, description: 'El alimento, como lo dijeron' },
    reaction: { type: 'string', enum: ['none', 'some'] },
    liked: { type: 'integer', enum: [-1, 0, 1] },
    weight: NUMBER,
    length: NUMBER,
    head: NUMBER,
    word: { type: 'string', maxLength: 60, description: 'La palabra como la dice el bebé' },
    means: { type: 'string', maxLength: 60, description: 'Lo que quiere decir, si es distinto' },
    title: { type: 'string', maxLength: 120 },
    text: { type: 'string', maxLength: 1000 },
    what: { type: 'string', enum: REDIRECTS, description: 'Para other: vacuna, visita, medicina, toma, alergia, papel, trámite, cita, «se ha dormido» (sleep_start), «se ha despertado» (sleep_end) o unknown' },
    said: { type: 'string', maxLength: 200, description: 'Para other: lo que dijeron, en pocas palabras' },
  },
  required: ['kind'],
}

// ── Lo que llega del modelo, comprobado campo a campo (readArgs solo mira que cada ítem sea un objeto) ──

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const has = (o: Obj, k: string) => o[k] !== undefined && o[k] !== null

function text(o: Obj, k: string, where: string, required: boolean, max: number): string | undefined {
  if (!has(o, k)) {
    if (required) throw new ArgsError(`${where}.${k}: falta`)
    return undefined
  }
  const v = o[k]
  if (typeof v !== 'string') throw new ArgsError(`${where}.${k}: tiene que ser texto`)
  const t = v.trim()
  if (required && !t) throw new ArgsError(`${where}.${k}: está vacío`)
  if (t.length > max) throw new ArgsError(`${where}.${k}: como mucho ${max} caracteres`)
  return t || undefined
}

function oneOf<T extends string | number>(o: Obj, k: string, where: string, allowed: readonly T[]): T | undefined {
  if (!has(o, k)) return undefined
  if (!allowed.includes(o[k] as T)) throw new ArgsError(`${where}.${k}: tiene que ser uno de ${allowed.join(', ')}`)
  return o[k] as T
}

function time(o: Obj, k: string, where: string): SpokenTime | undefined {
  if (!has(o, k)) return undefined
  const v = o[k]
  const at = `${where}.${k}`
  if (!isObj(v)) throw new ArgsError(`${at}: tiene que ser un objeto`)
  const out: SpokenTime = {}
  if (has(v, 'day')) {
    const d = v.day
    if ((DAYS as readonly unknown[]).includes(d)) out.day = d as SpokenDay
    else if (isIsoDate(d)) out.day = { date: d }
    else throw new ArgsError(`${at}.day: tiene que ser ${DAYS.join(', ')} o una fecha AAAA-MM-DD que exista`)
  }
  if (has(v, 'time')) {
    if (typeof v.time !== 'string' || !/^\d{1,2}:\d{2}$/.test(v.time.trim())) throw new ArgsError(`${at}.time: tiene que ser H:MM o HH:MM`)
    const [h, m] = v.time.trim().split(':').map(Number)
    if (h > 23 || m > 59) throw new ArgsError(`${at}.time: esa hora no existe`)
    out.time = v.time.trim()
  }
  const part = oneOf(v, 'part', at, PARTS)
  if (part) out.part = part
  return out
}

function number(o: Obj, k: string, where: string): SpokenNumber | undefined {
  if (!has(o, k)) return undefined
  const v = o[k]
  const at = `${where}.${k}`
  if (!isObj(v)) throw new ArgsError(`${at}: tiene que ser un objeto con value`)
  if (typeof v.value !== 'number' || !Number.isFinite(v.value)) throw new ArgsError(`${at}.value: tiene que ser un número`)
  const unit = oneOf(v, 'unit', at, UNITS)
  return { value: v.value, ...(unit ? { unit } : {}) }
}

/** Un ítem tal como lo manda el modelo → `SpokenItem`; lo que no está en su tipo se quita, lo que no vale lanza `ArgsError`. */
function readItem(raw: unknown, i: number): SpokenItem {
  const where = `items[${i}]`
  if (!isObj(raw)) throw new ArgsError(`${where}: tiene que ser un objeto`)
  const kind = oneOf(raw, 'kind', where, KINDS)
  if (!kind) throw new ArgsError(`${where}.kind: falta`)
  const at = time(raw, 'at', where)
  const when = at ? { at } : {}
  switch (kind) {
    case 'sleep': {
      const start = time(raw, 'start', where)
      const end = time(raw, 'end', where)
      return { kind, ...(start ? { start } : {}), ...(end ? { end } : {}) }
    }
    case 'food': {
      const reaction = oneOf(raw, 'reaction', where, ['none', 'some'] as const)
      const liked = oneOf(raw, 'liked', where, [-1, 0, 1] as const)
      return { kind, name: text(raw, 'name', where, true, 80)!, ...when, ...(reaction ? { reaction } : {}), ...(liked !== undefined ? { liked } : {}) }
    }
    case 'measurement': {
      const values = { weight: number(raw, 'weight', where), length: number(raw, 'length', where), head: number(raw, 'head', where) }
      if (!values.weight && !values.length && !values.head) throw new ArgsError(`${where}: una medida necesita weight, length o head`)
      return { kind, ...when, ...Object.fromEntries(Object.entries(values).filter(([, v]) => v)) }
    }
    case 'word': {
      const means = text(raw, 'means', where, false, 60)
      return { kind, word: text(raw, 'word', where, true, 60)!, ...(means ? { means } : {}), ...when }
    }
    case 'milestone': {
      const body = text(raw, 'text', where, false, 1000)
      return { kind, title: text(raw, 'title', where, true, 120)!, ...(body ? { text: body } : {}), ...when }
    }
    case 'note':
      return { kind, text: text(raw, 'text', where, true, 1000)!, ...when }
    case 'other':
      return { kind, what: oneOf(raw, 'what', where, REDIRECTS) ?? 'unknown', said: text(raw, 'said', where, false, 200) ?? '' }
  }
}

export const proposeEntriesTool: Tool = {
  def: {
    name: 'propose_entries',
    description: `Prepara para apuntar lo que la familia cuenta que ha pasado (como mucho ${MAX_ITEMS} cosas): sueños ya terminados, alimentos probados, medidas, palabras, hitos y notas. Copia lo dicho tal cual, sin calcular fechas, horas, duraciones ni unidades: lo resuelve la app. Lo que no se apunta hablando (vacunas, visitas, medicinas, tomas, alergias, papeles, trámites, citas, «se ha dormido» o «se ha despertado» sin la otra hora), como kind other. No apunta nada: la familia lo revisa en una tarjeta.`,
    parameters: { type: 'object', properties: { items: { type: 'array', items: ITEM } }, required: ['items'] },
  },
  async run(raw, { store, child, now }) {
    const list = (raw as { items: unknown }).items
    if (!Array.isArray(list)) throw new ArgsError('items: tiene que ser una lista')
    if (list.length > MAX_ITEMS) throw new ArgsError(`items: como mucho ${MAX_ITEMS}. Prepara las ${MAX_ITEMS} primeras y pide a la familia que cuente el resto después de apuntarlas`)
    const items = list.map(readItem)
    // Lo que se empareja en el móvil y no sale (H9): los alimentos propios, los sueños (solape y el que sigue en marcha)
    // y las palabras ya apuntadas.
    const [foods, sleeps, words, running] = await Promise.all([
      // De la casa (017): el catálogo de alimentos propios es de todos los hermanos.
      store.list<'food'>({ types: ['food'] }),
      store.list<'sleep'>({ types: ['sleep'], childId: child.id }),
      store.list<'word'>({ types: ['word'], childId: child.id }),
      runningSleep(store, child.id),
    ])
    const proposal = buildProposal(items, { now, child, foods: [...CATALOG, ...customFoods(foods)], sleeps, words, runningSleep: !!running })
    return {
      content: {
        proposed: proposal.rows.length,
        flagged: proposal.rows.filter((r) => r.problem).length,
        redirected: proposal.redirects.map((r) => r.what),
        note: proposal.rows.length ? PROPOSE_NOTE : REDIRECT_NOTE,
      },
      proposal,
      origin: null,
      status: STATUS,
    }
  },
}
