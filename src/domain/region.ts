import { REGIONS, type PlanId, type Region } from '../content/calendarios/base'
import { TERRITORIES, type Territory } from '../content/ayudas/base'
import type { Store } from '../store/records'
import { listChildren } from './children'
import type { Entry } from './types'

export { REGIONS, TERRITORIES, type PlanId, type Region, type Territory }

/**
 * Dónde vive la familia (018, D104), sin saber de vacunas: lo usarán las ayudas y los trámites (019). Se guarda en
 * `vaccinePlan` del `child` (es de la casa, el mismo en todos los hijos). `null`: no lo han dicho («Prefiero no
 * decirlo», el común) o es un valor que esta versión no conoce. Un cuaderno de antes, sin valor, es Andalucía.
 *
 * En el País Vasco, además, su territorio histórico (019), en `foralTerritory`: ver `homeOf`.
 */
export function regionOf(child: Pick<Entry<'child'>, 'data'>): Region | null {
  const v = child.data.vaccinePlan
  if (v == null) return 'andalucia'
  return (REGIONS as readonly string[]).includes(v) ? (v as Region) : null
}

/** Dónde vive la familia para las ayudas y los trámites (019): el territorio y, en el País Vasco, el histórico. */
export interface Home {
  region: Region | null
  /** Solo con `region === 'pais-vasco'`; `null` si no lo han dicho (o es un valor que esta versión no conoce). */
  territory: Territory | null
}

export function homeOf(child: Pick<Entry<'child'>, 'data'>): Home {
  const region = regionOf(child)
  const t = child.data.foralTerritory
  const territory = region === 'pais-vasco' && (TERRITORIES as readonly string[]).includes(t ?? '') ? (t as Territory) : null
  return { region, territory }
}

/** Los nombres para la familia, en el orden de la lista del alta: comunidades por orden alfabético, Ceuta y Melilla. */
export const REGION_NAMES: Record<Region, string> = {
  andalucia: 'Andalucía',
  aragon: 'Aragón',
  asturias: 'Asturias',
  baleares: 'Illes Balears',
  canarias: 'Canarias',
  cantabria: 'Cantabria',
  'castilla-la-mancha': 'Castilla-La Mancha',
  'castilla-y-leon': 'Castilla y León',
  cataluna: 'Cataluña',
  'comunitat-valenciana': 'Comunitat Valenciana',
  extremadura: 'Extremadura',
  galicia: 'Galicia',
  'la-rioja': 'La Rioja',
  madrid: 'Comunidad de Madrid',
  murcia: 'Región de Murcia',
  navarra: 'Navarra',
  'pais-vasco': 'País Vasco',
  ceuta: 'Ceuta',
  melilla: 'Melilla',
}

/** Lo que enseña la app de dónde viven: el territorio o, si no lo han dicho, «Sin indicar». */
export function homeLabel(child: Pick<Entry<'child'>, 'data'>): string {
  const r = regionOf(child)
  return r ? REGION_NAMES[r] : 'Sin indicar'
}

/**
 * Lo que hereda un hijo nuevo (017): el de sus hermanos, el del primero creado. Un cuaderno de antes, sin valor, es
 * Andalucía: se escribe explícito. Sin hermanos (no pasa al añadir), el común.
 */
export function inheritedHome(siblings: Entry<'child'>[]): PlanId {
  if (!siblings.length) return 'comun'
  const v = siblings[0].data.vaccinePlan
  if (v == null) return 'andalucia'
  return (v === 'comun' || (REGIONS as readonly string[]).includes(v) ? v : 'comun') as PlanId
}

/** El territorio histórico que hereda un hijo nuevo (019): el del primero, si viven en el País Vasco. */
export function inheritedTerritory(siblings: Entry<'child'>[]): Territory | undefined {
  return siblings.length ? (homeOf(siblings[0]).territory ?? undefined) : undefined
}

/**
 * Cambiar dónde viven (la Ficha): es de la casa, se escribe en todos los hijos del cuaderno, en una sola transacción.
 * Solo toca `vaccinePlan` y `foralTerritory` (este, solo en el País Vasco; fuera se quita), con el resto de cada
 * `child` como esté en el almacén; los que ya lo tienen no se reescriben. Las vacunas y los trámites apuntados no se
 * tocan: lo que no está donde viven ahora se ve aparte («Fuera de este calendario», «Otras que apuntasteis»).
 */
export async function saveHome(store: Store, plan: PlanId, territory: Territory | null = null): Promise<number> {
  const foral = plan === 'pais-vasco' ? (territory ?? undefined) : undefined
  const same = (c: Entry<'child'>) => c.data.vaccinePlan === plan && c.data.foralTerritory === foral
  const children = await listChildren(store)
  const stale = children.filter((c) => !same(c))
  if (!stale.length) return 0
  // Cada hijo se relee dentro de la transacción: un cambio llegado por sincronización entre la lista y la escritura
  // (su nombre, su centro de salud) no se pisa con la copia de antes.
  return store.batch(async (tx) => {
    let n = 0
    for (const c of stale) {
      const fresh = await store.get<'child'>(c.id, tx)
      if (!fresh || same(fresh)) continue
      const { foralTerritory: _drop, ...rest } = fresh.data
      await store.update<'child'>(c.id, { data: { ...rest, vaccinePlan: plan, ...(foral ? { foralTerritory: foral } : {}) } }, tx)
      n++
    }
    return n
  }, ['child'])
}
