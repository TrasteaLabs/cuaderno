import { describe, expect, it, vi } from 'vitest'
import { CHECK_INTERVAL_MS, checkDue, createUpdater, fetchReleases, type UpdaterDeps } from './updater'
import type { GithubRelease } from './releases'
import type { UpdaterNative } from '../native/updater'

const SHA = 'b'.repeat(64)
const release = (tag: string, prerelease = tag.includes('beta')): GithubRelease => {
  const build = tag.replace(/^v/, '').includes('beta') ? tag.replace(/^v/, '') : `${tag.replace(/^v/, '')}-beta.1`
  return {
    tag_name: tag,
    prerelease,
    html_url: `https://github.com/TrasteaLabs/cuaderno/releases/tag/${tag}`,
    assets: [{ name: `cuaderno-${build}.apk`, browser_download_url: `https://github.com/x/${build}.apk`, size: 100, digest: `sha256:${SHA}` }],
  }
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function fakeNative(o: { versionName?: string; packageName?: string; download?: UpdaterNative['download']; install?: UpdaterNative['install'] } = {}) {
  const handlers: Record<string, (x: never) => void> = {}
  const native = {
    info: vi.fn(async () => ({ packageName: o.packageName ?? 'com.trastealabs.cuaderno', versionName: o.versionName ?? '2.18.0-beta.1', versionCode: 21800, canInstall: true })),
    download: vi.fn(o.download ?? (async () => ({ path: '/cache/update/x.apk' }))),
    install: vi.fn(o.install ?? (async () => ({ started: true, needsPermission: false }))),
    addListener: vi.fn(async (event: string, cb: (x: never) => void) => {
      handlers[event] = cb
      return { remove: async () => {} }
    }),
  }
  return { native: native as unknown as UpdaterNative & typeof native, emit: (event: string, x: unknown) => handlers[event]?.(x as never) }
}

function memoryStorage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }
}

function make(o: Partial<UpdaterDeps> & { now?: () => number } = {}) {
  const fetchSpy = vi.fn(o.fetch ?? (async () => json([release('v2.19.0')])))
  const deps: UpdaterDeps = {
    fetch: fetchSpy as unknown as typeof fetch,
    native: o.native === undefined ? fakeNative().native : o.native,
    storage: o.storage ?? memoryStorage(),
    now: o.now ?? (() => 1_000_000_000_000),
    apiUrl: 'https://api.github.com/repos/TrasteaLabs/cuaderno/releases?per_page=100',
    devServer: o.devServer ?? false,
  }
  return { updater: createUpdater(deps), fetchSpy, deps }
}

