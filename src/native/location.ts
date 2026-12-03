import { Capacitor } from '@capacitor/core'
import type { Geo } from '../domain/types'

/**
 * Ubicación del móvil al guardar un recuerdo (D35, revisada en U3-04): la precisa, para el mapa de
 * recuerdos y los álbumes de viajes. Android pide el permiso la primera vez; si solo se concede la
 * aproximada, se usa esa. Se redondea a 5 decimales (un metro) y nunca sale del móvil (salvo en las
 * copias, cifradas).
 * En el móvil usa la ubicación combinada de Android (plugin de Capacitor): la del WebView depende de un
 * proveedor de red que no siempre está.
 */
export const META_GEO = 'geo'

const round = (v: number) => Math.round(v * 100000) / 100000

export async function currentGeo(timeoutMs = 15000): Promise<Geo | null> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Geolocation } = await import('@capacitor/geolocation')
      let status = await Geolocation.checkPermissions()
      if (status.location !== 'granted') status = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] })
      const precise = status.location === 'granted'
      if (!precise && status.coarseLocation !== 'granted') return null
      // Una posición reciente (2 min) vale; si no, se pide una nueva con el GPS.
      const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: precise, timeout: timeoutMs, maximumAge: 2 * 60 * 1000 })
      return { lat: round(p.coords.latitude), lon: round(p.coords.longitude) }
    }
  } catch {
    return null
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) return null
  return new Promise((resolve) => {
    const done = setTimeout(() => resolve(null), timeoutMs + 500)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(done)
        resolve({ lat: round(p.coords.latitude), lon: round(p.coords.longitude) })
      },
      () => {
        clearTimeout(done)
        resolve(null)
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 2 * 60 * 1000 },
    )
  })
}
