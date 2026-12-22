import { Capacitor } from '@capacitor/core'
import { GoogleAuth } from '../native/googleAuth'
import { DRIVE_SCOPE } from './googleDrive'
import { RemoteError } from './remote'

/**
 * Cuenta de Google para la carpeta de Drive (D39, D106).
 * - Android: el servicio de autorización del sistema (plugin `GoogleAuth`). Sin contraseñas ni secretos.
 * - Web: el permiso corto de Google para webs sin servidor (`response_type=token`, por redirección). Dura
 *   una hora; no hay token de renovación ni secreto. Se pide otro sin preguntar (`prompt=none`) al abrir la app
 *   o volver a ella si le quedan menos de 10 min, o en cuanto la página queda tranquila si caduca en uso; como
 *   mucho una vez cada 10 min (D112). Solo si Google no lo da, «Volver a conectar».
 * - Desarrollo: una nube falsa servida por `npm run dev`, con un Google falso para la web
 *   (`/__fakegoogle/auth`), que permite caducar el permiso y simular fallos.
 *
 * Los identificadores de cliente llegan al compilar (`VITE_GOOGLE_WEB_CLIENT_ID`): son públicos, pero
 * cada quien que compile la app pone el de su propio proyecto (`docs/sincronizacion.md`).
 */
export type Backend = 'google' | 'dev'

const WEB_CLIENT_ID = (import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined) ?? ''
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const DEV_AUTH_URL = '/__fakegoogle/auth'
const PENDING_KEY = 'cuaderno.oauth'
/** El permiso de la web (solo el corto, de una hora) y su caducidad, en este navegador. */
export const WEB_TOKEN_KEY = 'cuaderno.google'
/** Cuándo se intentó renovar sin preguntar por última vez en esta pestaña (`sessionStorage`). */
const SILENT_KEY = 'cuaderno.oauth.silent'
/** Como mucho un intento de renovar sin preguntar cada tanto: nunca un ir y venir seguido (D112). */
const SILENT_EVERY_MS = 10 * 60_000
/** Con menos de esto por delante, al volver a la app el permiso se renueva ya, antes de que caduque (D112). */
export const RENEW_BEFORE_MS = 10 * 60_000
/** Margen: un permiso al que le queda menos de esto ya se da por caducado. */
const MARGIN_MS = 60_000

export function syncBackend(): Backend {
  const forced = import.meta.env.VITE_SYNC_BACKEND as string | undefined
  if (forced === 'dev' || forced === 'google') return forced
  if (!import.meta.env.DEV) return 'google'
  // En desarrollo se usa la nube falsa salvo que la web tenga su cliente de Google configurado.
  return !Capacitor.isNativePlatform() && WEB_CLIENT_ID ? 'google' : 'dev'
}

/** Si esta versión puede conectarse (la web necesita su cliente de Google configurado al compilar). */
export function googleAvailable(): boolean {
  return Capacitor.isNativePlatform() || syncBackend() === 'dev' || !!WEB_CLIENT_ID
}

export const NOT_CONFIGURED = 'Esta versión no tiene configurado Google Drive'

// ── Android ────────────────────────────────────────────────────────────────

let nativeToken: string | null = null

/** Traduce lo que contesta el servicio de autorización de Android a un fallo con su salida. */
function nativeAuthError(e: unknown, interactive: boolean): RemoteError {
  const code = String((e as { code?: string })?.code ?? '')
  const msg = String((e as Error)?.message ?? e)
  if (code === 'cancel' || /cancel/i.test(msg)) return new RemoteError('auth', 'Habéis cancelado la conexión con Google')
  // 10 = DEVELOPER_ERROR: el proyecto de Google no conoce esta app (paquete o firma sin registrar).
  if (/^10:|DEVELOPER_ERROR/.test(msg)) return new RemoteError('sin-configurar', NOT_CONFIGURED)
  if (/^7:|network|red\b/i.test(msg)) return new RemoteError('red', 'Sin conexión con Google')
  return new RemoteError('auth', interactive ? `Google no ha dado permiso (${msg})` : 'Google pide volver a conectar la cuenta')
}

