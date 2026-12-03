import { Capacitor, registerPlugin } from '@capacitor/core'

/**
 * La pantalla encendida mientras está abierta «Enseñar» (006 P7; plan.md › «Enseñar»). En Android, el plugin propio
 * `Screen` (`ScreenPlugin.java`, `FLAG_KEEP_SCREEN_ON`); en la web, `navigator.wakeLock` si el navegador lo tiene, y si
 * no, nada (la pantalla se apaga como siempre). Nunca falla: si no se puede, el resumen se enseña igual.
 */

interface ScreenNative {
  keepOn(o: { on: boolean }): Promise<void>
}
interface WakeLockSentinelLike {
  release(): Promise<void>
  addEventListener?(type: 'release', cb: () => void): void
}
type WakeLockNav = Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } }

const native = registerPlugin<ScreenNative>('Screen')
let sentinel: WakeLockSentinelLike | null = null
/** Lo último que se ha pedido: si se cierra antes de que llegue el bloqueo, se suelta en cuanto llega. */
let wanted = false

export const Screen = {
  async keepOn(on: boolean): Promise<void> {
    try {
      if (Capacitor.isNativePlatform()) return await native.keepOn({ on })
      const wake = (navigator as WakeLockNav).wakeLock
      wanted = on
      if (on) {
        if (!wake || sentinel) return
        const s = await wake.request('screen')
        if (!wanted) return await s.release()
        sentinel = s
        // El navegador lo suelta solo al esconder la pestaña: entonces se puede volver a pedir.
        s.addEventListener?.('release', () => {
          if (sentinel === s) sentinel = null
        })
      } else {
        const s = sentinel
        sentinel = null
        await s?.release()
      }
    } catch {
      // Sin permiso, con la pestaña escondida o sin el plugin: la pantalla se apaga como siempre.
    }
  },
}
