/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import type { Connect, Plugin } from 'vite'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

/**
 * Nube falsa para desarrollo (D39): una carpeta del ordenador (`.fakedrive/`) con las tres carpetas de
 * la sincronización. Así el navegador y el emulador se sincronizan entre sí sin cuenta de Google.
 * Solo existe con `npm run dev` (y `vite preview`); lo «borrado» va a `.fakedrive/papelera/`, como la papelera de Drive.
 */
function fakeDrive(): Plugin {
  const root = new URL('./.fakedrive/', import.meta.url)
  const dirs = new Set(['raiz', 'cambios', 'archivos'])
  return {
    name: 'cuaderno-fake-drive',
    apply: 'serve',
    // También con `vite preview`: la web compilada (`build:web` con `VITE_SYNC_BACKEND=dev`) contra la nube falsa (022).
    configureServer: mount,
    configurePreviewServer: mount,
  }
  function mount(server: { middlewares: Connect.Server }) {
    // Google falso para la web (020, D106): da permisos cortos como Google (`#access_token=…`), que
    // caducan; y `/__fakegoogle/config` cambia la duración, cierra la sesión o simula un fallo de Drive.
    const fake = { ttl: 3600, session: 'abierta', mode: '' }
    const tokens = new Map<string, number>()
    server.middlewares.use('/__fakegoogle', (req, res) => {
      const url = new URL(req.url ?? '/', 'http://x')
      if (url.pathname === '/config') {
        const ttl = url.searchParams.get('ttl')
        if (ttl) fake.ttl = Number(ttl)
        for (const k of ['session', 'mode'] as const) if (url.searchParams.has(k)) fake[k] = url.searchParams.get(k) ?? ''
        if (url.searchParams.has('caducar')) tokens.clear()
        res.setHeader('Content-Type', 'application/json')
        return res.end(JSON.stringify({ ...fake, tokens: tokens.size }))
      }
      if (url.pathname !== '/auth') {
        res.statusCode = 404
        return res.end()
      }
      const back = url.searchParams.get('redirect_uri') ?? '/'
      const state = encodeURIComponent(url.searchParams.get('state') ?? '')
      const silent = url.searchParams.get('prompt') === 'none'
      res.statusCode = 302
      if (silent && (fake.session === 'cerrada' || fake.mode === 'revocado')) {
        res.setHeader('Location', `${back}#error=interaction_required&state=${state}`)
        return res.end()
      }
      // Entrar a mano abre la sesión y vuelve a dar permiso.
      if (!silent) {
        fake.session = 'abierta'
        if (fake.mode === 'revocado') fake.mode = ''
      }
      const token = `fake-${Math.random().toString(36).slice(2)}`
      tokens.set(token, Date.now() + fake.ttl * 1000)
      const scope = encodeURIComponent('https://www.googleapis.com/auth/drive.file')
      res.setHeader('Location', `${back}#access_token=${token}&token_type=Bearer&expires_in=${fake.ttl}&scope=${scope}&state=${state}`)
      res.end()
    })
    // GitHub falso para el actualizador (021): cada `cuaderno-<compilación>.apk` de `.fakegithub/` es una beta
    // (`v<compilación>`), con su SHA-256 como lo da GitHub. `/__fakegithub/config?estable=2.19.0-beta.1` la promociona
    // también a estable (`v2.19.0`, el mismo fichero); `?mode=404` hace como si el repo no existiera.
    const gh = { estable: '', mode: '' }
    const ghDir = new URL('./.fakegithub/', import.meta.url)
    server.middlewares.use('/__fakegithub', (req, res) => {
      const url = new URL(req.url ?? '/', 'http://x')
      if (url.pathname === '/config') {
        for (const k of ['estable', 'mode'] as const) if (url.searchParams.has(k)) gh[k] = url.searchParams.get(k) ?? ''
        res.setHeader('Content-Type', 'application/json')
        return res.end(JSON.stringify(gh))
      }
      if (gh.mode === '404') {
        res.statusCode = 404
        return res.end('{"message":"Not Found"}')
      }
      mkdirSync(ghDir, { recursive: true })
      const apks = readdirSync(ghDir).filter((n) => /^cuaderno-[\d.]+(-beta\.\d+)?\.apk$/.test(n))
      if (url.pathname.startsWith('/download/')) {
        const name = decodeURIComponent(url.pathname.slice('/download/'.length))
        if (!apks.includes(name)) {
          res.statusCode = 404
          return res.end()
        }
        res.setHeader('Content-Type', 'application/vnd.android.package-archive')
        return res.end(readFileSync(new URL(name, ghDir)))
      }
      if (url.pathname !== '/releases') {
        res.statusCode = 404
        return res.end()
      }
      const base = `http://${req.headers.host}/__fakegithub/download/`
      const asset = (name: string) => ({
        name,
        browser_download_url: base + encodeURIComponent(name),
        size: statSync(new URL(name, ghDir)).size,
        digest: `sha256:${createHash('sha256').update(readFileSync(new URL(name, ghDir))).digest('hex')}`,
      })
      const list = apks.map((name) => {
        const build = name.slice('cuaderno-'.length, -'.apk'.length)
        return { tag_name: `v${build}`, prerelease: true, draft: false, body: `Beta de prueba ${build}.`, html_url: 'https://github.com/', assets: [asset(name)] }
      })
      if (gh.estable && apks.includes(`cuaderno-${gh.estable}.apk`))
        list.unshift({ tag_name: `v${gh.estable.replace(/-beta\.\d+$/, '')}`, prerelease: false, draft: false, body: 'Estable de prueba.', html_url: 'https://github.com/', assets: [asset(`cuaderno-${gh.estable}.apk`)] })
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(list))
    })
    server.middlewares.use('/__fakedrive', (req, res) => {
      // Con permiso (la web): caducado o retirado, 401, como Drive. El emulador no lo pide.
      const auth = req.headers.authorization
      if (auth) {
        const at = tokens.get(auth.replace(/^Bearer /, ''))
        if (!at || at < Date.now() || fake.mode === 'revocado') {
          res.statusCode = 401
          return res.end()
        }
      }
      if (fake.mode === 'red') {
        res.statusCode = 503
        return res.end()
      }
      if ((req.url ?? '').startsWith('/__raiz')) {
        res.setHeader('Content-Type', 'application/json')
        let has: boolean
        try {
          has = readdirSync(new URL('raiz/', root)).includes('cuaderno.json')
        } catch {
          has = false
        }
        const state = fake.mode === 'papelera' ? 'papelera' : fake.mode === 'otra-cuenta' || !has ? 'falta' : 'ok'
        return res.end(JSON.stringify({ state }))
      }
      if (fake.mode === 'lleno' && req.method === 'PUT') {
        res.statusCode = 403
        return res.end('{"error":{"errors":[{"reason":"storageQuotaExceeded"}]}}')
      }
      const [dir, rawName] = (req.url ?? '').replace(/^\//, '').split('?')[0].split('/')
      const name = rawName ? decodeURIComponent(rawName) : ''
      if (!dirs.has(dir) || name.includes('/') || name.includes('\\') || name.startsWith('.')) {
        res.statusCode = 400
        return res.end()
      }
      const folder = new URL(`${dir}/`, root)
      mkdirSync(folder, { recursive: true })
      if (req.method === 'GET' && !name) {
        // Cuándo se creó cada archivo, como Drive (027): en `cambios` y `archivos` no se reescriben, así que vale su fecha.
        const list = readdirSync(folder).map((n) => {
          const st = statSync(new URL(n, folder))
          return { id: `${dir}/${n}`, name: n, size: st.size, createdTime: st.mtime.toISOString() }
        })
        res.setHeader('Content-Type', 'application/json')
        return res.end(JSON.stringify(list))
      }
      const file = new URL(encodeURIComponent(name), folder)
      if (req.method === 'GET') {
        try {
          return res.end(readFileSync(file))
        } catch {
          res.statusCode = 404
          return res.end()
        }
      }
      if (req.method === 'PUT') {
        const chunks: Buffer[] = []
        req.on('data', (c: Buffer) => chunks.push(c))
        req.on('end', () => {
          writeFileSync(file, Buffer.concat(chunks))
          res.end()
        })
        return
      }
      if (req.method === 'DELETE') {
        const trash = new URL('papelera/', root)
        mkdirSync(trash, { recursive: true })
        try {
          renameSync(file, new URL(`${dir}-${Date.now()}-${encodeURIComponent(name)}`, trash))
        } catch {
          // No existía.
        }
        return res.end()
      }
      res.statusCode = 405
      res.end()
    })
  }
}

