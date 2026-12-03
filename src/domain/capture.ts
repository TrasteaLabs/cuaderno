import { FOOD_FROM_MONTHS } from './types/food_try'
import { ALL_SPECS, type CaptureSpec } from './types/registry'
import type { RecordType } from './types'

export { FOOD_FROM_MONTHS } from './types/food_try'
export { MONTHLY_UNTIL_MONTHS } from './types/monthly'

/** Cada cosa que se puede apuntar desde la hoja «+». */
export type CaptureKind =
  | 'photo'
  | 'milestone'
  | 'sleep'
  | 'letter'
  | 'appointment'
  | 'visit'
  | 'medication'
  | 'measurement'
  | 'vaccine'
  | 'fact'
  | 'food'
  | 'past-sleep'
  | 'monthly'
  | 'voice'
  | 'document'
  | 'procedure'
  | 'word'

/**
 * Candidatas a loseta y, a la vez, el orden en que se pintan las que salgan: fijo, para que el dedo las
 * encuentre siempre en el mismo sitio. La foto, a la izquierda; el sueño, a la derecha, vaya con lo que vaya
 * («Se ha dormido» se toca a ciegas desde octubre de 2026).
 */
export const TILE_ORDER: CaptureKind[] = ['photo', 'milestone', 'food', 'visit', 'measurement', 'sleep']
/** A igual número de registros, cuál gana: así, sin datos, salen el hito y el sueño, las de siempre. */
const TILE_PRIORITY: CaptureKind[] = ['milestone', 'sleep', 'food', 'visit', 'measurement']

/** Qué loseta cuenta cada tipo de registro. */
export const TILE_OF_TYPE: Partial<Record<RecordType, CaptureKind>> = {
  note: 'photo',
  milestone: 'milestone',
  sleep: 'sleep',
  food_try: 'food',
  health: 'visit',
  measurement: 'measurement',
}

/**
 * Las tres losetas. `photo` siempre. Las otras dos, las más apuntadas en los últimos 30 días (`counts`, por
 * loseta) entre milestone, sleep, food, visit y measurement; a igual número gana la que va antes en
 * TILE_PRIORITY (así, sin datos o con empate, salen milestone y sleep: las de siempre). Con el cronómetro en
 * marcha, `sleep` entra aunque no esté entre las más apuntadas («Se ha despertado» tiene que estar).
 * El resultado va **ordenado por TILE_ORDER**, no por frecuencia: con un mes de siestas el sueño sigue a la
 * derecha. Antes de nacer: ['photo', 'milestone', 'letter'], sin sleep ni food.
 *
 * Cuando el sueño se fue (`sleepAlive` falso: se apuntaba y, con la regla de Hoy, `sleepFeatured`, ya no; quien
 * nunca lo apuntó lo sigue teniendo vivo), el sueño ya no gana el desempate: sin cuentas, a los 2 años salen el hito
 * y el alimento; si se apunta algún sueño, entra por su cuenta.
 * El alimento solo desde `FOOD_FROM_MONTHS` (`ageMonths`; sin él, como si se pudiera).
 */
export function captureTiles(
  counts: Partial<Record<CaptureKind, number>>,
  o: { born: boolean; sleepRunning: boolean; sleepAlive?: boolean; ageMonths?: number },
): [CaptureKind, CaptureKind, CaptureKind] {
  if (!o.born) return ['photo', 'milestone', 'letter']
  const order = TILE_PRIORITY.filter((k) => k !== 'food' || o.ageMonths == null || o.ageMonths >= FOOD_FROM_MONTHS)
  // Sin sueño vivo, el sueño pasa al final del desempate.
  const tie = o.sleepAlive === false ? [...order.filter((k) => k !== 'sleep'), 'sleep'] : order
  const priority = (k: CaptureKind) => tie.indexOf(k)
  const chosen = [...order].sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0) || priority(a) - priority(b)).slice(0, 2)
  // Con el cronómetro en marcha, el sueño ocupa el sitio de la menos apuntada de las dos.
  if (o.sleepRunning && !chosen.includes('sleep')) chosen[1] = 'sleep'
  const place = (k: CaptureKind) => TILE_ORDER.indexOf(k)
  const [a, b] = chosen.sort((x, y) => place(x) - place(y))
  return ['photo', a, b]
}

/** Los grupos de filas de «+», en su orden. Qué va en cada uno lo dice cada tipo (`capture` de su descripción). */
export type CaptureGroup = 'salud' | 'dia' | 'recuerdos'
const GROUP_LABEL: Record<CaptureGroup, string> = { salud: 'Salud y crecimiento', dia: 'Día a día', recuerdos: 'Recuerdos y papeles' }

const ACTIONS: CaptureSpec[] = ALL_SPECS.flatMap((s) => s.capture ?? [])

/** Si una acción tiene sentido a su edad: `bornOnly`, solo nacida; los meses, ya nacida. */
function possible(a: CaptureSpec, ageMonths: number, born: boolean): boolean {
  if (a.bornOnly && !born) return false
  if (!born) return true
  return (a.fromMonths == null || ageMonths >= a.fromMonths) && (a.untilMonths == null || ageMonths <= a.untilMonths)
}

/**
 * Las filas por grupo, según la etapa: `food` desde los 5 meses (COMPLEMENTARY_START - 1); `past-sleep`,
 * `voice` y `sleep` solo nacida; `monthly` hasta los 36 meses. Lo que es loseta no se repite; lo que no lo es
 * y es posible a su edad está aquí: toda acción posible tiene un sitio en la hoja.
 */
export function captureRows(ageMonths: number, born: boolean, tiles: CaptureKind[]): { label: string; kinds: CaptureKind[] }[] {
  return (Object.keys(GROUP_LABEL) as CaptureGroup[])
    .map((g) => ({ label: GROUP_LABEL[g], kinds: ACTIONS.filter((a) => a.group === g && !tiles.includes(a.kind) && possible(a, ageMonths, born)).map((a) => a.kind) }))
    .filter((g) => g.kinds.length > 0)
}
