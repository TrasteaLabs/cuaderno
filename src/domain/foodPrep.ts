import prep from '../content/feedingPrep.json'
import feeding from '../content/feeding.json'
import { ageLimitLabel, CATALOG, COMPLEMENTARY_START, foodAvailability, type CatalogFood } from './food'
import { AVOID_LINKS } from '../content/foodRules'

/**
 * Cómo ofrecer, preparar y conservar cada alimento (A1/A2, D24). Todo sale de feedingPrep.json, que
 * sale de la investigación verificada; aquí solo se junta lo de cada alimento:
 * - su tipo (verdura, fruta pequeña, ave…) da la preparación general y cada forma de ofrecerlo;
 * - sus líneas propias de seguridad (foodSafety) y las cautelas ya verificadas, separadas por motivo.
 */
export type FormId = 'pure' | 'mano' | 'trocitos'
export type Motive = 'atragantamiento' | 'preparacion' | 'edad' | 'cantidad' | 'alergeno' | 'etiqueta' | 'contaminante' | 'otro'
export type Picto = 'tira' | 'cuartos' | 'chafado' | 'desmigado' | 'trocitos' | 'molido' | 'untado' | 'cuchara'

export const MOTIVE_LABEL: Record<Motive, string> = {
  atragantamiento: 'Atragantamiento',
  preparacion: 'Preparación',
  edad: 'Edad',
  cantidad: 'Cantidad',
  alergeno: 'Alérgeno',
  etiqueta: 'En la etiqueta',
  contaminante: 'Mercurio, arsénico o nitratos',
  otro: 'Otros',
}

/** Orden de los motivos en «Más sobre este alimento». */
const MOTIVE_ORDER: Motive[] = ['edad', 'cantidad', 'alergeno', 'etiqueta', 'contaminante', 'otro']

export interface Line {
  text: string
  sources: string[]
  strength?: string
  by?: string
}

export interface FormGuide {
  id: FormId
  label: string
  text: string
  sources: string[]
  picto: Picto | null
}

export interface FoodGuide {
  type: string
  typeLabel: string
  /** Formas de ofrecerlo que tienen indicación verificada para su tipo (puede no haber ninguna). */
  forms: FormGuide[]
  /** Lo que no se negocia: atragantamiento (líneas propias del alimento). */
  safety: Line[]
  /** Cómo prepararlo: la general de su tipo y las cautelas de preparación del alimento. */
  prepare: Line[]
  /** El resto de motivos, agrupados y en orden. */
  more: { motive: Motive; label: string; lines: Line[] }[]
  /** Clave de conservación del tipo (crudo y cocinado), si la hay. */
  storage: string | null
}

type Types = Record<string, { label: string; prepare: (Line & { strength: string }) | null; forms: Partial<Record<FormId, { text: string; sources: string[] }>>; pictos: Partial<Record<FormId, string>>; storage: string | null }>
const TYPES = prep.types as unknown as Types
const TYPE_OF = prep.typeOf as Record<string, string>
const SAFETY = prep.foodSafety as Record<string, (Line & { motive: Motive })[]>
const MOTIVES = prep.motives as Record<string, { motive: Motive; text: string; covered?: boolean }[]>
const CAUTION_SOURCES = new Map(feeding.foods.map((f) => [f.id, (f as { cautionSources?: string[] }).cautionSources ?? []]))

export const FORMS = prep.forms as { id: FormId; label: string; text: string; sources: string[] }[]

