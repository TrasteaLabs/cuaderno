import { addDays, today } from '../../domain/dates'
import type { Store } from '../../store/records'
import { photoGeo } from '../../store/media'
import { currentGeo, META_GEO } from '../../native/location'

/** ¿Guardar dónde se hacen los recuerdos en este móvil? Activado salvo que se quite en Ajustes (D35). */
async function geoEnabled(store: Store): Promise<boolean> {
  return (await store.getMeta(META_GEO)) !== 'no'
}

/**
 * Ubicación de un recuerdo al guardarlo (D35, revisada en U3-04): cualquier recuerdo, con fotos o sin
 * ellas (momentos, hitos, cartas, la foto del mes y la del día, entrevistas). La de sus fotos si la traen; si no, y
 * es un recuerdo de hoy o de ayer, la del móvil. Un recuerdo antiguo apuntado desde casa no se queda
 * con la de casa. Con `geo: null`, la quitó la familia: se queda sin ella.
 */
async function geoFor(store: Store, draft: { type: string; date: string | null; data: unknown }, isNew: boolean): Promise<{ lat: number; lon: number } | null> {
  const d = draft.data as { files?: string[]; geo?: unknown }
  if (!['note', 'milestone', 'monthly', 'daily', 'interview'].includes(draft.type) || d.geo !== undefined) return null
  if (!(await geoEnabled(store))) return null
  for (const id of d.files ?? []) {
    const g = photoGeo.get(id)
    if (g) return g
  }
  if (!isNew || !draft.date || draft.date < addDays(today(), -1)) return null
  return currentGeo()
}

/** Añade la ubicación a un recuerdo recién guardado, si la hay. Nunca falla: sin ubicación, no pasa nada. */
export async function attachGeo(store: Store, id: string, draft: { type: string; date: string | null; data: unknown }, isNew: boolean): Promise<void> {
  try {
    const geo = await geoFor(store, draft, isNew)
    if (!geo) return
    const e = await store.get(id)
    if (!e || (e.data as { geo?: unknown }).geo !== undefined) return
    await store.update(id, { data: { ...e.data, geo } as never })
  } catch {
    // Sin ubicación.
  }
}
