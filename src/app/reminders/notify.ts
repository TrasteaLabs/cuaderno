import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

/**
 * La «J.» monocroma de la barra de estado (`res/drawable/ic_stat_cuaderno.xml`) y su color (H10):
 * los avisos en el salvia de la acción (`--accent`) y los del sueño en el índigo de la noche, el del
 * widget (`widget_accent`). Un test comprueba que siguen iguales a sus fuentes.
 */
export const NOTICE_ICON = 'ic_stat_cuaderno'
export const NOTICE_COLOR = { avisos: '#3F6B4C', sueno: '#5E6AD2' } as const

/**
 * ¿Se pueden programar avisos? Solo se pide el permiso si Android aún lo puede preguntar (`prompt`): con `denied` se
 * vuelve a pedir a cada `resume` y el cuadro del sistema (`GrantPermissionsActivity`) pausa la app, vuelve a saltar
 * `resume` y así sin fin (cada ~1,5 s; cortaba la lectura en voz alta, 2.6.0). Quien quiera avisos los activa en Ajustes.
 */
export async function canNotify(): Promise<boolean> {
  const perm = await LocalNotifications.checkPermissions()
  if (perm.display === 'granted') return true
  if (perm.display !== 'prompt' && perm.display !== 'prompt-with-rationale') return false
  return (await LocalNotifications.requestPermissions()).display === 'granted'
}

/** Un aviso local por programar. */
export interface Planned {
  id: number
  title: string
  body: string
  at: Date
  /** Lo que lleva el aviso para abrir la pantalla correcta al tocarlo (`path`) o dar una toma. */
  extra?: Record<string, string>
  actionTypeId?: string
  /** A su hora exacta (las tomas), si Android lo permite. */
  exact?: boolean
}

/**
 * Sustituye los avisos de un rango de ids por los de `plan`. Los de cada módulo viven en su rango,
 * así recalcular uno no toca los demás. Solo pide permiso si hay algo que avisar.
 */
export async function replaceRange(min: number, max: number, plan: Planned[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const pending = await LocalNotifications.getPending()
  const ours = pending.notifications.filter((n) => n.id >= min && n.id < max)
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) })
  const now = Date.now()
  const future = plan.filter((p) => p.id >= min && p.id < max && p.at.getTime() > now + 30_000)
  if (!future.length) return
  if (!(await canNotify())) return
  // Sin el permiso de alarmas exactas, Android lo entrega con unos minutos de margen (nunca se manda
  // a la familia a Ajustes del sistema por esto).
  const exactOk = future.some((p) => p.exact) ? (await LocalNotifications.checkExactNotificationSetting().catch(() => ({ exact_alarm: 'denied' }))).exact_alarm === 'granted' : false
  await LocalNotifications.schedule({
    notifications: future.map((p) => ({
      id: p.id,
      title: p.title,
      body: p.body,
      schedule: { at: p.at, allowWhileIdle: true },
      extra: p.extra,
      actionTypeId: p.actionTypeId,
      isExactNotification: !!p.exact && exactOk,
      smallIcon: NOTICE_ICON,
      iconColor: NOTICE_COLOR.avisos,
    })),
  })
}
