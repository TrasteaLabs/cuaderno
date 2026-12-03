import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { sceneBackground, sceneFromColors, type SceneColors } from './sceneColors'
import './scene.css'

/**
 * La escena (encargo 001, H5): una sola, en Shell, detrás de todo. `photo` es la luz de su foto más
 * reciente (Hoy, el expediente, Recuerdos y su perfil); `work`, la nube casi lisa del resto. No se mueve en
 * reposo: cambia con otra foto, con el tema y al pasar de una a otra (un fundido de opacidad). Nunca
 * lleva `[data-night]`: la noche vive dentro del sueño.
 *
 * Publica su luz en `--scene-photo` para que las pantallas apiladas a pantalla completa (que tapan la
 * escena) pinten la misma.
 */

/** Lo emite `__demo.scene` (src/dev/demo.ts, `DEMO_SCENE_EVENT`): solo existe con las herramientas de prueba. */
export const SCENE_DEMO_EVENT = 'cuaderno:demo-scene'

const DEV_TOOLS = import.meta.env.DEV || import.meta.env.VITE_DEV_TOOLS === '1'

type Theme = 'light' | 'dark'

function darkQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null
}

function currentTheme(): Theme {
  const set = document.documentElement.getAttribute('data-theme')
  if (set === 'light' || set === 'dark') return set
  return darkQuery()?.matches ? 'dark' : 'light'
}

/** El tema que se ve: el del ajuste (`data-theme`) o, si sigue al sistema, el del sistema. */
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  const query = darkQuery()
  query?.addEventListener('change', onChange)
  return () => {
    observer.disconnect()
    query?.removeEventListener('change', onChange)
  }
}

function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, currentTheme, () => 'light')
}

/** Los colores que fijan las herramientas de prueba, si los hay. */
function useDemoColors(): SceneColors | null {
  const [colors, setColors] = useState<SceneColors | null>(null)
  useEffect(() => {
    if (!DEV_TOOLS) return
    const on = (e: Event) => setColors((e as CustomEvent<{ colors: SceneColors }>).detail.colors)
    window.addEventListener(SCENE_DEMO_EVENT, on)
    return () => window.removeEventListener(SCENE_DEMO_EVENT, on)
  }, [])
  return colors
}

export function Scene({ kind, colors }: { kind: 'photo' | 'work'; colors: SceneColors }) {
  const theme = useTheme()
  const demo = useDemoColors()
  const shown = demo ?? colors
  const background = useMemo(() => sceneBackground(sceneFromColors(shown, theme)), [shown, theme])
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--scene-photo', background)
  }, [background])
  return (
    <div className="scene" data-kind={kind} aria-hidden="true">
      <div className="scene__work" />
      <div className="scene__photo" style={{ background }} />
    </div>
  )
}
