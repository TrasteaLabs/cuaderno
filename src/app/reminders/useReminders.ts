import { useEffect, useRef } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { listChildren, useChild, useSiblings } from '../child'
import { useServices } from '../services'
import { openPathFromOutside, useNav } from '../router'
import { ROUTES } from '../routes'
import { alreadyGivenText } from '../../domain/medication'
import { isKnownPath, type Path } from '../../domain/paths'
import { useFeedback } from '../../ui/feedback'
import type { RecordType } from '../../domain/types'
import { closeCovers, hasUnsaved } from '../../ui/back'
import { DISCARD } from '../leaving'
import { useNotebook } from '../notebook'
import { DEMO_OFFSET } from './childSlot'
import { replaceRange } from './notify'
import { DOSE_ACTION_TYPE, giveDose, syncCalendarReminders, syncMedicationReminders } from './sync'
import { syncSleepReminders } from '../sleep/reminders'
import { syncFoodReminders } from '../food/foodReminders'
import type { Entry } from '../../domain/types'
import type { Store } from '../../store/records'

const MED_TYPES: (RecordType | 'file')[] = ['medication', 'dose', 'child']
const CAL_TYPES: (RecordType | 'file')[] = ['health', 'vaccine', 'procedure', 'contact', 'child', 'monthly', 'daily']
const SLEEP_TYPES: (RecordType | 'file')[] = ['sleep', 'child']
const FOOD_TYPES: (RecordType | 'file')[] = ['food_try', 'child']

type Which = 'med' | 'cal' | 'sleep' | 'food'
const SYNC: Record<Which, (store: Store, child: Entry<'child'>) => Promise<void>> = {
  med: syncMedicationReminders,
  cal: syncCalendarReminders,
  sleep: syncSleepReminders,
  food: syncFoodReminders,
}

/**
 * Qué abre el toque de un aviso: su pantalla (si aún existe; una ruta de una versión anterior puede no tenerla, y se
 * queda en Hoy) y, si es de un hermano, antes a él (017). Sin `childId` (los de antes), es del abierto.
 */
export function tapTarget(extra: Record<string, string>, openId: string, children: { id: string }[]): { child: string | null; path: Path | null } {
  const path = extra.path && isKnownPath(ROUTES, extra.path) ? extra.path : null
  const other = extra.childId && extra.childId !== openId && children.some((c) => c.id === extra.childId) ? extra.childId : null
  return { child: other, path }
}

/** La pantalla del aviso de un hermano, para cuando ya esté abierto (017): tocarlo cambia de niño y la app se monta de nuevo. */
let pendingPath: Path | null = null

/** Un aviso tocado; `given`, su botón «Dada»; `demo`, del cuaderno de prueba. */
interface Tap {
  given: boolean
  demo: boolean
  extra: Record<string, string>
}

/** Uno del cuaderno real tocado con el de prueba abierto, para cuando ya esté abierto el real. */
let pendingTap: Tap | null = null

/**
 * Avisos de medicación y calendario (D45). Se recalculan al abrir la app, al volver a ella y con
 * cada cambio de lo que los decide, también lo que llega del otro móvil. Al tocar un aviso se abre
 * lo suyo; el botón «Dada» de una toma la apunta sin más.
 *
 * Con hermanos (017), los de todos, no solo los del abierto: cada uno en su tramo de ids (`childSlot.ts`). Tocar el
 * aviso de otro lo abre a él (y después lo suyo). Los del cuaderno de prueba van aparte (`DEMO_OFFSET`): con él abierto
 * siguen los del real, y tocar uno vuelve al real.
 */
