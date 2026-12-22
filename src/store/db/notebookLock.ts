/** El cuaderno está abierto en otra pestaña: cada una lo tiene entero en memoria y la última en guardar pisaría a la otra. */
export class NotebookOpenError extends Error {
  /** El nombre del cuaderno (su base de datos). */
  readonly notebook: string
  constructor(notebook: string) {
    super('El cuaderno ya está abierto en otra pestaña')
    this.notebook = notebook
    this.name = 'NotebookOpenError'
  }
}

/** Lo que se espera a que otra página suelte el cuaderno: al recargar, la anterior tarda un momento en irse. */
const WAIT_MS = 2_000

/**
 * Reserva el cuaderno `name` para esta pestaña (`navigator.locks`) y devuelve cómo soltarlo. Si el navegador no tiene
 * bloqueos o no los deja usar, se abre sin reservarlo.
 */
export function lockNotebook(name: string): Promise<() => void> {
  // Sin tipos de «puede faltar»: los navegadores viejos y las páginas sin https no lo traen.
  const locks = navigator.locks as LockManager | undefined
  if (!locks) return Promise.resolve(() => undefined)
  return new Promise((resolve, reject) => {
    const wait = new AbortController()
    const timer = setTimeout(() => wait.abort(), WAIT_MS)
    const held = () =>
      new Promise<void>((release) => {
        clearTimeout(timer)
        resolve(release)
      })
    locks.request(`cuaderno:${name}`, { signal: wait.signal }, held).catch((e: unknown) => {
      clearTimeout(timer)
      if (wait.signal.aborted) return reject(new NotebookOpenError(name))
      console.error(e)
      resolve(() => undefined)
    })
  })
}

/** Se cumple cuando la otra pestaña suelta el cuaderno `name`. No lo reserva; `signal` deja de esperar. */
export async function notebookFree(name: string, signal: AbortSignal): Promise<void> {
  await navigator.locks.request(`cuaderno:${name}`, { signal }, async () => undefined)
}