/** «de 1 a 3 años…» → «De 1 a 3 años…»: los fragmentos de una cautela pueden empezar a media frase. */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const end = (s: string) => (/[.!?)»"]$/.test(s) ? s : `${s}.`)

export function foodGuide(food: Pick<CatalogFood, 'id'>): FoodGuide {
  const type = TYPE_OF[food.id] ?? 'otro'
  const t = TYPES[type] ?? TYPES.otro
  const cautionSources = CAUTION_SOURCES.get(food.id) ?? []
  // Las que ya dice con las mismas palabras la preparación de su tipo no se repiten (covered).
  const motives = (MOTIVES[food.id] ?? []).filter((m) => !m.covered).map((m) => ({ motive: m.motive, line: { text: end(cap(m.text)), sources: cautionSources } as Line }))
  const own = SAFETY[food.id] ?? []

  const forms: FormGuide[] = FORMS.filter((f) => t.forms[f.id]).map((f) => ({
    id: f.id,
    label: f.label,
    text: t.forms[f.id]!.text,
    sources: t.forms[f.id]!.sources,
    picto: (t.pictos[f.id] as Picto) ?? null,
  }))

  const safety = [...own.filter((l) => l.motive === 'atragantamiento'), ...motives.filter((m) => m.motive === 'atragantamiento').map((m) => m.line)]
  const prepare = [...(t.prepare ? [t.prepare] : []), ...own.filter((l) => l.motive === 'preparacion'), ...motives.filter((m) => m.motive === 'preparacion').map((m) => m.line)]
  const more = MOTIVE_ORDER.map((motive) => ({ motive, label: MOTIVE_LABEL[motive], lines: motives.filter((m) => m.motive === motive).map((m) => m.line) })).filter((g) => g.lines.length)

  return { type, typeLabel: t.label, forms, safety, prepare, more, storage: t.storage }
}

/** ¿Tiene algo propio de forma o preparación? Es lo que pone un alimento en «con cuidado al prepararlo». */
export function hasPrepCaution(foodId: string): boolean {
  const g = foodGuide({ id: foodId })
  return g.safety.length > 0 || (SAFETY[foodId] ?? []).some((l) => l.motive === 'preparacion') || (MOTIVES[foodId] ?? []).some((m) => m.motive === 'preparacion')
}

export interface StorageGuide {
  raw: { fridge: string; freezer: string; sources: string[] } | null
  cooked: Line[]
  rice: Line[]
}

/** Conservación según el tipo: crudo (si hay tabla verificada) y lo que se cocina para ella. */
export function storageGuide(key: string | null): StorageGuide | null {
  if (!key) return null
  const raw = (prep.storage.raw as Record<string, StorageGuide['raw']>)[key] ?? null
  const cookedKeys = ['cocinado', 'arroz', 'carne', 'ave', 'pescado', 'marisco', 'huevo', 'procesado']
  return {
    raw,
    cooked: cookedKeys.includes(key) ? (prep.storage.cocinado as Line[]) : [],
    rice: key === 'arroz' ? (prep.storage.arroz as Line[]) : [],
  }
}

export const MEAL = prep.meal as (Line & { title: string })[]
export const FORM_NOTE = prep.formNote as Line
export const DISCREPANCIES = prep.discrepancies as { topic: string; text: string; sources: string[] }[]
export const PREP_SOURCES = prep.sources as { id: string; org: string; title: string; url: string; date: string | null }[]
export const PREP_REVIEWED_AT = prep.reviewedAt

/** Discrepancias que tocan a un tipo de alimento o a un alimento concreto. */
export function discrepanciesFor(foodId: string, type: string): { topic: string; text: string; sources: string[] }[] {
  const topics: string[] = []
  if (type === 'legumbre') topics.push('Legumbres enteras')
  if (foodId === 'zanahoria' || foodId === 'manzana') topics.push('Alimentos duros crudos (zanahoria, manzana)')
  if (type === 'huevo') topics.push('Huevo poco hecho')
  return DISCREPANCIES.filter((d) => topics.includes(d.topic))
}

/** Lista de alérgenos que se introducen (NHS), con lo que cuenta como probado. */
export interface AllergenItem {
  id: string
  label: string
  allergenIds?: string[]
  groups?: string[]
  priority?: boolean
  note?: string
  /** Qué alimento sugerir primero para este alérgeno (el más fácil de ofrecer). */
  prefer?: string[]
}
export const ALLERGEN_LIST = prep.allergens.list as AllergenItem[]
export const ALLERGEN_POINTS = prep.allergens.points as Line[]

export function matchesAllergen(item: AllergenItem, food: Pick<CatalogFood, 'allergens' | 'group'>): boolean {
  return (item.allergenIds ?? []).some((a) => food.allergens.includes(a)) || (item.groups ?? []).includes(food.group)
}

/**
 * Aviso al apuntar (D26): si se apunta un alimento antes de la edad que indica la información
 * verificada, se dice desde cuándo y por qué. Es un aviso, no un bloqueo: una recomendación general no
 * es una prohibición, y puede haber una indicación de su pediatra.
 */
export function earlyOffer(foodId: string, months: number): { from: string; reason: string } | null {
  const food = CATALOG.find((f) => f.id === foodId)
  if (!food || months < 0) return null
  const av = foodAvailability(food, months)
  if (av.status !== 'todavia') return null
  if (av.from === COMPLEMENTARY_START) return { from: ageLimitLabel(av.from), reason: 'Hasta los ~6 meses, solo leche.' }
  // El motivo que aplica a su edad: la miel a los 8 meses es por el botulismo; a los 15, por el azúcar.
  const avoid = (AVOID_LINKS[foodId] ?? [])
    .map((n) => (feeding.avoid as { food: string; reason: string; untilMonths: number | null }[]).find((a) => a.food === n))
    .find((a) => a && a.untilMonths != null && a.untilMonths > months)
  const edad = (MOTIVES[foodId] ?? []).find((m) => m.motive === 'edad')
  const safety = (MOTIVES[foodId] ?? []).find((m) => m.motive === 'atragantamiento' || m.motive === 'contaminante')
  const raw = avoid ? `${avoid.reason}.` : (edad?.text ?? safety?.text ?? '')
  return { from: ageLimitLabel(av.from), reason: raw ? end(cap(raw)) : '' }
}
