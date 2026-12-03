import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { readSettings, type AssistantSettings } from '../../assistant/settings'
import { runningSleep } from '../../domain/sleep'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import type { TurtleState } from './Turtle'

/**
 * El asistente visto desde las pantallas (005, plan › «Arquitectura»): sus ajustes de este aparato, reactivos, si la
 * niña duerme ahora (la tortuga descansa) y la pregunta que deja la burbuja (`draft`, P5b). Solo lee `settings.ts`:
 * ni proveedores ni herramientas (`layers.test.ts`). Fuera del proveedor (tests de otras pantallas) no hay tortuga.
 */
export interface AssistantView {
  /** `null` mientras se leen (y fuera del proveedor): sin tortuga. */
  settings: AssistantSettings | null
  /** Hay un sueño en curso: la tortuga apoyada descansa. */
  sleeping: boolean
  childName: string
  /** Vuelve a leer los ajustes (tras cambiarlos en Ajustes › Asistente, P7, o desde `__demo`). */
  refresh(): void
  draft: string
  setDraft(text: string): void
}

const OFF: AssistantView = { settings: null, sleeping: false, childName: '', refresh: () => undefined, draft: '', setDraft: () => undefined }
const AssistantCtx = createContext<AssistantView>(OFF)

/** El evento con el que avisa quien cambia los ajustes fuera de React (`__demo`, la consola). */
export const ASSISTANT_CHANGED = 'cuaderno:assistant-settings'
export const notifyAssistantChanged = () => window.dispatchEvent(new Event(ASSISTANT_CHANGED))

export function AssistantProvider({ children }: { children: ReactNode }) {
  const { store } = useServices()
  const child = useChild()
  const [settings, setSettings] = useState<AssistantSettings | null>(null)
  const [version, setVersion] = useState(0)
  const [draft, setDraft] = useState('')
  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let alive = true
    readSettings(store).then(
      (s) => alive && setSettings(s),
      (e) => console.error(e),
    )
    return () => {
      alive = false
    }
  }, [store, version])

  useEffect(() => {
    window.addEventListener(ASSISTANT_CHANGED, refresh)
    return () => window.removeEventListener(ASSISTANT_CHANGED, refresh)
  }, [refresh])

  // El sueño en curso solo se mira con el asistente encendido: apagado, nada suyo hace trabajo.
  const on = !!settings?.enabled
  const { data: running } = useLive(async ({ store: s }) => (on ? !!(await runningSleep(s, child.id)) : false), [on, child.id], ['sleep'])

  const value = useMemo<AssistantView>(
    () => ({ settings, sleeping: !!running, childName: child.data.name, refresh, draft, setDraft }),
    [settings, running, child.data.name, refresh, draft],
  )
  return <AssistantCtx.Provider value={value}>{children}</AssistantCtx.Provider>
}

export function useAssistant(): AssistantView {
  return useContext(AssistantCtx)
}

/*
 * `__demo.turtle(estado)` (solo herramientas de prueba): fuerza el estado de las tortugas apoyadas, aunque el
 * asistente esté apagado; `hidden` y `off` las quitan; `null` vuelve a lo de verdad.
 */
export type ForcedTurtle = TurtleState | 'hidden' | 'off' | null
let forced: ForcedTurtle = null
const listeners = new Set<() => void>()
export function forceTurtle(v: ForcedTurtle) {
  forced = v
  for (const l of listeners) l()
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const useForcedTurtle = () => useSyncExternalStore(subscribe, () => forced, () => null)

/*
 * `__demo.turtle(estado, { bubble })` (P5b): enseña en su pestaña la burbuja con el `id` de una frase de
 * `bubbleRules.ts`, aunque ya haya salido hoy; `null` vuelve a las reglas de verdad.
 */
let forcedBubble: string | null = null
export function forceBubble(id: string | null) {
  forcedBubble = id
  for (const l of listeners) l()
}
export const useForcedBubble = () => useSyncExternalStore(subscribe, () => forcedBubble, () => null)
