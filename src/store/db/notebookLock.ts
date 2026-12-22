/** El cuaderno está abierto en otra pestaña: cada una lo tiene entero en memoria y la última en guardar pisaría a la otra. */
export class NotebookOpenError extends Error {
  constructor() {
    super('El cuaderno ya está abierto en otra pestaña')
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
      if (wait.signal.aborted) return reject(new NotebookOpenError())
      console.error(e)
      resolve(() => undefined)
    })
  })
}
