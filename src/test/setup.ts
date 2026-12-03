import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'

// Sin `globals: true`, Testing Library no limpia sola: sin esto, el segundo test de un archivo ve lo que montó el primero.
afterEach(async () => {
  vi.useRealTimers()
  if (typeof document !== 'undefined') {
    ;(await import('@testing-library/react')).cleanup()
    localStorage.clear()
    // Sin el hash y sin `popstate`: cambiar `location.hash` lanza uno que llegaría al test siguiente y le vaciaría la pila.
    window.history.replaceState(null, '', window.location.pathname)
    // Cada test es un arranque de la app: puede volver donde se estaba.
    ;(await import('../app/resume')).resetLaunchPlace()
  }
})
