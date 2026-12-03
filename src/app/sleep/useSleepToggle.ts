import { useChild } from '../child'
import { useServices } from '../services'
import { useNav } from '../router'
import { useFeedback } from '../../ui/feedback'
import { haptic } from '../../native/haptics'
import { formatDuration } from '../../domain/dates'
import { classifySleep, sleepMinutes, sleepPlacement } from '../../domain/sleep'
import type { Entry } from '../../domain/types'
import { syncSleepReminders } from './reminders'
import { to } from '../../domain/paths'

/** «Se ha dormido» / «Se ha despertado»: pone en marcha o para el cronómetro de sueño. */
export function useSleepToggle() {
  const child = useChild()
  const { store } = useServices()
  const { toast } = useFeedback()
  const nav = useNav()

  return async function toggle(running: Entry<'sleep'> | null) {
    const t = new Date()
    if (running) {
      const end = t.toISOString()
      await store.update<'sleep'>(running.id, { data: { ...running.data, end, kind: classifySleep(new Date(running.data.start), t) } })
      haptic()
      void syncSleepReminders(store, child)
      toast(`Se ha despertado: ha dormido ${formatDuration(sleepMinutes({ ...running.data, end }))}`, { label: 'Ver', run: () => nav.push(to.entry(running.id)) })
    } else {
      const e = await store.create({ type: 'sleep', childId: child.id, ...sleepPlacement(t), data: { start: t.toISOString(), end: null, kind: classifySleep(t), wakes: [] } })
      haptic()
      void syncSleepReminders(store, child)
      toast('Se ha dormido: cronómetro en marcha', { label: 'Deshacer', run: () => void store.remove(e.id) })
    }
  }
}
