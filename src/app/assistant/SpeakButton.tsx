import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../../ui/icons/Icon'
import type { Speaker } from '../../native/voice'
import { useScreenActive } from '../router'
import { useAssistant } from './AssistantContext'
import { modelBlocks, type Line } from './modelBlocks'

/**
 * Leer en voz alta (006 P8, H15; diseno.md §14): un botón de icono al pie de cada respuesta, a la derecha. `volume_up`
 * («Leer en voz alta»); leyendo, `stop` relleno en un círculo `--action` («Parar la lectura»). Lee con la voz del propio
 * móvil, sin red (`speaker()` de `src/native/voice.ts`: sin una voz local no hay botón), y **solo cuando se toca**.
 * Solo lee el texto de la respuesta: ni las marcas, ni las tarjetas, ni el origen. Lo para tocarlo de nuevo, salir de la
 * conversación (al desmontarse) y tocar el micrófono (`useDictation`); `onReading` avisa a la pantalla para que la
 * tortuga del campo esté hablando mientras lee. Con «Leer en voz alta» apagado en Ajustes › Asistente, no hay botón.
 */

const lineText = (l: Line) => l.map((s) => s.text).join('')
const ENDINGS = '.!?…:;'
const closed = (s: string) => (ENDINGS.includes(s.slice(-1)) ? s : `${s}.`)

/**
 * El texto de una respuesta tal como se lee: sin negritas ni guiones de lista, una frase detrás de otra y cada punto de
 * una lista cerrado con su punto, para que la voz haga su pausa.
 */
export function spokenText(text: string): string {
  return modelBlocks(text)
    .flatMap((b) => (b.kind === 'p' ? [b.lines.map(lineText).join(' ')] : b.items.map(lineText)))
    .map((t) => t.trim())
    .filter(Boolean)
    .map(closed)
    .join(' ')
}

// Si este lector tiene voz local: una vez que se sabe que sí, vale para todas las respuestas, así el botón no aparece tarde y empuja el texto.
const known = new WeakMap<Speaker, boolean>()

export function SpeakButton({ text, onReading }: { text: string; onReading?(on: boolean): void }) {
  const { settings } = useAssistant()
  const active = useScreenActive()
  const [available, setAvailable] = useState(false)
  const [reading, setReading] = useState(false)
  const speaker = useRef<Speaker | null>(null)
  const alive = useRef(true)
  const isReading = useRef(false)
  const notify = useRef(onReading)
  useEffect(() => {
    notify.current = onReading
  })

  const set = useCallback((on: boolean) => {
    if (isReading.current === on) return
    isReading.current = on
    if (alive.current) setReading(on)
    notify.current?.(on)
  }, [])

  useEffect(() => {
    alive.current = true
    let cancelled = false
    import('../../native/voice')
      .then(async (v) => {
        const s = v.speaker()
        speaker.current = s
        // Solo se recuerda el sí: un no (voz sin bajar aún) se vuelve a mirar al volver.
        const ok = known.get(s) === true || (await s.available())
        if (ok) known.set(s, true)
        if (!cancelled) setAvailable(ok)
      })
      .catch((e: unknown) => console.error('La lectura en voz alta no está disponible', e))
    return () => {
      cancelled = true
      alive.current = false
      // Al salir de la conversación (o quitarse la respuesta) mientras lee: se corta.
      if (isReading.current) {
        isReading.current = false
        notify.current?.(false)
        void speaker.current?.stop()
      }
    }
  }, [])

  // Las pantallas de debajo de la cima siguen montadas: al irse a Ajustes, Dudas o «Para el pediatra», se corta la lectura.
  useEffect(() => {
    if (!active && isReading.current) void speaker.current?.stop()
  }, [active])

  const spoken = spokenText(text)
  if (settings?.speak === false || !available || !spoken) return null

  const toggle = () => {
    const s = speaker.current
    if (!s) return
    if (isReading.current) {
      void s.stop()
      return
    }
    set(true)
    void s.speak(spoken, () => set(false))
  }

  return (
    <div className="chat-speak">
      <button type="button" className="icon-btn speak" aria-pressed={reading} aria-label={reading ? 'Parar la lectura' : 'Leer en voz alta'} onClick={toggle}>
        {reading ? <Icon name="stop" size="md" filled /> : <Icon name="volume_up" size="md" />}
      </button>
    </div>
  )
}
