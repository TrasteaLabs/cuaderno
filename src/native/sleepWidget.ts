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
  addListener(event: 'queued', fn: () => void): Promise<PluginListenerHandle>
}

export const SleepWidget = registerPlugin<SleepWidgetNative>('SleepWidget')

/** Solo existe en la app de Android: en la web (el iPhone) no hay widget ni notificación fija. */
export const sleepWidgetAvailable = () => Capacitor.getPlatform() === 'android'
