import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * El service worker enseña la app en cualquier dirección (es una app de una sola página), menos en las páginas
 * sueltas: la presentación y la política de privacidad, que son las que enlaza Google en la pantalla de permiso.
 */
type Listener = (event: { request: unknown; respondWith: (r: unknown) => void }) => void

function fetchListener(): Listener {
  const source = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
    .replace('__VERSION__', '"test"')
    .replace('__FILES__', '[]')
  const listeners: Record<string, Listener> = {}
  const self = {
    location: { origin: 'https://cuaderno.example' },
    addEventListener: (type: string, fn: Listener) => void (listeners[type] = fn),
  }
  const cache = { match: () => Promise.resolve(undefined) }
  const caches = { open: () => Promise.resolve(cache), match: () => Promise.resolve(undefined) }
  const fetch = () => Promise.resolve('red')
  new Function('self', 'caches', 'fetch', source)(self, caches, fetch)
  return listeners.fetch
}

function intercepts(path: string, mode = 'navigate'): boolean {
  let answered = false
  fetchListener()({
    request: { method: 'GET', mode, url: `https://cuaderno.example${path}` },
    respondWith: () => void (answered = true),
  })
  return answered
}

describe('service worker', () => {
  it('enseña la app en cualquier dirección de la app', () => {
    expect(intercepts('/')).toBe(true)
    expect(intercepts('/vacunas')).toBe(true)
  })

  it('deja pasar a la red la presentación y la política de privacidad', () => {
    expect(intercepts('/acerca.html')).toBe(false)
    expect(intercepts('/privacidad.html')).toBe(false)
  })

  it('sigue sirviendo de la caché los ficheros de la app', () => {
    expect(intercepts('/assets/main.js', 'cors')).toBe(true)
  })
})
