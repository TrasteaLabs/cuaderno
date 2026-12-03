import { Capacitor } from '@capacitor/core'

/** Cada cuánto se busca una versión nueva con la app abierta. */
const CHECK_EVERY_MS = 30 * 60_000

let registration: ServiceWorkerRegistration | undefined
/** Se ha pedido desde Ajustes: la recarga no espera a volver a una pestaña. */
let asked = false
/** La versión nueva ya ha tomado el control y falta recargar. */
let pending = false

/** Hay versión web que actualizar (no en la APK ni en desarrollo). */
export const isWebApp = () => !Capacitor.isNativePlatform() && !import.meta.env.DEV && 'serviceWorker' in navigator

/**
 * Versión web instalada en el iPhone (D39): la app se guarda para abrir sin conexión y se pide al
 * navegador que no borre sus datos si le falta espacio. En Android (la APK) y en desarrollo, nada.
 *
 * Actualización sola (D43): iOS no recarga la app al volver a ella, así que se busca versión nueva
 * al abrir, al volver y cada media hora. Cuando la nueva toma el control, la página se recarga en
 * cuanto es seguro: en una pestaña, sin hojas abiertas ni nada escribiéndose.
 */
export function setupWebApp() {
  if (Capacitor.isNativePlatform() || import.meta.env.DEV) return
  if (isWebApp()) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`)
        .then(keepUpdated)
        .catch((e) => console.error(e))
    })
  }
  void navigator.storage?.persist?.().catch(() => undefined)
}

/**
 * «Buscar actualización» en Ajustes: mira ahora si hay versión nueva. Si la hay, se instala y la página
 * se recarga en cuanto no haya nada a medias (aquí, aunque esté en Ajustes encima de otra pestaña).
 */
export async function checkForUpdate(): Promise<'latest' | 'found' | 'offline'> {
  const reg = registration ?? (await navigator.serviceWorker.getRegistration())
  if (!reg) return 'offline'
  try {
    await reg.update()
  } catch {
    return 'offline'
  }
  if (!pending && !reg.installing && !reg.waiting) return 'latest'
  asked = true
  return 'found'
}

function keepUpdated(reg: ServiceWorkerRegistration) {
  registration = reg
  const check = () => void reg.update().catch(() => undefined)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check()
  })
  setInterval(() => {
    if (document.visibilityState === 'visible') check()
  }, CHECK_EVERY_MS)

  // La primera instalación también cambia de controlador, pero ahí no hay nada que recargar.
  let hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true
      return
    }
    pending = true
    reloadWhenSafe()
  })

  function reloadWhenSafe() {
    if (!pending) return
    if (isSafeToReload(asked)) {
      pending = false
      location.reload()
      return
    }
    setTimeout(reloadWhenSafe, 2_000)
  }
}

/**
 * Nada que se pueda perder: en una pestaña raíz, sin hojas ni visores, y sin un campo con el cursor.
 * Si se ha pedido la actualización, vale cualquier pantalla: las pantallas no guardan nada a medias.
 */
export function isSafeToReload(anyScreen = false): boolean {
  const depth = typeof history.state?.depth === 'number' ? history.state.depth : 0
  if (depth > 0 && !anyScreen) return false
  if (document.querySelector('[role="dialog"]')) return false
  const el = document.activeElement
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return false
  if (el instanceof HTMLElement && el.isContentEditable) return false
  return true
}