/**
 * Service worker de la versión web (D39): guarda la app entera para que abra sin conexión en el iPhone.
 * Lleva la lista de archivos de esta compilación; al publicar otra, el navegador la detecta sola.
 */
function serviceWorker(): Plugin {
  const publicFiles = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']
  return {
    name: 'cuaderno-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = [...publicFiles, ...Object.keys(bundle).filter((f) => f !== 'index.html' && f !== '_headers')]
      const source = readFileSync(new URL('./src/sw/sw.js', import.meta.url), 'utf8')
        .replace('__VERSION__', JSON.stringify(`${version}-${Date.now().toString(36)}`))
        .replace('__FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

/**
 * Las cabeceras de la web en Cloudflare (022, `wrangler.jsonc`): `web/_headers` va a `dist-web/` solo en la
 * compilación web. Se añade después del service worker, que no debe guardarlo: Cloudflare no lo sirve.
 */
function cloudflareHeaders(): Plugin {
  return {
    name: 'cuaderno-cloudflare-headers',
    apply: (_config, env) => env.command === 'build' && env.mode === 'web',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '_headers', source: readFileSync(new URL('./web/_headers', import.meta.url), 'utf8') })
    },
  }
}

export default defineConfig({
  plugins: [react(), fakeDrive(), serviceWorker(), cloudflareHeaders()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: {
    host: true,
    port: 5174,
    strictPort: true,
    // android/ cambia al compilar la APK y provocaría recargas.
    watch: { ignored: ['**/android/**'] },
  },
  // `npm run preview` sirve la versión web con la misma política de seguridad que la publicada (web/_headers).
  preview: { headers: { 'Content-Security-Policy': readFileSync(new URL('./web/_headers', import.meta.url), 'utf8').match(/^ +Content-Security-Policy: (.+)$/m)![1] } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    // `headless.html`: la página sin pantalla con la que Android sincroniza con la app cerrada (D67).
    rollupOptions: { input: { main: 'index.html', headless: 'headless.html' } },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    // La hora de España en cualquier máquina (021): GitHub corre en UTC, y lo que falle allí tiene que fallar aquí.
    // El idioma lo fija .github/workflows (LANG); la app pasa siempre 'es' a Intl. Lo vigila src/test/entorno.test.ts.
    env: { TZ: 'Europe/Madrid' },
  },
})
