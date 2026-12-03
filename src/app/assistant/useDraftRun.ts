import { useCallback, useEffect, useRef, useState } from 'react'
import type { DraftResult } from '../../assistant/draftSummary'
import { ProviderError, type Provider, type ProviderId } from '../../assistant/provider'
import { useServices } from '../services'
import { useAssistant } from './AssistantContext'
import type { Problem } from './ProblemCard'

/**
 * El estado de una redacción (006 P7, generalizado en 007 P1): en reposo, pensando, con propuesta, rechazada por una
 * cifra de más, sin conexión, cortada u otro fallo. Lo usan el pediatra (`DraftBlock`) y los recuerdos (`MemoryDraft`).
 * Al pedirla carga con `import()` `draftSummary.ts` y el proveedor (la pantalla no los arrastra, `layers.test.ts`) y manda
 * **solo** el texto que se le da. Salir corta la petición y la tortuga deja de pensar (`onBusy`).
 */

export const PROVIDER_NAME: Record<ProviderId, string> = { anthropic: 'Claude', openai: 'ChatGPT', gemini: 'Gemini', fake: 'El asistente de prueba' }

/*
 * El proveedor de los tests y de `__demo` (guionizado); sin él, el de los ajustes, cargado al pedir. Fuera de desarrollo
 * nadie lo pone.
 */
let override: (() => Provider) | null = null
export function setDraftProvider(fn: (() => Provider) | null) {
  override = fn
}

export type DraftRunState =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; text: string }
  | { kind: 'rejected'; figure: string; reason?: 'reasoning' }
  | { kind: 'offline' }
  | { kind: 'cut' }
  | { kind: 'problem'; problem: Problem }

export type DraftFn = 'draftSummary' | 'draftCaption' | 'draftMonth'

export function useDraftRun(
  fn: DraftFn,
  opts: {
    onBusy?(busy: boolean): void
    /** Una propuesta lista: se llama desde el resultado, no desde un efecto. */
    onDone?(text: string): void
    /** El texto de ahora: una propuesta que llega para otro texto no se enseña. */
    current?: string
  } = {},
) {
  const { settings } = useAssistant()
  const { store } = useServices()
  const [state, setState] = useState<DraftRunState>({ kind: 'idle' })
  const ctl = useRef<AbortController | null>(null)
  const latest = useRef(opts)
  useEffect(() => {
    latest.current = opts
  })
  // Al salir se corta la petición y la tortuga deja de pensar. Si la pantalla solo se esconde (React conserva el estado y vuelve
  // a montar los efectos), lo pedido ya está cortado: vuelve a reposo en vez de quedarse «pensando» para siempre.
  useEffect(
    () => () => {
      ctl.current?.abort()
      latest.current.onBusy?.(false)
      setState((s) => (s.kind === 'busy' ? { kind: 'idle' } : s))
    },
    [],
  )
  useEffect(() => {
    latest.current.onBusy?.(state.kind === 'busy')
  }, [state.kind])

  const providerId = settings?.enabled ? settings.provider : null

  const run = useCallback(
    (text: string) => {
      if (!providerId) return
      ctl.current?.abort()
      const c = new AbortController()
      ctl.current = c
      setState({ kind: 'busy' })
      void (async () => {
        let r: DraftResult
        try {
          const [mod, provider] = await Promise.all([
            import('../../assistant/draftSummary'),
            override ? Promise.resolve(override()) : import('../../assistant/providers').then((m) => m.loadProvider(providerId)),
          ])
          r = await mod[fn](text, { store, provider, signal: c.signal })
        } catch {
          // No se ha podido cargar el módulo o el proveedor (sin red al descargar el trozo): como una respuesta que no se entiende.
          r = { ok: false, error: new ProviderError(navigator.onLine === false ? 'offline' : 'bad_response') }
        }
        if (c.signal.aborted) return
        const now = latest.current.current
        if (now !== undefined && now !== text) return setState({ kind: 'idle' })
        if (r.ok) {
          setState({ kind: 'done', text: r.text })
          latest.current.onDone?.(r.text)
        } else if ('rejected' in r) setState({ kind: 'rejected', figure: r.rejected, ...(r.reason && { reason: r.reason }) })
        else if (r.error.kind === 'offline') setState({ kind: 'offline' })
        else if (r.error.kind === 'cut') setState({ kind: 'cut' })
        else if (r.error.kind === 'aborted') setState({ kind: 'idle' })
        else setState({ kind: 'problem', problem: r.error.kind })
      })()
    },
    [providerId, store, fn],
  )

  const reset = useCallback(() => {
    ctl.current?.abort()
    setState({ kind: 'idle' })
  }, [])

  return { state, run, stop: reset, reset, enabled: !!providerId, providerName: providerId ? PROVIDER_NAME[providerId] : '' }
}
