import { useEffect, useState } from 'react'
import { useServices } from '../services'
import { useChild } from '../child'
import { DEFAULT_PREFS, PREFS_CHANGED, readPrefs, type SleepReminderPrefs } from './reminders'

/**
 * Los avisos del sueño del niño abierto, al día (013): se leen al montar y otra vez cada vez que se cambian en
 * Ajustes › Notificaciones (`writePrefs` avisa con `PREFS_CHANGED`). Null mientras se leen.
 */
export function useSleepReminderPrefs(): SleepReminderPrefs | null {
  const { store } = useServices()
  const childId = useChild().id
  const [prefs, setPrefs] = useState<SleepReminderPrefs | null>(null)
  useEffect(() => {
    let live = true
    const load = () =>
      void readPrefs(store, childId).then(
        (p) => live && setPrefs(p),
        // Si no se pueden leer, los de siempre: el aviso del cronómetro olvidado viene encendido.
        (e) => {
          console.error(e)
          if (live) setPrefs(DEFAULT_PREFS)
        },
      )
    load()
    window.addEventListener(PREFS_CHANGED, load)
    return () => {
      live = false
      window.removeEventListener(PREFS_CHANGED, load)
    }
  }, [store, childId])
  return prefs
}
