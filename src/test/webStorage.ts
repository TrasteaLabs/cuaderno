/** Lo del navegador que comparten las pestañas de la web y jsdom no trae: un IndexedDB mínimo y los bloqueos (`navigator.locks`). */
export function fakeIndexedDb() {
  const data = new Map<string, Uint8Array>()
  /** Con `full`, no cabe nada más: guardar falla. */
  const disk = { full: false }
  const request = (result: () => unknown) => {
    const r = { result: undefined as unknown, onsuccess: null as (() => void) | null }
    queueMicrotask(() => {
      r.result = result()
      r.onsuccess?.()
    })
    return r
  }
  const transaction = () => {
    const tx = {
      oncomplete: null as (() => void) | null,
      onerror: null as (() => void) | null,
      error: new DOMException('Sin espacio', 'QuotaExceededError'),
      objectStore: () => ({
        get: (key: string) => request(() => data.get(key)),
        put: (value: Uint8Array, key: string) => {
          if (!disk.full) data.set(key, value.slice())
          queueMicrotask(() => (disk.full ? tx.onerror?.() : tx.oncomplete?.()))
        },
      }),
    }
    return tx
  }
  return { disk, open: () => request(() => ({ transaction })) }
}

export function fakeLocks() {
  const queues = new Map<string, Promise<unknown>>()
  return {
    request(name: string, { signal }: { signal: AbortSignal }, run: () => Promise<unknown>): Promise<unknown> {
      const before = queues.get(name) ?? Promise.resolve()
      let granted = false
      const mine = before.then(() => {
        if (signal.aborted) return
        granted = true
        return run()
      })
      queues.set(name, mine)
      return Promise.race([mine, new Promise((_, reject) => signal.addEventListener('abort', () => granted || reject(new DOMException('Cancelado', 'AbortError'))))])
    },
  }
}
