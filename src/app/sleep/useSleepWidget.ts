import { useEffect, useRef } from 'react'
import { App as CapApp } from '@capacitor/app'
import { useChild } from '../child'
import { useServices } from '../services'
import { useNav } from '../router'
import { useFeedback } from '../../ui/feedback'
import { SleepWidget, sleepWidgetAvailable } from '../../native/sleepWidget'
import { describeTap, type WidgetTap } from '../../domain/sleepWidget'
import { applyAllWidgetTaps, currentWidgetSnapshot } from './widgetTaps'
import type { Store } from '../../store/records'
import type { Entry, RecordType } from '../../domain/types'
import { listChildren } from '../../domain/children'
import { readWidgetNotify } from './widgetPrefs'
import { syncSleepReminders } from './reminders'
import { to } from '../../domain/paths'

/**
 * El sueño a la vista (D51): al abrir la app (o volver a ella) pasa al cuaderno lo tocado en el
 * widget o en la notificación, con la hora a la que se tocó, y después de cada cambio de sueño le
 * da a Android la foto nueva. Solo en la app de Android.
 */
export function useSleepWidget() {
  const child = useChild()
  const { store } = useServices()
  const { toast } = useFeedback()
  const nav = useNav()
  const latest = useRef({ child, toast, nav })
  latest.current = { child, toast, nav }

  useEffect(() => {
    if (!sleepWidgetAvailable()) return
    let chain = Promise.resolve()
    let alive = true
    // De una en una: pasar la cola y mandar la foto nunca se cruzan.
    const run = (drain: boolean) => {
      chain = chain.then(() => (alive ? sync(store, latest.current, drain) : undefined)).catch(console.error)
    }
    run(true)
    // Con el permiso recién dado, se vuelve a pintar para que salga la notificación.
    void askPermissionOnce(store, latest.current.child.id).then((granted) => granted && run(false), console.error)
    const unsubscribe = store.subscribe((changed) => {
      if (changed.has('sleep') || changed.has('child')) run(false)
    })
    const resume = CapApp.addListener('appStateChange', (s) => s.isActive && run(true))
    // Un botón de la notificación tocado con la app delante: se pasa en el acto.
    const queued = SleepWidget.addListener('queued', () => document.visibilityState === 'visible' && run(true))
    return () => {
      alive = false
      unsubscribe()
      void resume.then((h) => h.remove())
      void queued.then((h) => h.remove())
    }
  }, [store])
}

/**
 * La notificación fija viene encendida (D51). Si Android aún no ha preguntado si Cuaderno puede
 * mostrar notificaciones, se pregunta una vez por arranque; si se dijo que no, no se insiste.
 */
let asked = false
async function askPermissionOnce(store: Store, childId: string): Promise<boolean> {
  if (asked) return false
  asked = true
  if ((await readWidgetNotify(store, childId)) === 'never') return false
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  const p = await LocalNotifications.checkPermissions()
  if (p.display !== 'prompt' && p.display !== 'prompt-with-rationale') return false
  return (await LocalNotifications.requestPermissions()).display === 'granted'
}

async function sync(store: Store, ctx: { child: Entry<'child'>; toast: ReturnType<typeof useFeedback>['toast']; nav: ReturnType<typeof useNav> }, drain: boolean) {
  const { child, toast, nav } = ctx
  const queue = drain ? await SleepWidget.queue() : null
  // Con la app cerrada, Android pasó toques al cuaderno y los subió (D67), o bajó lo del otro móvil (D110), que
  // puede ser de cualquier tipo y de cualquier hijo: lo que se ve se vuelve a leer y los avisos se reprograman.
  if (queue?.background) {
    await store.init()
    const types = await store.db.query<{ type: RecordType }>('SELECT DISTINCT type FROM records')
    store.emit([...types.map((t) => t.type), 'file'])
    for (const c of await listChildren(store)) void syncSleepReminders(store, c)
  }
  // Cada toque, al niño de la foto que se veía al tocarlo (017), aunque ahora esté abierto otro. La foto nueva, la del
  // abierto: al cambiar de niño la app se monta de nuevo y el widget pasa a enseñarlo.
  const taps: WidgetTap[] = queue ? queue.taps : []
  const { applied, skipped, handled, changed } = await applyAllWidgetTaps(store, taps)
  const snapshot = await currentWidgetSnapshot(store, child)
  if (handled.length) await SleepWidget.ack({ ids: handled.map((t) => t.id), snapshot })
  else await SleepWidget.update({ snapshot })

  for (const c of changed) void syncSleepReminders(store, c)
  const ver = { label: 'Ver', opens: true as const, run: () => nav.push(to.sleep()) }
  if (skipped.length) toast(`Del widget, algo no encajaba con lo apuntado: ${skipped[0]}`, ver)
  else if (applied.length === 1) toast(`Desde el widget: ${describeTap(applied[0])}`, ver)
  else if (applied.length > 1) toast(`Desde el widget: ${applied.length} cambios del sueño, el último ${describeTap(applied[applied.length - 1])}`, ver)
}
