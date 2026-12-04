import { describe, expect, it } from 'vitest'
import { keepWidgetCaughtUp } from './sleepWidget'

/** Una sincronización de mentira: su estado y quién lo escucha. */
function fakeSync(backend: string | null) {
  let status = { backend: backend as unknown }
  const listeners = new Set<(s: { backend: unknown }) => void>()
  return {
    getStatus: () => status,
    subscribe(fn: (s: { backend: unknown }) => void) {
      listeners.add(fn)
      return () => void listeners.delete(fn)
    },
    set(next: string | null) {
      status = { backend: next }
      for (const l of listeners) l(status)
    },
    listeners,
  }
}

describe('el widget al día con la app cerrada (D110)', () => {
  it('con la sincronización conectada se programa la vuelta de 15 minutos, y al desconectarla se quita', () => {
    const calls: boolean[] = []
    const native = { catchUp: async (o: { on: boolean }) => void calls.push(o.on) }
    const sync = fakeSync('google')
    const stop = keepWidgetCaughtUp(sync, native)
    expect(calls).toEqual([true])
    // Cualquier otro cambio de estado (una vuelta, un aviso) no la vuelve a programar.
    sync.set('google')
    expect(calls).toEqual([true])
    sync.set(null)
    expect(calls).toEqual([true, false])
    sync.set('dev')
    expect(calls).toEqual([true, false, true])
    stop()
    expect(sync.listeners.size).toBe(0)
  })

  it('sin sincronizar, se asegura de que no quede programada', () => {
    const calls: boolean[] = []
    keepWidgetCaughtUp(fakeSync(null), { catchUp: async (o) => void calls.push(o.on) })
    expect(calls).toEqual([false])
  })
})
