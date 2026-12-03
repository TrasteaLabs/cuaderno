/* Service worker de la versión web de Cuaderno (D39). Lo genera vite.config.ts al compilar. */
const VERSION = __VERSION__
const FILES = __FILES__
const CACHE = `cuaderno-${VERSION}`
const PAGES = ['/acerca.html', '/privacidad.html']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Se guardan esta versión y la anterior: una pantalla abierta con la anterior aún puede pedir sus trozos.
      const names = (await caches.keys()).filter((n) => n.startsWith('cuaderno-') && n !== CACHE)
      const keep = names.sort().slice(-1)
      await Promise.all(names.filter((n) => !keep.includes(n)).map((n) => caches.delete(n)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Solo los archivos de la propia app; Google y todo lo demás van directos a la red.
  if (url.origin !== self.location.origin) return
  // Las páginas sueltas (la presentación y la privacidad, las que enlaza Google) no son la app: van a la red tal cual.
  if (req.mode === 'navigate' && PAGES.includes(url.pathname)) return
  if (req.mode === 'navigate') {
    // La página, siempre de la caché de esta versión: `caches.match` buscaría también en la anterior
    // (que se guarda para las pantallas abiertas) y la app se quedaría una versión por detrás.
    event.respondWith(
      caches
        .open(CACHE)
        .then((c) => c.match('index.html', { ignoreVary: true }))
        .then((r) => r || fetch(req)),
    )
    return
  }
  // Los módulos se piden con cabecera Origin y el servidor puede responder con «Vary: Origin».
  event.respondWith(caches.match(req, { ignoreVary: true }).then((r) => r || fetch(req)))
})
