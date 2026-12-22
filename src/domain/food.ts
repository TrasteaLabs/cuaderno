import feeding from '../content/feeding.json'
import { normalizeText } from '../store/text'
import type { Entry, IsoDate, Reaction } from './types'
import { FOOD_RULES, IRON_EXTRA, IRON_GROUPS } from '../content/foodRules'

export interface CatalogFood {
  id: string
  name: string
  group: string
  allergens: string[]
  caution?: string
  cautionSources?: string[]
  custom?: boolean
}

export const FOOD_GROUPS: { id: string; label: string }[] = [
  { id: 'verdura', label: 'Verduras' },
  { id: 'fruta', label: 'Frutas' },
  { id: 'cereal', label: 'Cereales' },
  { id: 'legumbre', label: 'Legumbres' },
  { id: 'carne', label: 'Carnes' },
  { id: 'pescado', label: 'Pescados' },
  { id: 'huevo', label: 'Huevo' },
  { id: 'lacteo', label: 'Lácteos' },
  { id: 'fruto-seco', label: 'Frutos secos' },
  { id: 'otros', label: 'Otros' },
]

export const CATALOG: CatalogFood[] = feeding.foods as CatalogFood[]
export const ALLERGENS: { id: string; name: string }[] = feeding.allergens

export function customFoods(entries: Entry<'food'>[]): CatalogFood[] {
  return entries.map((e) => ({ id: e.id, name: e.data.name, group: e.data.group || 'otros', allergens: e.data.allergen ? [e.data.allergen] : [], custom: true }))
}

/**
 * Busca por nombre, de más a menos parecido: el nombre exacto, luego los que empiezan así, luego los que
 * tienen una palabra que empieza así («cacahuete» en «crema de cacahuete») y por último el resto.
 */
export function searchFoods(all: CatalogFood[], q: string): CatalogFood[] {
  const n = normalizeText(q).trim()
  if (!n) return all
  const rank = (name: string) => {
    const t = normalizeText(name)
    if (t === n || t.split(/s*[(/]/)[0].trim() === n) return 0
    if (t.startsWith(n)) return 1
    if (t.split(/[^a-z0-9ñ]+/).some((w) => w.startsWith(n))) return 2
    return 3
  }
  return all
    .filter((f) => normalizeText(f.name).includes(n))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, 'es'))
}

export type FoodStatus = 'sin_probar' | 'en_observacion' | 'tolerado' | 'reaccion' | 'diagnosticada'

export interface FoodHistory {
  foodId: string
  foodName: string
  status: FoodStatus
  first: IsoDate | null
  last: IsoDate | null
  tries: Entry<'food_try'>[]
}

/** Algo anotado: «notamos algo» o las antiguas leve/moderada/grave (D23). */
export const isNoticed = (r: Reaction | null | undefined) => r === 'algo' || r === 'leve' || r === 'moderada' || r === 'grave'

/**
 * Resumen de cada alimento probado a partir de lo anotado. Es un resumen de hechos, no un juicio
 * (D23): «tolerado» no garantiza nada y «notasteis algo» no es un diagnóstico.
 * - diagnosticada: alguna vez se apuntó «alergia o intolerancia diagnosticada»;
 * - reaccion: alguna vez se notó algo (aunque después fuese bien, se señala);
 * - tolerado: al menos una vez sin reacción;
 * - en observación: probado pero sin anotar cómo le sentó.
 */
export function foodHistories(tries: Entry<'food_try'>[]): Map<string, FoodHistory> {
  const map = new Map<string, FoodHistory>()
  // Dentro del día, por su hora: «después, sin reacción» no puede salir de una prueba de antes.
  const compare = (a: string | null, b: string | null) => ((a ?? '') < (b ?? '') ? -1 : (a ?? '') > (b ?? '') ? 1 : 0)
  const sorted = [...tries].sort((a, b) => compare(a.date, b.date) || compare(a.time, b.time) || compare(a.createdAt, b.createdAt))
  for (const t of sorted) {
    const key = t.data.foodId || `nombre:${normalizeText(t.data.foodName)}`
    const h = map.get(key) ?? { foodId: key, foodName: t.data.foodName, status: 'en_observacion' as FoodStatus, first: t.date, last: t.date, tries: [] }
    h.tries.push(t)
    h.last = t.date
    map.set(key, h)
  }
  for (const h of map.values()) {
    if (h.tries.some((t) => t.data.reaction === 'diagnosticada')) h.status = 'diagnosticada'
    else if (h.tries.some((t) => isNoticed(t.data.reaction))) h.status = 'reaccion'
    else if (h.tries.some((t) => t.data.reaction === 'ninguna')) h.status = 'tolerado'
    else h.status = 'en_observacion'
  }
  return map
}

