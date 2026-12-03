/** Preferencia de tema de este móvil (no se sincroniza). */
export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'cuaderno.theme'

export function getTheme(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

/**
 * Al abrir la app pone el tema y, de paso, «Reducir transparencia» si está guardada (los dos son de este
 * móvil). Solo la pone, no la quita: así no deshace la que fijan a mano las herramientas de prueba.
 */
export function applyTheme(pref: ThemePref = getTheme()) {
  const root = document.documentElement
  if (pref === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', pref)
  if (getReduceTransparency()) applyTransparency(true)
}

export function setTheme(pref: ThemePref) {
  try {
    localStorage.setItem(KEY, pref)
  } catch {
    // Sin almacenamiento: se aplica solo en esta sesión.
  }
  applyTheme(pref)
}

// ── Reducir transparencia (H4): quita el cristal y el desenfoque; todo se lee igual ──────────────────

const TRANSPARENCY_KEY = 'cuaderno.transparency'

export function getReduceTransparency(): boolean {
  try {
    return localStorage.getItem(TRANSPARENCY_KEY) === 'reduced'
  } catch {
    return false
  }
}

function applyTransparency(on: boolean) {
  const root = document.documentElement
  if (on) root.setAttribute('data-transparency', 'reduced')
  else root.removeAttribute('data-transparency')
}

export function setReduceTransparency(on: boolean) {
  try {
    if (on) localStorage.setItem(TRANSPARENCY_KEY, 'reduced')
    else localStorage.removeItem(TRANSPARENCY_KEY)
  } catch {
    // Sin almacenamiento: se aplica solo en esta sesión.
  }
  applyTransparency(on)
}
