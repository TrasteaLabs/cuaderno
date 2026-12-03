import type { Store } from '../../store/records'
import { DEFAULT_WIDGET_NOTIFY, META_SLEEP_WIDGET, type WidgetNotify } from '../../domain/sleepWidget'
import { readChildMeta, writeChildMeta } from '../childMeta'

/** Cuándo se ve la notificación fija del sueño (D51): siempre, solo dormida o nunca. Es de este móvil y de cada niño (017). */
export async function readWidgetNotify(store: Store, childId: string): Promise<WidgetNotify> {
  const raw = await readChildMeta(store, META_SLEEP_WIDGET, childId)
  if (!raw) return DEFAULT_WIDGET_NOTIFY
  try {
    const v = (JSON.parse(raw) as { notify?: WidgetNotify }).notify
    return v === 'always' || v === 'asleep' || v === 'never' ? v : DEFAULT_WIDGET_NOTIFY
  } catch {
    return DEFAULT_WIDGET_NOTIFY
  }
}

export async function writeWidgetNotify(store: Store, childId: string, notify: WidgetNotify) {
  await writeChildMeta(store, META_SLEEP_WIDGET, childId, JSON.stringify({ notify }))
}
