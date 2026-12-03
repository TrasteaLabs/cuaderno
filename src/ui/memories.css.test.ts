/**
 * 003 P4: lo que salió en el móvil de pruebas al recortar foto y vídeo y al mirar la cámara sobre algo negro (filas 62, 63 y 64
 * del inventario). Los tres son de maquetación y jsdom no la calcula: el test fija las reglas que los arreglan.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./memories.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const tokens = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Las declaraciones de la primera regla cuyo selector es exactamente `selector`. */
function rule(selector: string): Record<string, string> {
  const esc = selector.replace(/[.[\]()'=*>+~:]/g, '\\$&').replace(/\s+/g, '\\s*')
  const body = css.match(new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
  return Object.fromEntries(
    body
      .split(';')
      .map((d) => d.split(/:(.*)/s).map((s) => s.trim()))
      .filter(([k, v]) => k && v)
      .map(([k, v]) => [k, v]),
  )
}

describe('memories.css: recortar foto y vídeo, y la cámara', () => {
  // Fila 63: un vídeo vertical (1080 × 1920) se salía de su sitio y tapaba la hora del fragmento y medio «Guardar».
  // En una rejilla con la fila en `auto`, el `max-height: 100%` del vídeo no tiene contra qué medirse.
  it('el escenario del recorte de vídeo da al vídeo una fila y una columna que no crecen con él', () => {
    const stage = rule('.trim__stage')
    expect(stage['grid-template']).toBe('minmax(0, 1fr) / minmax(0, 1fr)')
    expect(stage['min-height']).toBe('0')
    const video = rule('.trim__stage video')
    expect(video['max-width']).toBe('100%')
    expect(video['max-height']).toBe('100%')
  })

  // Fila 64: las asas del recorte quedaban a 20–24 px del borde, en la zona del gesto «atrás» de Android, que cerraba
  // el recorte al arrastrarlas (visto en el móvil de pruebas con el dedo). Ahora quedan a un toque entero del borde.
  it('las asas del recorte de vídeo y de foto quedan a un toque (48 px) del borde de la pantalla', () => {
    expect(rule('.trim__controls')['padding']).toBe('var(--s-2) var(--tap) 0')
    expect(rule('.crop__stage')['margin']).toBe('var(--s-3) var(--tap)')
  })

  // Fila 62: sobre algo negro, el círculo oscuro del objetivo elegido se perdía y lo elegido se notaba solo por el
  // color de la cifra. Lleva además un aro de su color, que se ve sobre blanco y sobre negro.
  it('el objetivo o el zoom elegidos llevan un aro, no solo otro color', () => {
    const on = rule('.camera__lenses button.is-on,\n.camera__zoom button.is-on')
    expect(on['box-shadow']).toBe('var(--ring-camera-on)')
    expect(tokens).toMatch(/--ring-camera-on:\s*inset 0 0 0 2px var\(--camera-zoom-on-ink\);/)
  })
})