export function useReminders() {
  const { store, notebook } = useServices()
  const child = useChild()
  const nav = useNav()
  const { toast, confirm } = useFeedback()
  const { children, switchTo } = useSiblings()
  const { switchTo: openNotebook } = useNotebook()
  const latest = useRef({ child, nav, toast, confirm, children, switchTo, openNotebook })
  latest.current = { child, nav, toast, confirm, children, switchTo, openNotebook }

  // Lo que quedó por abrir al tocar el aviso de un hermano: ya está abierto.
  useEffect(() => {
    const path = pendingPath
    pendingPath = null
    if (path && isKnownPath(ROUTES, path)) openPathFromOutside(latest.current.nav, path)
  }, [])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const timers: Record<Which, number | undefined> = { med: undefined, cal: undefined, sleep: undefined, food: undefined }
    // Los cambios llegan a ráfagas (una visita con sus medicinas, una sincronización): se agrupan.
    const later = (which: Which) => {
      window.clearTimeout(timers[which])
      timers[which] = window.setTimeout(() => {
        void (async () => {
          // Con el real abierto, los que dejó el cuaderno de prueba se quitan.
          if (which === 'med' && notebook === 'real') await replaceRange(DEMO_OFFSET, Infinity, [])
          for (const c of await listChildren(store)) await SYNC[which](store, c)
        })().catch(console.error)
      }, 1500)
    }
    const all = () => {
      later('med')
      later('cal')
      later('sleep')
      later('food')
    }
    void LocalNotifications.registerActionTypes({ types: [{ id: DOSE_ACTION_TYPE, actions: [{ id: 'given', title: 'Dada' }] }] }).catch(console.error)
    all()
    const unsub = store.subscribe((types) => {
      if (MED_TYPES.some((t) => types.has(t))) later('med')
      if (CAL_TYPES.some((t) => types.has(t))) later('cal')
      if (SLEEP_TYPES.some((t) => types.has(t))) later('sleep')
      if (FOOD_TYPES.some((t) => types.has(t))) later('food')
    })
    // Al volver a la app, como antes de haber hermanos, solo tomas y calendario: recalcular el sueño o la comida quitaría
    // de la barra un aviso suyo que ya está a la vista. Esos dos van al abrir y con cada cambio de lo suyo.
    // Salvo si se acaba de dar el permiso en los ajustes de Android: entonces no había ninguno y van todos.
    let allowed: boolean | undefined
    const permission = async () => (await LocalNotifications.checkPermissions()).display === 'granted'
    void permission().then((p) => (allowed ??= p), console.error)
    const resume = CapApp.addListener('resume', () => {
      later('med')
      later('cal')
      void permission().then((p) => {
        if (p && allowed === false) all()
        allowed = p
      }, console.error)
    })
    const onTap = async (tap: Tap) => {
      const { extra } = tap
      const given = tap.given && extra.medId
      if (tap.demo !== (notebook === 'prueba')) {
        // Uno de prueba que quedó en la barra: ese cuaderno ya no está abierto.
        if (tap.demo || (!given && !(await mayLeave(true)))) return
        pendingTap = tap
        latest.current.openNotebook('real')
        return
      }
      if (given) {
        const med = await store.get<'medication'>(extra.medId)
        if (med && !med.deletedAt) {
          const { already } = await giveDose(store, med, { slot: extra.slot })
          latest.current.toast(already ? alreadyGivenText(already, new Date()) : `Toma de ${med.data.name} apuntada`)
        }
        return
      }
      const { child: open, children: kids, switchTo: switchChild } = latest.current
      const go = tapTarget(extra, open.id, kids)
      if ((!go.child && !go.path) || !(await mayLeave(!!go.child))) return
      // Lo que se va a abrir, a la vista: una hoja o el visor lo taparían.
      closeCovers()
      if (go.child) {
        pendingPath = go.path
        switchChild(go.child)
      } else if (go.path) openPathFromOutside(latest.current.nav, go.path)
    }
    /** Sin preguntar no se pierde lo escrito en una hoja ni, al cambiar de niño o de cuaderno (`everything`), en un formulario. */
    const mayLeave = async (everything: boolean) => !hasUnsaved(everything) || (await latest.current.confirm(DISCARD))
    const action = LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
      void onTap({ given: a.actionId === 'given', demo: a.notification.id >= DEMO_OFFSET, extra: (a.notification.extra ?? {}) as Record<string, string> }).catch(console.error)
    })
    const waiting = pendingTap
    pendingTap = null
    if (waiting) void onTap(waiting).catch(console.error)
    return () => {
      unsub()
      for (const t of Object.values(timers)) window.clearTimeout(t)
      void resume.then((s) => s.remove())
      void action.then((s) => s.remove())
    }
  }, [store, notebook])
}