describe('El actualizador (021)', () => {
  it('apagado («Buscar versiones nuevas» sin marcar) no hace ninguna petición al abrir', async () => {
    const { updater, fetchSpy } = make()
    updater.setAuto(false)
    await updater.checkIfDue()
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(updater.get().lastCheck).toBe(0)
  })

  it('encendido de serie: comprueba al abrir, como mucho una vez al día', async () => {
    let now = 1_000_000_000_000
    const { updater, fetchSpy } = make({ now: () => now })
    expect(updater.get().auto).toBe(true)
    await updater.checkIfDue()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(updater.get().found?.tag).toBe('v2.19.0')
    now += CHECK_INTERVAL_MS - 1
    await updater.checkIfDue()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    now += 1
    await updater.checkIfDue()
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(checkDue(5, 10)).toBe(true)
  })

  it('en la web y en «Cuaderno dev» no comprueba nunca (salvo con el servidor de desarrollo)', async () => {
    const web = make({ native: null })
    await web.updater.check()
    expect(web.fetchSpy).not.toHaveBeenCalled()
    expect(web.updater.get().enabled).toBe(false)
    const dev = make({ native: fakeNative({ packageName: 'com.trastealabs.cuaderno.dev' }).native })
    await dev.updater.checkIfDue()
    expect(dev.fetchSpy).not.toHaveBeenCalled()
    const devServer = make({ native: fakeNative({ packageName: 'com.trastealabs.cuaderno.dev' }).native, devServer: true })
    await devServer.updater.checkIfDue()
    expect(devServer.fetchSpy).toHaveBeenCalled()
  })

  it('sin repositorio, sin conexión, con límite o con algo raro: no rompe y dice por qué', async () => {
    const cases: [() => Promise<Response>, string][] = [
      [async () => json({ message: 'Not Found' }, 404), 'not-found'],
      [async () => Promise.reject(new TypeError('Failed to fetch')), 'offline'],
      [async () => json({}, 403), 'rate'],
      [async () => json({}, 500), 'other'],
      [async () => json({ no: 'es una lista' }), 'other'],
      [async () => new Response('<html>', { status: 200 }), 'other'],
    ]
    for (const [f, failure] of cases) {
      const { updater } = make({ fetch: f as unknown as typeof fetch })
      await updater.check()
      expect(updater.get().lastFailure, failure).toBe(failure)
      expect(updater.get().checking).toBe(false)
      expect(updater.get().found).toBeNull()
    }
  })

  it('si la lista no trae ninguna estable, pregunta también por la última estable', async () => {
    const calls: string[] = []
    const r = await fetchReleases((async (url: string) => {
      calls.push(url)
      return url.endsWith('/latest') ? json(release('v2.18.0', false)) : json([release('v2.19.0-beta.1')])
    }) as unknown as typeof fetch, 'https://api.github.com/repos/o/r/releases?per_page=100')
    expect(calls).toEqual(['https://api.github.com/repos/o/r/releases?per_page=100', 'https://api.github.com/repos/o/r/releases/latest'])
    expect('ok' in r && r.ok.map((x) => x.tag_name)).toEqual(['v2.19.0-beta.1', 'v2.18.0'])
  })

  it('las betas, solo con «Recibir versiones beta»; al quitarlo, la beta encontrada deja de ofrecerse', async () => {
    const { updater } = make({ fetch: (async () => json([release('v2.19.0-beta.2'), release('v2.18.0', false)])) as unknown as typeof fetch, native: fakeNative({ versionName: '2.17.0-beta.1' }).native })
    await updater.check()
    expect(updater.get().found?.tag).toBe('v2.18.0')
    updater.setBeta(true)
    await updater.check()
    expect(updater.get().found?.tag).toBe('v2.19.0-beta.2')
    updater.setBeta(false)
    expect(updater.get().found).toBeNull()
  })

  it('al quitar las betas con una ya bajada, vuelve a mirar y ofrece la estable, sin decir «al día»', async () => {
    const { updater } = make({ fetch: (async () => json([release('v2.19.0-beta.2'), release('v2.18.0', false)])) as unknown as typeof fetch, native: fakeNative({ versionName: '2.17.0-beta.1' }).native })
    updater.setBeta(true)
    await updater.check()
    await updater.download()
    expect(updater.get().phase.kind).toBe('ready')
    updater.setBeta(false)
    expect(updater.get()).toMatchObject({ found: null, lastCheck: 0, phase: { kind: 'idle' } })
    await vi.waitFor(() => expect(updater.get().found?.tag).toBe('v2.18.0'))
  })

  it('si se quitan mientras baja una beta, al acabar no se ofrece instalarla', async () => {
    let finish!: () => void
    const { native } = fakeNative({ versionName: '2.17.0-beta.1', download: () => new Promise((r) => (finish = () => r({ path: '/cache/update/x.apk' }))) })
    const { updater } = make({ fetch: (async () => json([release('v2.19.0-beta.2'), release('v2.18.0', false)])) as unknown as typeof fetch, native })
    updater.setBeta(true)
    await updater.check()
    const downloading = updater.download()
    updater.setBeta(false)
    // Mientras baja, la tarjeta sigue diciendo cuál.
    expect(updater.get()).toMatchObject({ phase: { kind: 'downloading' }, found: { tag: 'v2.19.0-beta.2' } })
    finish()
    await downloading
    expect(updater.get().phase.kind).toBe('idle')
    await vi.waitFor(() => expect(updater.get().found?.tag).toBe('v2.18.0'))
  })

  it('baja, comprueba e instala; sin permiso, lo pide y se vuelve a pulsar', async () => {
    const { native, emit } = fakeNative({
      install: vi
        .fn()
        .mockResolvedValueOnce({ started: false, needsPermission: true })
        .mockResolvedValue({ started: true, needsPermission: false }),
    })
    const { updater } = make({ native })
    await updater.check()
    await updater.download()
    expect(native.download).toHaveBeenCalledWith({ url: 'https://github.com/x/2.19.0-beta.1.apk', sha256: SHA, versionName: '2.19.0-beta.1', size: 100 })
    expect(updater.get().phase).toEqual({ kind: 'ready', path: '/cache/update/x.apk' })
    await updater.install()
    expect(updater.get().phase.kind).toBe('permission')
    await updater.install()
    expect(updater.get().phase.kind).toBe('installing')
    // Cancelada en la ventana de Android: otra vez «Instalar».
    emit('installStatus', { status: 'aborted' })
    expect(updater.get().phase.kind).toBe('ready')
  })

  it('un APK con otra firma o con otro SHA-256 no se instala: el plugin lo rechaza y se dice', async () => {
    for (const code of ['signature', 'digest'] as const) {
      const { native } = fakeNative({ download: async () => Promise.reject(Object.assign(new Error('x'), { code })) })
      const { updater } = make({ native })
      await updater.check()
      await updater.download()
      expect(updater.get().phase).toEqual({ kind: 'failed', problem: code })
      await updater.install()
      expect(native.install).not.toHaveBeenCalled()
    }
  })

  it('sin el SHA-256 de GitHub no se baja', async () => {
    const noDigest = release('v2.19.0')
    noDigest.assets![0].digest = null
    const { native } = fakeNative()
    const { updater } = make({ native, fetch: (async () => json([noDigest])) as unknown as typeof fetch })
    await updater.check()
    await updater.download()
    expect(native.download).not.toHaveBeenCalled()
    expect(updater.get().phase).toEqual({ kind: 'failed', problem: 'no-digest' })
  })

  it('recuerda sus ajustes y lo encontrado; lo ya instalado deja de ofrecerse', async () => {
    const storage = memoryStorage()
    const first = make({ storage })
    first.updater.setBeta(true)
    await first.updater.check()
    expect(JSON.parse(storage.m.get('cuaderno.update')!)).toMatchObject({ beta: true, found: { tag: 'v2.19.0' } })
    const again = make({ storage, native: fakeNative({ versionName: '2.19.0-beta.1' }).native })
    await again.updater.init()
    expect(again.updater.get().beta).toBe(true)
    expect(again.updater.get().found).toBeNull()
    // Lo guardado roto: los de serie, sin romper.
    const broken = make({ storage: memoryStorage({ 'cuaderno.update': '{roto' }) })
    expect(broken.updater.get()).toMatchObject({ auto: true, beta: false, found: null })
  })

  it('tras instalar una estable, la instalada se llama como la estable, no como la beta de su APK', async () => {
    const storage = memoryStorage()
    const first = make({ storage, fetch: (async () => json([release('v2.19.0', false)])) as unknown as typeof fetch })
    await first.updater.check()
    await first.updater.download()
    await first.updater.install()
    const after = make({ storage, native: fakeNative({ versionName: '2.19.0-beta.1' }).native })
    await after.updater.init()
    expect(after.updater.get().installedLabel).toBe('2.19.0')
    // Otra compilación instalada a mano: su nombre de siempre.
    const other = make({ storage, native: fakeNative({ versionName: '2.19.0-beta.4' }).native })
    await other.updater.init()
    expect(other.updater.get().installedLabel).toBe('2.19.0 beta 4')
  })

  it('si la ventana de Android no sale, «Instalar» se puede volver a pulsar', async () => {
    const { native } = fakeNative()
    const { updater } = make({ native })
    await updater.check()
    await updater.download()
    await updater.install()
    expect(updater.get().phase.kind).toBe('installing')
    await updater.install()
    expect(native.install).toHaveBeenCalledTimes(2)
  })

  it('sin el SHA-256 de GitHub no dice que el fichero era malo: no se ha bajado nada', async () => {
    const noDigest = release('v2.19.0')
    noDigest.assets![0].digest = null
    const { updater } = make({ fetch: (async () => json([noDigest])) as unknown as typeof fetch })
    await updater.check()
    await updater.download()
    expect(updater.get().phase).toEqual({ kind: 'failed', problem: 'no-digest' })
  })
})
