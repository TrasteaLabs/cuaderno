// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * 006 P7: la pantalla encendida en la web con `navigator.wakeLock` (en Android, el plugin `Screen`). Si se cierra antes
 * de que llegue el bloqueo, se suelta en cuanto llega; si el navegador lo suelta (pestaña escondida), se puede volver a
 * pedir; sin `wakeLock`, no pasa nada.
 */

type Listener = () => void
function fakeWakeLock() {
  const sentinels: { release: ReturnType<typeof vi.fn>; fire(): void }[] = []
  let resolveNext: (() => void) | null = null
  const request = vi.fn(
    () =>
      new Promise((resolve) => {
        const listeners: Listener[] = []
        const s = { release: vi.fn(async () => undefined), addEventListener: (_t: 'release', cb: Listener) => listeners.push(cb), fire: () => listeners.forEach((l) => l()) }
        sentinels.push(s)
        resolveNext = () => resolve(s)
      }),
  )
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
  return { request, sentinels, arrive: () => resolveNext?.() }
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'wakeLock')
  vi.resetModules()
})

describe('Screen.keepOn en la web', () => {
  it('pide el bloqueo y lo suelta al cerrar', async () => {
    const { Screen } = await import('./screen')
    const w = fakeWakeLock()
    const on = Screen.keepOn(true)
    w.arrive()
    await on
    expect(w.request).toHaveBeenCalledWith('screen')
    await Screen.keepOn(false)
    expect(w.sentinels[0].release).toHaveBeenCalledTimes(1)
  })

  it('cerrada antes de que llegue el bloqueo: se suelta en cuanto llega', async () => {
    const { Screen } = await import('./screen')
    const w = fakeWakeLock()
    const on = Screen.keepOn(true)
    await Screen.keepOn(false)
    w.arrive()
    await on
    expect(w.sentinels[0].release).toHaveBeenCalledTimes(1)
  })

  it('si el navegador lo suelta (pestaña escondida), la siguiente vez lo vuelve a pedir', async () => {
    const { Screen } = await import('./screen')
    const w = fakeWakeLock()
    const on = Screen.keepOn(true)
    w.arrive()
    await on
    w.sentinels[0].fire()
    const again = Screen.keepOn(true)
    w.arrive()
    await again
    expect(w.request).toHaveBeenCalledTimes(2)
  })

  it('sin wakeLock, no pasa nada', async () => {
    const { Screen } = await import('./screen')
    await expect(Screen.keepOn(true)).resolves.toBeUndefined()
    await expect(Screen.keepOn(false)).resolves.toBeUndefined()
  })
})
