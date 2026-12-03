import { CATALOG, COMPLEMENTARY_START, foodAvailability, foodHistories, isIronRich, type CatalogFood, type FoodHistory } from './food'
import { FOOD_RULES } from '../content/foodRules'
import { ALLERGEN_LIST, matchesAllergen, type AllergenItem } from './foodPrep'
import { addDays, diffDays } from './dates'
import type { Entry, IsoDate } from './types'

/**
 * La idea de alimento de Hoy (D26, D28). Es una sola sugerencia, nunca una tarea: «Otra idea» la
 * cambia y aparta la anterior dos semanas. La misma función decide lo que se ve en Hoy y lo que dice el aviso semanal,
 * para que nunca propongan cosas distintas.
 *
 * Qué se sugiere (en este orden):
 * 1. un alérgeno de la lista del NHS que aún no ha probado (huevo y cacahuete, los primeros: las
 *    fuentes piden no retrasarlos), salvo si hay otro alérgeno nuevo de los últimos días sin anotar
 *    cómo fue: las fuentes piden introducirlos de uno en uno (NHS, ESPGHAN). Eso solo cambia el
 *    orden de las ideas; nunca impide sugerir ni apuntar otro alimento;
 * 2. un alimento rico en hierro;
 * 3. cualquier otro que no haya probado.
 * Nunca: lo que ya ha probado, lo que todavía no puede tomar, lo «con moderación» o procesado, lo de
 * «otros» (sal, bebidas, dulces…), lo apartado, ni lo que comparte alérgeno con algo en lo que
 * notasteis algo o hay un diagnóstico.
 */
export type IdeaReason = 'alergeno' | 'hierro' | 'nuevo'

export interface FoodIdea {
  food: CatalogFood
  reason: IdeaReason
  allergen?: AllergenItem
}

/**
 * Ideas apartadas: hasta qué día no vuelven. La clave es el alimento o, si la idea era un alérgeno,
 * también `alergeno:<id>`, para que «Otra» no proponga otro alimento con el mismo alérgeno.
 */
export type Dismissed = Record<string, IsoDate>

export const dismissKeys = (i: FoodIdea) => [i.food.id, ...(i.allergen ? [`alergeno:${i.allergen.id}`] : [])]

/**
 * «Otra idea»: la idea apartada vuelve en dos semanas (decisión de diseño, no de salud). Antes había
 * también «Ahora no»; la familia vio que hacían lo mismo y se dejó una sola acción (D28).
 */
export const DISMISS_DAYS = { otra: 14 } as const

const SUGGESTABLE_GROUPS = new Set(['verdura', 'fruta', 'cereal', 'legumbre', 'carne', 'pescado', 'huevo', 'lacteo', 'fruto-seco'])

export interface IdeaInput {
  months: number
  day: IsoDate
  tries: Entry<'food_try'>[]
  dismissed: Dismissed
}

function noticedAllergens(histories: Map<string, FoodHistory>): Set<string> {
  const out = new Set<string>()
  for (const h of histories.values()) {
    if (h.status !== 'reaccion' && h.status !== 'diagnosticada') continue
    const f = CATALOG.find((x) => x.id === h.foodId)
    if (!f) continue
    for (const item of ALLERGEN_LIST) if (matchesAllergen(item, f)) out.add(item.id)
  }
  return out
}

/** Fecha en que probó por primera vez cada alimento (lo «nuevo»). */
export function firstTries(tries: Entry<'food_try'>[]): IsoDate[] {
  const first = new Map<string, IsoDate>()
  for (const t of tries) {
    if (!t.date) continue
    const key = t.data.foodId || t.data.foodName
    const prev = first.get(key)
    if (!prev || t.date < prev) first.set(key, t.date)
  }
  return [...first.values()].sort()
}

