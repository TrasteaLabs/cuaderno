import { useEffect, useState } from 'react'
import { to } from '../../domain/paths'
import { Icon } from '../../ui/icons/Icon'
import type { IconName } from '../../ui/icons/names'
import { useNav } from '../router'
import { AL_DIA, syncBadge, useSyncStatus, type SyncBadgeInfo } from '../settings/SyncScreen'

/** Un trabajo de la sincronización que dura menos que esto no se pinta: «Al día» se queda (D112). */
export const BUSY_AFTER_MS = 800

/**
 * El estado de la sincronización para Hoy, sin parpadeos (D112): si estaba al día y se pone a trabajar un instante (mira
 * si hay algo, sube un cambio en un segundo), el icono no cambia. Solo si el trabajo dura, se ve.
 */
export function useHoySync(): SyncBadgeInfo | null {
  return useCalmBadge(syncBadge(useSyncStatus()))
}

/** El filtro de `useHoySync`, aparte para probarlo: un estado de trabajo que llega estando al día espera `BUSY_AFTER_MS`. */
export function useCalmBadge(badge: SyncBadgeInfo | null): SyncBadgeInfo | null {
  const busy = badge?.tone === 'busy'
  // Lo que pasó en los render anteriores, como estado (no como ref): si estaba trabajando y desde qué icono tranquilo.
  const [wasBusy, setWasBusy] = useState(busy)
  const [lasted, setLasted] = useState(false)
  const [calm, setCalm] = useState<IconName | null>(busy ? null : (badge?.icon ?? null))
  if (busy !== wasBusy) {
    setWasBusy(busy)
    setLasted(false)
  }
  if (!busy && badge && badge.icon !== calm) setCalm(badge.icon)
  useEffect(() => {
    if (!busy) return
    const t = window.setTimeout(() => setLasted(true), BUSY_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [busy])
  if (busy && !lasted && calm === AL_DIA.icon) return AL_DIA
  return badge
}

/**
 * El icono junto a la fecha (D112): siempre del mismo tamaño y en el mismo sitio, sin girar. Al tocarlo, el detalle en
 * Ajustes › Sincronización. Cuando hay algo que decir, lo dice la línea de debajo (`HoySyncNote`), que es la que se toca.
 */
export function HoySyncIcon({ badge }: { badge: SyncBadgeInfo }) {
  const nav = useNav()
  if (badge.text) {
    return (
      <span className={`hoy-sync hoy-sync--${badge.tone}`}>
        <Icon name={badge.icon} size="md" />
      </span>
    )
  }
  return (
    <button type="button" className={`hoy-sync hoy-sync--${badge.tone}`} onClick={() => nav.push(to.sync)} aria-label={`Sincronización: ${badge.label}`}>
      <Icon name={badge.icon} size="md" />
    </button>
  )
}

/**
 * La línea de lo que la familia tiene que saber o hacer (sin conexión, volver a conectar, revisar), con su sitio
 * guardado siempre que la sincronización está conectada: aparezca o no, la cabecera mide lo mismo y nada se mueve.
 * En una sola línea; si no cabe (la letra muy grande), se corta con puntos suspensivos y el detalle está al tocarla.
 */
export function HoySyncNote({ badge }: { badge: SyncBadgeInfo }) {
  const nav = useNav()
  return (
    <div className="hoy-sync-note" role="status">
      {badge.text && (
        <button type="button" className={`hoy-sync-note__btn hoy-sync--${badge.tone}`} onClick={() => nav.push(to.sync)}>
          <span className="hoy-sync-note__text">
            <span className="visually-hidden">Sincronización: </span>
            {badge.text}
          </span>
        </button>
      )}
    </div>
  )
}
