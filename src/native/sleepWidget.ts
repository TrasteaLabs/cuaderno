import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { WidgetSnapshot, WidgetTap } from '../domain/sleepWidget'

/**
 * El sueño a la vista (D51): el widget de la pantalla de inicio y la notificación fija, en Android
 * (`SleepWidgetPlugin.java`). La app le da la foto del estado y recoge lo tocado.
 */
interface SleepWidgetNative {
  /**
   * Lo tocado en el widget o la notificación que aún no ha pasado al cuaderno. `background`: con la app
   * cerrada, Android ha escrito en el cuaderno desde la última vez (D67).
   */
  queue(): Promise<{ taps: WidgetTap[]; background?: boolean }>
  /** Quita de la cola lo ya pasado al cuaderno y pone la foto nueva, todo a la vez. */
  ack(o: { ids: string[]; snapshot: WidgetSnapshot }): Promise<void>
  /** Pone la foto nueva (la cola sigue igual). */
  update(o: { snapshot: WidgetSnapshot }): Promise<void>
  /** Programa (`on`) o quita la vuelta de cada 15 minutos con la app cerrada (D110). */
  catchUp(o: { on: boolean }): Promise<void>
  addListener(event: 'queued', fn: () => void): Promise<PluginListenerHandle>
}

export const SleepWidget = registerPlugin<SleepWidgetNative>('SleepWidget')

/** Solo existe en la app de Android: en la web (el iPhone) no hay widget ni notificación fija. */
export const sleepWidgetAvailable = () => Capacitor.getPlatform() === 'android'

/**
 * Con la sincronización conectada, Android mira la carpeta cada 15 minutos con la app cerrada y pone el
 * widget al día con lo del otro móvil (D110); al desconectarla, deja de hacerlo. Sigue el estado de la
 * sincronización mientras la app está abierta. Devuelve cómo dejar de seguirlo.
 */
export function keepWidgetCaughtUp(sync: { getStatus(): { backend: unknown }; subscribe(fn: (s: { backend: unknown }) => void): () => void }, native: Pick<SleepWidgetNative, 'catchUp'> = SleepWidget): () => void {
  let last: boolean | null = null
  const apply = (on: boolean) => {
    if (on === last) return
    last = on
    native.catchUp({ on }).catch(console.error)
  }
  apply(!!sync.getStatus().backend)
  return sync.subscribe((s) => apply(!!s.backend))
}
