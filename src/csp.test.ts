import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { PROVIDER_HOSTS } from './assistant/models'

/**
 * La CSP de la web (`firebase.json`, H32): el asistente solo abre `connect-src` a las API de los tres proveedores,
 * sin comodines, y no cambia nada más. Y el service worker no se mete en esas peticiones (ni las guarda en caché).
 */

const firebase = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')) as {
  hosting: { headers: { source: string; headers: { key: string; value: string }[] }[] }
}
const csp = firebase.hosting.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')!.value
const directives = new Map(
  csp
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => {
      const [name, ...values] = d.split(/\s+/)
      return [name, values] as const
    }),
)

/** La CSP de antes del encargo 005 (2.4.x), sin tocar. */
const BEFORE: Record<string, string[]> = {
  'default-src': ["'self'"],
  'script-src': ["'self'", "'wasm-unsafe-eval'"],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'blob:', 'data:'],
  'media-src': ["'self'", 'blob:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'", 'blob:', 'data:', 'https://www.googleapis.com', 'https://oauth2.googleapis.com'],
  'worker-src': ["'self'"],
  'manifest-src': ["'self'"],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
}

describe('La CSP de la web (H32)', () => {
  it('connect-src es exactamente el de antes más las API de los tres proveedores', () => {
    expect(directives.get('connect-src')).toEqual([...BEFORE['connect-src'], 'https://api.anthropic.com', 'https://api.openai.com', 'https://generativelanguage.googleapis.com'])
    expect(PROVIDER_HOSTS.every((h) => directives.get('connect-src')!.includes(h))).toBe(true)
  })

  it('sin comodines ni orígenes abiertos', () => {
    for (const values of directives.values()) for (const v of values) expect(v === '*' || v.includes('*') || v === 'https:' || v === 'http:').toBe(false)
  })

  it('el resto de la CSP no cambia', () => {
    expect([...directives.keys()]).toEqual(Object.keys(BEFORE))
    for (const [name, values] of Object.entries(BEFORE)) if (name !== 'connect-src') expect(directives.get(name)).toEqual(values)
  })

  it('vite preview sirve la misma CSP (la lee de firebase.json)', () => {
    expect(readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')).toMatch(/preview:.*firebase\.json.*hosting\.headers\[0\]\.headers\[0\]\.value/)
    expect(firebase.hosting.headers[0].headers[0].key).toBe('Content-Security-Policy')
  })
})

describe('La web en Cloudflare lleva las mismas cabeceras (022)', () => {
  /** Las cabeceras de un bloque de `web/_headers` (`/*` o `/assets/*`), sin los comentarios. */
  function block(path: string) {
    const lines = readFileSync(new URL('../web/_headers', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => !l.startsWith('#'))
    const out = new Map<string, string>()
    let inside = false
    for (const l of lines) {
      if (!l.startsWith(' ')) inside = l.trim() === path
      else if (inside) {
        const i = l.indexOf(':')
        out.set(l.slice(0, i).trim(), l.slice(i + 1).trim())
      }
    }
    return out
  }

  it('cada cabecera de seguridad de firebase.json, con el mismo valor, en todas las direcciones', () => {
    const all = block('/*')
    const fb = firebase.hosting.headers.find((h) => h.source === '**')!.headers
    expect(fb.length).toBeGreaterThan(4)
    for (const { key, value } of fb) expect(all.get(key), key).toBe(value)
    expect(all.get('Content-Security-Policy')).toBe(csp)
  })

  it('los ficheros con huella, en caché para siempre; el resto, como lo sirve Cloudflare (pregunta cada vez)', () => {
    expect(block('/assets/*').get('Cache-Control')).toBe('public, max-age=31536000, immutable')
    expect(block('/*').has('Cache-Control')).toBe(false)
  })

  it('solo la compilación web lo lleva, el service worker no lo guarda y Firebase no lo sube', () => {
    const vite = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
    expect(vite).toMatch(/env\.command === 'build' && env\.mode === 'web'/)
    expect(vite).toMatch(/f !== 'index\.html' && f !== '_headers'/)
    expect(JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')).hosting.ignore).toContain('_headers')
    expect(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')).toMatch(/"directory": "\.\/dist-web"/)
  })

  it('Cloudflare no redirige index.html: el service worker lo guarda y una redirección no abriría la app', () => {
    const wrangler = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')
    expect(wrangler).toMatch(/"html_handling": "none"/)
    expect(wrangler).toMatch(/"not_found_handling": "single-page-application"/)
    expect(readFileSync(new URL('./sw/sw.js', import.meta.url), 'utf8')).toMatch(/c\.match\('index\.html'/)
  })
})

describe('El service worker y las API de los proveedores (H32)', () => {
  /** Carga `src/sw/sw.js` con un `self` de mentira y devuelve su manejador de `fetch`. */
  function loadSw() {
    const handlers: Record<string, (e: unknown) => void> = {}
    const self = { location: { origin: 'https://cuaderno.example.web.app' }, addEventListener: (t: string, h: (e: unknown) => void) => (handlers[t] = h), skipWaiting: vi.fn(), clients: { claim: vi.fn() } }
    const caches = { match: vi.fn(async () => undefined), open: vi.fn(), keys: vi.fn(async () => []) }
    const fetch = vi.fn()
    const code = readFileSync(new URL('./sw/sw.js', import.meta.url), 'utf8').replace('__VERSION__', '"0.0.0"').replace('__FILES__', '[]')
    new Function('self', 'caches', 'fetch', code)(self, caches, fetch)
    return { onFetch: handlers.fetch, caches, fetch }
  }

  it.each([
    ['POST', 'https://api.anthropic.com/v1/messages'],
    ['POST', 'https://api.openai.com/v1/responses'],
    ['POST', 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse'],
    ['GET', 'https://api.anthropic.com/v1/models'],
  ])('%s %s va directa a la red, sin caché', (method, url) => {
    const { onFetch, caches, fetch } = loadSw()
    const respondWith = vi.fn()
    onFetch({ request: { method, url, mode: 'cors' }, respondWith })
    expect(respondWith).not.toHaveBeenCalled()
    expect(caches.match).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('los archivos de la propia app sí pasan por la caché (el manejador está vivo)', () => {
    const { onFetch } = loadSw()
    const respondWith = vi.fn()
    onFetch({ request: { method: 'GET', url: 'https://cuaderno.example.web.app/assets/x.js', mode: 'cors' }, respondWith })
    expect(respondWith).toHaveBeenCalledTimes(1)
  })
})
