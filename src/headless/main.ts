import type { HeadlessNative } from '../store/db/headlessDriver'
import { runHeadless, type HeadlessMode, type HeadlessResult } from './run'

/**
 * Con la app cerrada (D67 y D110): Android abre esta página en un WebView sin pantalla, tras tocar el widget
 * o la notificación del sueño (`toques`) o cada 15 minutos con la sincronización conectada
 * (`headless.html?modo=al-dia`). Lo que hace cada modo está en `run.ts`.
 */
const native = (window as unknown as { CuadernoNative?: HeadlessNative }).CuadernoNative
const mode: HeadlessMode = new URLSearchParams(location.search).get('modo') === 'al-dia' ? 'al-dia' : 'toques'

if (native) {
  runHeadless(native, mode).then(
    (r) => native.finish(JSON.stringify(r)),
    (e: unknown) => native.finish(JSON.stringify({ applied: 0, skipped: 0, received: 0, sent: 0, state: 'error', error: String((e as Error)?.message ?? e) } satisfies HeadlessResult)),
  )
}
