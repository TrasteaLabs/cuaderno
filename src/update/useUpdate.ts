import { useSyncExternalStore } from 'react'
import { createUpdater, type UpdateView, type Updater } from './updater'
import { RELEASES_API_URL } from './releases'
import { updaterAvailable, updaterNative } from '../native/updater'

/**
 * El actualizador de la app (021), uno para toda ella. En la web no hace nada (`enabled: false`). Con `npm run dev`,
 * «Cuaderno dev» pregunta al GitHub de mentira del servidor de desarrollo (`/__fakegithub`, `vite.config.ts`).
 */
let instance: Updater | null = null
export function appUpdater(): Updater {
  instance ??= createUpdater({
    fetch: (...a) => fetch(...a),
    native: updaterAvailable() ? updaterNative : null,
    storage: safeStorage(),
    now: () => Date.now(),
    apiUrl: import.meta.env.DEV ? `${location.origin}/__fakegithub/releases` : RELEASES_API_URL,
    devServer: import.meta.env.DEV,
  })
  return instance
}

function safeStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** `__demo.update(…)` (solo en desarrollo y en `perf`): pinta Actualizaciones en cualquier estado, también en la web. */
let demoView: UpdateView | null = null
const demoListeners = new Set<() => void>()
export function forceUpdateView(v: UpdateView | null) {
  demoView = v
  demoListeners.forEach((cb) => cb())
}
export const isUpdateForced = () => demoView !== null

const subscribe = (cb: () => void) => {
  demoListeners.add(cb)
  const off = appUpdater().subscribe(cb)
  return () => {
    demoListeners.delete(cb)
    off()
  }
}
const snapshot = () => demoView ?? appUpdater().get()

export function useUpdate(): UpdateView {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