export const FOOD_STATUS_LABEL: Record<FoodStatus, string> = {
  sin_probar: 'Sin probar',
  en_observacion: 'Falta apuntar cómo fue',
  tolerado: 'Sin reacción',
  reaccion: 'Notasteis algo',
  diagnosticada: 'Diagnosticada',
}

/**
 * Su historial en una frase, con fechas: «3 veces sin reacción · la última, el 4 may», «El 20 ene
 * notasteis algo · después, 1 vez sin reacción». Describe lo anotado; no valora.
 */
export function historyLine(h: FoodHistory, fmt: (d: IsoDate) => string): string {
  const n = h.tries.length
  const veces = (k: number) => `${k} ${k === 1 ? 'vez' : 'veces'}`
  if (h.status === 'diagnosticada') {
    const d = h.tries.find((t) => t.data.reaction === 'diagnosticada')!
    return `Alergia o intolerancia diagnosticada · apuntado el ${fmt(d.date!)}`
  }
  if (h.status === 'reaccion') {
    const idx = h.tries.map((t) => isNoticed(t.data.reaction)).lastIndexOf(true)
    const after = h.tries.slice(idx + 1).filter((t) => t.data.reaction === 'ninguna').length
    return `El ${fmt(h.tries[idx].date!)} notasteis algo${after ? ` · después, ${veces(after)} sin reacción` : ''}`
  }
  const quiet = h.tries.filter((t) => t.data.reaction === 'ninguna').length
  const lastQuiet = h.tries.findLast((t) => t.data.reaction === 'ninguna')
  if (h.status === 'tolerado') return n === 1 ? `Sin reacción · el ${fmt(h.first!)}` : `${veces(quiet)} sin reacción · la última, el ${fmt(lastQuiet!.date!)}`
  return n === 1 ? `Probado el ${fmt(h.first!)} · falta apuntar cómo fue` : `${veces(n)} · la última, el ${fmt(h.last!)} · falta apuntar cómo fue`
}

/** «Le gustó 2 veces · indiferente 1 vez», solo con lo anotado; null si no se anotó nunca. */
export function likedLine(h: FoodHistory): string | null {
  const count = (v: -1 | 0 | 1) => h.tries.filter((t) => t.data.liked === v).length
  const veces = (k: number) => `${k} ${k === 1 ? 'vez' : 'veces'}`
  const parts = [
    count(1) && `le gustó ${veces(count(1))}`,
    count(0) && `indiferente ${veces(count(0))}`,
    count(-1) && `no le gustó ${veces(count(-1))}`,
  ].filter(Boolean) as string[]
  if (!parts.length) return null
  const s = parts.join(' · ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Cómo está un alimento a una edad concreta, según su regla (src/content/foodRules.ts). */
export type FoodAvailability = 'puede' | 'cuidado' | 'moderacion' | 'todavia'

export const AVAILABILITY_LABEL: Record<FoodAvailability, string> = {
  puede: 'Puede probarlo',
  cuidado: 'Con cuidado al prepararlo',
  moderacion: 'Con moderación',
  todavia: 'Todavía no',
}

/** Inicio de la alimentación complementaria (~6 meses, consenso en feeding.json). */
export const COMPLEMENTARY_START = 6

export function foodAvailability(food: Pick<CatalogFood, 'id'>, months: number): { status: FoodAvailability; from: number } {
  const rule = FOOD_RULES[food.id] ?? { level: 'libre' as const }
  const level = rule.level === 'evitar' && months >= (rule.until ?? 0) ? (rule.then ?? 'libre') : rule.level
  if (level === 'evitar') return { status: 'todavia', from: rule.until! }
  if (months < COMPLEMENTARY_START) return { status: 'todavia', from: COMPLEMENTARY_START }
  return { status: level === 'preparar' ? 'cuidado' : level === 'limitar' ? 'moderacion' : 'puede', from: COMPLEMENTARY_START }
}

export const isIronRich = (f: Pick<CatalogFood, 'id' | 'group'>) => IRON_GROUPS.has(f.group) || IRON_EXTRA.has(f.id)

/** «Hasta los 12 meses», «hasta los 5 años». */
export function ageLimitLabel(months: number): string {
  return months < 24 ? `${months} meses` : `${Math.round(months / 12)} años`
}