/** Lista ordenada de candidatos; la idea es el primero. */
export function ideaCandidates(s: IdeaInput): FoodIdea[] {
  if (s.months < COMPLEMENTARY_START) return []
  const histories = foodHistories(s.tries)
  const tried = new Set([...histories.values()].map((h) => h.foodId))
  const blockedAllergens = noticedAllergens(histories)
  const away = (key: string) => (s.dismissed[key] ?? '') > s.day
  const ok = (f: CatalogFood) => {
    if (tried.has(f.id) || !SUGGESTABLE_GROUPS.has(f.group) || away(f.id)) return false
    if (ALLERGEN_LIST.some((a) => away(`alergeno:${a.id}`) && matchesAllergen(a, f))) return false
    const rule = FOOD_RULES[f.id]
    if (rule?.level === 'limitar' || (rule?.level === 'evitar' && rule.then === 'limitar')) return false
    if (foodAvailability(f, s.months).status === 'todavia') return false
    return !ALLERGEN_LIST.some((a) => blockedAllergens.has(a.id) && matchesAllergen(a, f))
  }

  // ¿Hay un alérgeno nuevo de estos días sin anotar cómo fue? Entonces, primero lo que no lo es.
  const recentAllergenPending = [...histories.values()].some((h) => {
    const f = CATALOG.find((x) => x.id === h.foodId)
    return !!f && h.status === 'en_observacion' && !!h.first && diffDays(h.first, s.day) <= 3 && ALLERGEN_LIST.some((a) => matchesAllergen(a, f))
  })

  const allergenIdeas: FoodIdea[] = []
  for (const item of ALLERGEN_LIST) {
    const already = [...histories.values()].some((h) => {
      const f = CATALOG.find((x) => x.id === h.foodId)
      return !!f && matchesAllergen(item, f)
    })
    if (already) continue
    const preferred = (item.prefer ?? []).map((id) => CATALOG.find((f) => f.id === id)).find((f) => f && matchesAllergen(item, f) && ok(f))
    const food = preferred ?? CATALOG.find((f) => matchesAllergen(item, f) && ok(f))
    if (food) allergenIdeas.push({ food, reason: 'alergeno', allergen: item })
  }
  const inAllergen = new Set(allergenIdeas.map((i) => i.food.id))
  const iron = CATALOG.filter((f) => ok(f) && isIronRich(f) && !inAllergen.has(f.id)).map((food) => ({ food, reason: 'hierro' as const }))
  const rest = CATALOG.filter((f) => ok(f) && !isIronRich(f) && !inAllergen.has(f.id)).map((food) => ({ food, reason: 'nuevo' as const }))
  return recentAllergenPending ? [...iron, ...rest, ...allergenIdeas] : [...allergenIdeas, ...iron, ...rest]
}

export function pickIdea(s: IdeaInput): FoodIdea | null {
  return ideaCandidates(s)[0] ?? null
}

/**
 * Cuándo toca sacar una idea (D26). No es un plazo de salud ni una espera para ver reacciones: es para
 * no insistir. Se adapta a su propio ritmo:
 * - con 3 alimentos nuevos o más en los últimos 60 días, cada cuántos días suele estrenar uno (la
 *   mediana de esos huecos), entre 2 y 14;
 * - si no, un ritmo de partida por etapa: 3 días hasta los 9 meses, 4 hasta el año, 7 hasta los 2
 *   años y 14 después (a medida que come de todo quedan menos alimentos nuevos).
 * Hay idea cuando han pasado esos días desde el último alimento nuevo (o nunca ha probado ninguno).
 */
export function ideaRhythm(s: Pick<IdeaInput, 'months' | 'day' | 'tries'>): { days: number; personal: boolean; lastNew: IsoDate | null; nextDay: IsoDate } {
  const firsts = firstTries(s.tries).filter((d) => d <= s.day)
  const lastNew = firsts[firsts.length - 1] ?? null
  const recent = firsts.filter((d) => diffDays(d, s.day) <= 60)
  let days: number
  let personal = false
  if (recent.length >= 3) {
    const gaps = recent.slice(1).map((d, i) => diffDays(recent[i], d)).sort((a, b) => a - b)
    const mid = gaps[Math.floor(gaps.length / 2)]
    days = Math.min(14, Math.max(2, mid))
    personal = true
  } else {
    days = s.months < 9 ? 3 : s.months < 12 ? 4 : s.months < 24 ? 7 : 14
  }
  const nextDay = lastNew ? addDays(lastNew, days) : s.day
  return { days, personal, lastNew, nextDay }
}

/** La idea de un día (o null si ese día no toca o no queda nada que sugerir). */
export function ideaFor(s: IdeaInput): FoodIdea | null {
  if (s.months < COMPLEMENTARY_START || s.months >= 36) return null
  if (ideaRhythm(s).nextDay > s.day) return null
  return pickIdea(s)
}

export function ideaReasonText(i: FoodIdea): string {
  if (i.reason === 'alergeno') return `Alérgeno que aún no ha probado: ${i.allergen!.label.toLowerCase()}`
  if (i.reason === 'hierro') return 'Rico en hierro y aún no lo ha probado'
  return 'Aún no lo ha probado'
}
