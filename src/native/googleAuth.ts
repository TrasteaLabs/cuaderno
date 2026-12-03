import { registerPlugin } from '@capacitor/core'

/**
 * Plugin propio `GoogleAuth` (Java, D39): pide a Google permiso para la carpeta de Drive de la app con
 * el servicio de autorización de Android. Devuelve un token de acceso; Android lo renueva solo, sin
 * volver a preguntar, mientras no se retire el permiso.
 */
interface GoogleAuthPlugin {
  authorize(opts: { scope: string; interactive: boolean }): Promise<{ accessToken: string }>
  /** Olvida el token guardado en el móvil (al desconectar o si Drive lo rechaza). */
  clearToken(opts: { token: string }): Promise<void>
}

export const GoogleAuth = registerPlugin<GoogleAuthPlugin>('GoogleAuth')