export async function nativeAccessToken(force = false, interactive = false): Promise<string> {
  if (nativeToken && !force) return nativeToken
  if (nativeToken && force) await GoogleAuth.clearToken({ token: nativeToken }).catch(() => undefined)
  try {
    const { accessToken } = await GoogleAuth.authorize({ scope: DRIVE_SCOPE, interactive })
    nativeToken = accessToken
    return accessToken
  } catch (e) {
    nativeToken = null
    throw nativeAuthError(e, interactive)
  }
}

export function forgetNativeToken() {
  if (nativeToken) void GoogleAuth.clearToken({ token: nativeToken }).catch(() => undefined)
  nativeToken = null
}

// ── Web ────────────────────────────────────────────────────────────────────

export interface WebTokens {
  accessToken: string
  expiresAt: number
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const redirectUri = (loc: Location = location) => `${loc.origin}${loc.pathname}`

function storage(kind: 'local' | 'session'): Storage | null {
  try {
    return kind === 'local' ? localStorage : sessionStorage
  } catch {
    return null
  }
}

/** La dirección de Google (o del Google falso de desarrollo) que da el permiso corto. */
export function webLoginUrl(o: { state: string; silent: boolean; loginHint?: string | null; redirectUri: string }): string {
  const dev = syncBackend() === 'dev'
  const params = new URLSearchParams({
    client_id: dev ? 'cuaderno-dev' : WEB_CLIENT_ID,
    redirect_uri: o.redirectUri,
    response_type: 'token',
    scope: DRIVE_SCOPE,
    include_granted_scopes: 'true',
    state: o.state,
  })
  // Sin preguntar: si Google necesita a la familia, contesta con un error en vez de enseñar nada.
  if (o.silent) params.set('prompt', 'none')
  else if (!o.loginHint) params.set('prompt', 'select_account')
  if (o.loginHint) params.set('login_hint', o.loginHint)
  return `${dev ? DEV_AUTH_URL : AUTH_URL}?${params}`
}

/** Cómo sale la página hacia Google: en los tests no se navega de verdad. */
export const webNav = { go: (url: string) => location.assign(url) }

/**
 * Va a Google y vuelve (la respuesta la recoge `completeWebLogin`). `silent`: sin enseñar nada, solo para
 * renovar; como mucho una vez cada 10 min (`silentTried`).
 */
export function startWebLogin(o: { silent?: boolean; loginHint?: string | null } = {}): void {
  if (!googleAvailable()) throw new RemoteError('sin-configurar', NOT_CONFIGURED)
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)))
  const silent = !!o.silent
  // En esta pestaña (sessionStorage): dos pestañas que van a Google a la vez no se pisan la respuesta.
  storage('session')?.setItem(PENDING_KEY, JSON.stringify({ state, hash: location.hash, silent }))
  if (silent) storage('session')?.setItem(SILENT_KEY, String(Date.now()))
  webNav.go(webLoginUrl({ state, silent, loginHint: o.loginHint, redirectUri: redirectUri() }))
}

/** Si en esta pestaña se ha intentado renovar sin preguntar hace menos de 10 min (D112). */
export function silentTried(now = Date.now()): boolean {
  const at = Number(storage('session')?.getItem(SILENT_KEY) ?? 0)
  return at > 0 && now - at < SILENT_EVERY_MS
}

let captured: URLSearchParams | null = null
let returnedTo: string | null = null

/** La pantalla desde la que se fue a Google en este arranque (`/ajustes/sincronizar`…), para volver a ella. */
export function googleReturnPath(): string | null {
  return returnedTo
}

/**
 * Antes de que arranque el enrutador (`main.tsx`): si la dirección vuelve de Google con el permiso en el
 * fragmento (`#access_token=…` o `#error=…`), se guarda aquí y la dirección vuelve a la pantalla de antes,
 * para que el enrutador no la tome por una ruta ni quede el permiso en el historial.
 */
