import { useEffect, useRef } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useChild } from '../child'
import { useServices } from '../services'
import { useNav } from '../router'
import { runningSleep } from '../../domain/sleep'
import { useSleepToggle } from './useSleepToggle'
import { to } from '../../domain/paths'

const SLEEP_URL = 'cuaderno://sueno/alternar'
/** Tocar el widget o la notificación fija del sueño (D51) fuera de sus botones. */
const SLEEP_TODAY_URL = 'cuaderno://sueno/hoy'
/** La URL de arranque se atiende una sola vez por proceso (no en cada montaje). */
let launchHandled = false

/**
 * Acceso directo del icono «Se ha dormido / despertado» (IDEA-01): pone en marcha o para el
 * cronómetro de sueño y deja la app en Hoy, donde se ve el resultado. El widget y la notificación
 * fija del sueño (D51) abren «Sueño de hoy».
 */
export function useSleepShortcut() {
  const child = useChild()
  const { store } = useServices()
  const nav = useNav()
  const toggle = useSleepToggle()
  // Siempre la última versión de la acción, sin volver a registrar el oyente.
  const act = useRef<() => Promise<void>>(async () => undefined)
  act.current = async () => {
    if (child.data.born === false) return
    nav.setTab('hoy')
    await toggle(await runningSleep(store, child.id))
  }
  const openToday = useRef<() => void>(() => undefined)
  openToday.current = () => {
    if (child.data.born === false || nav.stack.at(-1)?.path === '/sueno-hoy') return
    nav.push(to.sleepToday())
  }

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const run = (url?: string) => {
      if (url === SLEEP_URL) void act.current()
      else if (url === SLEEP_TODAY_URL) openToday.current()
    }
    if (!launchHandled) {
      launchHandled = true
      void CapApp.getLaunchUrl().then((r) => run(r?.url))
    }
    const sub = CapApp.addListener('appUrlOpen', (e) => run(e.url))
    return () => {
      void sub.then((s) => s.remove())
    }
  }, [])
}
