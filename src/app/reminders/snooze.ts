import { useEffect, useState } from 'react'
import { useServices } from '../services'
import { addDays, today } from '../../domain/dates'
import type { IsoDate } from '../../domain/types'
import { readChildMeta, writeChildMeta } from '../childMeta'

/**
 * «Mañana» en Pendiente (SU-09): lo pospuesto no sale hasta el día siguiente. Se guarda en este móvil
 * (como las ideas de alimento descartadas): es cómo lo ve cada uno, no un dato de ella.
 */
const META_SNOOZED = 'hoy_snoozed'

/** De cada niño (017): lo pospuesto de uno no esconde nada del otro. */
export function useSnoozed(childId: string) {
  const { store } = useServices()
  const [snoozed, setSnoozed] = useState<Record<string, IsoDate>>({})
  useEffect(() => {
    void readChildMeta(store, META_SNOOZED, childId).then((v) => {
      try {
        if (v) setSnoozed(JSON.parse(v))
      } catch {
        // Un valor estropeado no impide ver Hoy.
      }
    })
  }, [store, childId])

  // Con el estado anterior siempre al día: «Deshacer» llega desde un aviso pintado antes.
  const update = (fn: (prev: Record<string, IsoDate>) => Record<string, IsoDate>) =>
    setSnoozed((prev) => {
      // Se limpian los que ya vencieron para que no crezca sin fin.
      const day = today()
      const next = Object.fromEntries(Object.entries(fn(prev)).filter(([, until]) => until > day))
      void writeChildMeta(store, META_SNOOZED, childId, JSON.stringify(next))
      return next
    })
  return {
    isSnoozed: (id: string, day: IsoDate) => !!snoozed[id] && snoozed[id] > day,
    snooze: (id: string) => update((prev) => ({ ...prev, [id]: addDays(today(), 1) })),
    unsnooze: (id: string) => update((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== id))),
  }
}
