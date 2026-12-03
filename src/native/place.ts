import { Capacitor, registerPlugin } from '@capacitor/core'
import type { Geo } from '../domain/types'

export interface Address {
  feature?: string | null
  street?: string | null
  number?: string | null
  area?: string | null
  locality?: string | null
  region?: string | null
  country?: string | null
}

const Place = registerPlugin<{ name(o: { lat: number; lon: number }): Promise<Address> }>('Place')

/**
 * Un nombre corto para «Dónde» (U4-01): el sitio si tiene nombre propio (un parque, un hospital), y si
 * no, la calle; con la localidad detrás. «Hospital Virgen del Rocío, Sevilla», «Calle Sierpes, Sevilla».
 */
export function placeLabel(a: Address): string | null {
  const clean = (s?: string | null) => (s ?? '').trim()
  const feature = clean(a.feature)
  const street = clean(a.street)
  const locality = clean(a.locality) || clean(a.region)
  // El «nombre» de una dirección suele ser su número o la calle repetida: eso no es un sitio con nombre.
  const named = feature && !/^\d/.test(feature) && feature !== street && feature !== clean(a.number) && !feature.includes(street || '\u0000')
  const first = named ? feature : street || clean(a.area)
  const parts = [first, locality].filter(Boolean)
  return parts.length ? [...new Set(parts)].join(', ') : clean(a.country) || null
}

/** Nombre del sitio de unas coordenadas, con el servicio de direcciones del móvil. Null si no se puede. */
export async function placeName(geo: Geo): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null
  try {
    return placeLabel(await Place.name({ lat: geo.lat, lon: geo.lon }))
  } catch {
    return null
  }
}