export function captureWebLogin(loc: Location = location, hist: Pick<History, 'replaceState'> = history): boolean {
  const h = loc.hash.replace(/^#/, '')
  if (!/(^|&)(access_token|error)=/.test(h) || !/(^|&)state=/.test(h)) return false
  captured = new URLSearchParams(h)
  let back = '#/'
  try {
    back = (JSON.parse(storage('session')?.getItem(PENDING_KEY) ?? 'null') as { hash?: string } | null)?.hash || '#/'
  } catch {
    // Sin lo pendiente, a Hoy.
  }
  hist.replaceState(null, '', `${loc.pathname}${loc.search}${back}`)
  returnedTo = back.replace(/^#/, '').split('?')[0] || '/'
  return true
}

/**
 * Recoge la respuesta de Google guardada por `captureWebLogin`. Devuelve null si la página no volvía de
 * Google. Si Google ha dado el permiso, queda guardado (solo el corto) en este navegador.
 */
export function completeWebLogin(now = Date.now()): { tokens: WebTokens; silent: boolean } | null {
  if (!captured) return null
  const p = captured
  captured = null
  type Pending = { state: string; silent?: boolean }
  let pending: Pending | null
  try {
    pending = JSON.parse(storage('session')?.getItem(PENDING_KEY) ?? 'null') as Pending | null
  } catch {
    pending = null
  }
  storage('session')?.removeItem(PENDING_KEY)
  const silent = !!pending?.silent
  if (!pending || p.get('state') !== pending.state) throw new RemoteError('auth', 'La respuesta de Google no corresponde a esta conexión: volved a intentarlo')
  const error = p.get('error')
  if (error) {
    if (silent) throw new RemoteError('caducado', 'Hay que volver a conectar con Google')
    throw new RemoteError('auth', error === 'access_denied' ? 'Habéis cancelado la conexión con Google' : `Google no ha dado permiso (${error})`)
  }
  const accessToken = p.get('access_token')
  if (!accessToken) throw new RemoteError('auth', 'Google no ha dado permiso')
  // Con el permiso por partes, se puede desmarcar el de Drive: sin él no hay carpeta.
  const scope = p.get('scope')
  if (scope !== null && !scope.split(/\s+/).includes(DRIVE_SCOPE)) throw new RemoteError('auth', 'Falta el permiso de Drive: volved a conectar y dejadlo marcado')
  const seconds = Number(p.get('expires_in') ?? 3600) || 3600
  const tokens = { accessToken, expiresAt: now + seconds * 1000 - MARGIN_MS }
  saveWebToken(tokens)
  return { tokens, silent }
}

function saveWebToken(t: WebTokens) {
  storage('local')?.setItem(WEB_TOKEN_KEY, JSON.stringify(t))
}

/** El permiso guardado en este navegador, si aún vale. */
export function savedWebToken(now = Date.now()): WebTokens | null {
  try {
    const t = JSON.parse(storage('local')?.getItem(WEB_TOKEN_KEY) ?? 'null') as WebTokens | null
    return t && typeof t.accessToken === 'string' && t.expiresAt > now ? t : null
  } catch {
    return null
  }
}

/** Olvida el permiso guardado; con `only`, solo si sigue siendo ese (otra pestaña puede haber guardado uno nuevo). */
export function forgetWebToken(only?: string) {
  if (only && savedWebTokenRaw()?.accessToken !== only) return
  storage('local')?.removeItem(WEB_TOKEN_KEY)
}

function savedWebTokenRaw(): WebTokens | null {
  try {
    return JSON.parse(storage('local')?.getItem(WEB_TOKEN_KEY) ?? 'null') as WebTokens | null
  } catch {
    return null
  }
}

/** La cuenta conectada, para mostrarla en Ajustes. */
export async function accountEmail(token: string): Promise<string | null> {
  if (syncBackend() === 'dev') return null
  try {
    const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) return null
    return ((await res.json()) as { user?: { emailAddress?: string } }).user?.emailAddress ?? null
  } catch {
    return null
  }
}
