import { useCallback, useEffect, useRef, useState } from 'react'
import type { DictationError, Recognizer, Speaker } from '../../native/voice'

/**
 * El estado del dictado del campo (006 P5, H10–H13). Carga el puente con `import()` (no pesa en el arranque), mira si
 * este aparato dicta dentro del móvil y, al empezar, va pasando lo reconocido a `onText` (parcial y final) sumado a lo
 * que ya había escrito. **No envía nunca**: no sabe hacerlo; enviar es solo el botón «Enviar» del campo.
 */
export type DictationState = 'idle' | 'listening' | 'no_permission' | 'no_language' | 'unsupported'

export interface Dictation {
  state: DictationState
  /** Lo último que ha caído en el campo por el dictado. */
  text: string
  /** Si `text` es aún parcial (se pinta en `--ink-2`). */
  partial: boolean
  /** Empieza a escuchar; `base` es lo que ya hay escrito en el campo (lo dictado se suma detrás). */
  start(base?: string): Promise<void>
  /** Para: lo dicho hasta ahí se reconoce y se queda. */
  stop(): Promise<void>
  cancel(): Promise<void>
  openSettings(what: 'permission' | 'language'): Promise<void>
}

export function useDictation(opts: { onText(text: string, partial: boolean): void; onFailed?(): void; onEnd?(): void }): Dictation {
  const [state, setState] = useState<DictationState>('unsupported')
  const [text, setText] = useState('')
  const [partial, setPartial] = useState(false)
  const rec = useRef<Recognizer | null>(null)
  // El lector de la respuesta en voz alta (006 P8): al dictar se calla, que el micrófono no oiga al móvil.
  const speech = useRef<Speaker | null>(null)
  const listening = useRef(false)
  const handlers = useRef(opts)
  useEffect(() => {
    handlers.current = opts
  })

  useEffect(() => {
    let alive = true
    import('../../native/voice')
      .then(async (v) => {
        const r = v.recognizer()
        rec.current = r
        speech.current = v.speaker()
        const a = await r.availability()
        if (alive) setState(a.state === 'ready' ? 'idle' : a.state)
      })
      .catch((e: unknown) => console.error('El dictado no está disponible', e))
    return () => {
      alive = false
      // Al salir de la conversación mientras escucha: se corta y no queda el micrófono abierto.
      if (listening.current) void rec.current?.cancel()
      listening.current = false
    }
  }, [])

  const start = useCallback(async (base = '') => {
    const r = rec.current
    if (!r || listening.current) return
    const join = (t: string) => (!t ? base : base.trim() ? `${base.replace(/\s+$/, '')} ${t}` : t)
    let last = base
    let open = false
    let next: DictationState = 'idle'
    const put = (t: string, isPartial: boolean) => {
      last = join(t)
      open = isPartial
      setText(last)
      setPartial(isPartial)
      handlers.current.onText(last, isPartial)
    }
    listening.current = true
    setState('listening')
    void speech.current?.stop()
    await r.start({
      partial: (t) => put(t, true),
      final: (t) => put(t, false),
      error: (e: DictationError) => {
        if (e === 'permission') next = 'no_permission'
        else if (e === 'no_language') next = 'no_language'
        else if (e === 'failed') handlers.current.onFailed?.()
        // `no_speech` (callarse) y `cancelled` acaban sin aviso: lo que hubiera se queda.
      },
      end: () => {
        if (!listening.current) return
        listening.current = false
        // Si acaba sin final (cancelado, un fallo), lo último parcial se queda como texto normal.
        if (open) {
          setPartial(false)
          handlers.current.onText(last, false)
        }
        setState(next)
        handlers.current.onEnd?.()
      },
    })
  }, [])

  const stop = useCallback(async () => {
    if (listening.current) await rec.current?.stop()
  }, [])
  const cancel = useCallback(async () => {
    if (listening.current) await rec.current?.cancel()
  }, [])
  const openSettings = useCallback(async (what: 'permission' | 'language') => {
    await rec.current?.openSettings(what)
  }, [])

  return { state, text, partial, start, stop, cancel, openSettings }
}
