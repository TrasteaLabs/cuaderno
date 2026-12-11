/**
 * La subida a Google Drive aguanta los cortes (026): una creación cuya respuesta se pierde no deja dos archivos
 * con el mismo nombre, y una subida por partes que se corta sigue desde donde llegó. Contra un Drive falso que
 * contesta como el de verdad (listas con `q`, subida `multipart` y subida reanudable con 308 y `Range`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { googleDriveRemote } from './googleDrive'
import { RemoteError } from './remote'

interface DriveFile {
  id: string
  name: string
  parent: string
  folder: boolean
  bytes: Uint8Array
}

interface Session {
  name: string
  parent: string
  size: number
  got: Uint8Array
  /** Bytes guardados (siempre múltiplo de 256 KiB salvo al acabar, como Drive). */
  have: number
}

/** Qué hacer con una petición: `antes`, se corta sin llegar; `despues`, llega y se pierde la respuesta. */
type Fault = 'antes' | 'despues' | null

const FOLDER = 'application/vnd.google-apps.folder'
const Q256 = 256 * 1024

function fakeDrive() {
  const files: DriveFile[] = []
  const sessions = new Map<string, Session>()
  let ids = 0
  const log: string[] = []
  let fault: (method: string, url: URL, init: RequestInit) => Fault = () => null
  /** Como un navegador que no deja leer `Range` (CORS): los 308 llegan sin ella. */
  const opts = { hideRange: false }

  const create = (name: string, parent: string, bytes: Uint8Array, folder = false) => {
    const f = { id: `f${++ids}`, name, parent, folder, bytes }
    files.push(f)
    return f
  }

  function query(q: string) {
    const name = /name = '([^']*)'/.exec(q)?.[1]
    const parent = /'([^']*)' in parents/.exec(q)?.[1]
    const onlyFolders = q.includes(`mimeType = '${FOLDER}'`)
    const noFolders = q.includes(`mimeType != '${FOLDER}'`)
    return files.filter((f) => (name === undefined || f.name === name) && (parent === undefined || f.parent === parent) && (!onlyFolders || f.folder) && (!noFolders || !f.folder))
  }

  async function handle(method: string, url: URL, init: RequestInit): Promise<Response> {
    const headers = (init.headers ?? {}) as Record<string, string>
    if (url.host === 'upload.test') {
      const s = sessions.get(url.pathname)
      if (!s) return new Response(null, { status: 404 })
      const range = headers['Content-Range']
      const body = init.body ? new Uint8Array(await new Response(init.body as BodyInit).arrayBuffer()) : new Uint8Array(0)
      const m = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(range)
      if (m) {
        const start = Number(m[1])
        if (start !== s.have) return new Response(null, { status: 400 })
        s.got.set(body, start)
        s.have = start + body.length
      }
      if (s.have === s.size) {
        if (!files.some((f) => f.id === url.pathname)) files.push({ id: url.pathname, name: s.name, parent: s.parent, folder: false, bytes: s.got })
        return new Response('{"id":"x"}', { status: 200 })
      }
      return new Response(null, { status: 308, headers: s.have && !opts.hideRange ? { Range: `bytes=0-${s.have - 1}` } : {} })
    }
    if (url.pathname === '/drive/v3/files' && method === 'GET') {
      const found = query(url.searchParams.get('q') ?? '')
      return Response.json({ files: found.map((f) => ({ id: f.id, name: f.name, size: String(f.bytes.length) })) })
    }
    const got = /^\/drive\/v3\/files\/([^/]+)$/.exec(url.pathname)
    if (got && method === 'GET' && url.searchParams.get('alt') === 'media') {
      const f = files.find((x) => x.id === got[1])
      return f ? new Response(f.bytes as BodyInit) : new Response(null, { status: 404 })
    }
    if (url.pathname === '/drive/v3/files' && method === 'POST') {
      const meta = JSON.parse(String(init.body)) as { name: string; parents: string[] }
      return Response.json({ id: create(meta.name, meta.parents[0], new Uint8Array(0), true).id })
    }
    if (url.pathname === '/upload/drive/v3/files' && url.searchParams.get('uploadType') === 'multipart') {
      const raw = new Uint8Array(await (init.body as Blob).arrayBuffer())
      const text = new TextDecoder('latin1').decode(raw)
      const meta = JSON.parse(/\{.*?\}/.exec(text)![0]) as { name: string; parents: string[] }
      const start = text.indexOf('\r\n\r\n', text.indexOf(`Content-Type: application/octet-stream`)) + 4
      const end = text.lastIndexOf('\r\n--')
      create(meta.name, meta.parents[0], raw.slice(start, end))
      return Response.json({ id: 'x' })
    }
    if (url.pathname === '/upload/drive/v3/files' && url.searchParams.get('uploadType') === 'resumable') {
      const meta = JSON.parse(String(init.body)) as { name: string; parents: string[] }
      const size = Number(headers['X-Upload-Content-Length'])
      const path = `/sesion/${sessions.size + 1}`
      sessions.set(path, { name: meta.name, parent: meta.parents[0], size, got: new Uint8Array(size), have: 0 })
      return new Response(null, { status: 200, headers: { Location: `https://upload.test${path}` } })
    }
    return new Response(null, { status: 404 })
  }

  const fetchStub = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input))
    const method = init.method ?? 'GET'
    const range = (init.headers as Record<string, string> | undefined)?.['Content-Range']
    log.push(`${method} ${url.host === 'upload.test' ? `sesion ${range}` : `${url.pathname}${url.searchParams.get('uploadType') ? `?${url.searchParams.get('uploadType')}` : ''}`}`)
    // Lo que se corta antes de llegar no deja nada; lo que se corta después, sí (y no hay respuesta).
    const f = fault(method, url, init)
    if (f === 'antes') throw new TypeError('Failed to fetch')
    const res = await handle(method, url, init)
    if (f === 'despues') throw new TypeError('Failed to fetch')
    return res
  }
  return {
    files,
    sessions,
    opts,
    log,
    fetch: fetchStub,
    setFault(fn: typeof fault) {
      fault = fn
    },
    named: (name: string) => files.filter((f) => f.name === name && !f.folder),
  }
}

const bigBytes = (n: number) => new Uint8Array(n).map((_, i) => (i * 31 + (i >> 11)) & 255)
/** Iguales byte a byte (comparar megas con `toEqual` es lentísimo). */
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && Buffer.compare(a, b) === 0

describe('Google Drive aguanta los cortes (026)', () => {
  let drive: ReturnType<typeof fakeDrive>
  beforeEach(() => {
    drive = fakeDrive()
    vi.stubGlobal('fetch', drive.fetch)
  })
  afterEach(() => vi.unstubAllGlobals())

  const remote = () => googleDriveRemote(async () => 'token', 'Drive', () => true, async () => undefined)

  /** Un productor que entrega los bytes en trozos de 1 MB, como el cifrado por bloques. */
  const producer = (bytes: Uint8Array) => async (send: (b: Uint8Array) => Promise<void>) => {
    for (let off = 0; off < bytes.length; off += 1024 * 1024) await send(bytes.subarray(off, off + 1024 * 1024))
  }

  it('si se pierde la respuesta al crear un paquete, no queda repetido', async () => {
    const r = remote()
    let first = true
    drive.setFault((method, url) => {
      if (method === 'POST' && url.searchParams.get('uploadType') === 'multipart' && first) {
        first = false
        return 'despues'
      }
      return null
    })
    await r.put('cambios', 'aaaa-00000001.cdc', new Uint8Array([1, 2, 3]))
    expect(drive.named('aaaa-00000001.cdc')).toHaveLength(1)
    expect(drive.named('aaaa-00000001.cdc')[0].bytes).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('si el corte es antes de llegar, lo vuelve a subir, una sola vez', async () => {
    const r = remote()
    let n = 0
    drive.setFault((method, url) => (method === 'POST' && url.searchParams.get('uploadType') === 'multipart' && n++ < 2 ? 'antes' : null))
    await r.put('archivos', 'foto.jpg', new Uint8Array([7, 7]))
    expect(drive.named('foto.jpg')).toHaveLength(1)
  })

  it('un paquete de otra pestaña con el mismo nombre y tamaño no se toma por el propio', async () => {
    const r = remote()
    await r.list('cambios')
    const parent = drive.files.find((f) => f.folder && f.name === 'cambios')!.id
    drive.files.push({ id: 'otra', name: 'aaaa-00000003.cdc', parent, folder: false, bytes: new Uint8Array([9, 9, 9]) })
    let first = true
    drive.setFault((method, url) => {
      if (method === 'POST' && url.searchParams.get('uploadType') === 'multipart' && first) {
        first = false
        return 'antes'
      }
      return null
    })
    await r.put('cambios', 'aaaa-00000003.cdc', new Uint8Array([1, 2, 3]))
    expect(drive.named('aaaa-00000003.cdc').map((f) => [...f.bytes])).toEqual([
      [9, 9, 9],
      [1, 2, 3],
    ])
  })

  it('un límite de Google (429) al crear se espera y se reintenta: no es «sin conexión»', async () => {
    const r = remote()
    let n = 0
    const real = drive.fetch
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = new URL(String(input))
      if ((init.method ?? 'GET') === 'POST' && url.searchParams.get('uploadType') === 'multipart' && n++ < 3) return new Response(null, { status: 429 })
      return real(input, init)
    })
    await r.put('cambios', 'aaaa-00000004.cdc', new Uint8Array([4]))
    expect(drive.named('aaaa-00000004.cdc')).toHaveLength(1)
  })

  it('sin conexión de verdad, «red» y nada creado', async () => {
    const r = remote()
    await r.list('cambios')
    drive.setFault((method, url) => (method === 'POST' && url.searchParams.get('uploadType') === 'multipart' ? 'antes' : null))
    await expect(r.put('cambios', 'aaaa-00000002.cdc', new Uint8Array([1]))).rejects.toMatchObject({ code: 'red' })
    expect(drive.named('aaaa-00000002.cdc')).toHaveLength(0)
  })

  it('una parte que se corta a medias sigue desde donde llegó, en la misma sesión, y el vídeo queda idéntico', async () => {
    const r = remote()
    const video = bigBytes(20 * 1024 * 1024)
    // La segunda parte (desde 8 MB) se corta cuando Drive ha guardado 3 MB de ella, y la respuesta se pierde.
    const handlePartial = drive.fetch
    let partial = false
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const range = (init.headers as Record<string, string> | undefined)?.['Content-Range']
      if (!partial && range?.startsWith(`bytes ${8 * 1024 * 1024}-`)) {
        partial = true
        const s = [...drive.sessions.values()][0]
        const body = new Uint8Array(await new Response(init.body as BodyInit).arrayBuffer())
        s.got.set(body.subarray(0, 12 * Q256), s.have)
        s.have += 12 * Q256
        drive.log.push(`PUT sesion ${range} (cortada)`)
        throw new TypeError('Failed to fetch')
      }
      return handlePartial(input, init)
    })
    await r.putStream('archivos', 'video.mp4', video.length, producer(video))
    expect(drive.sessions.size).toBe(1)
    const [up] = drive.named('video.mp4')
    expect(same(up.bytes, video)).toBe(true)
    // Tras el corte se pregunta hasta dónde llegó y se manda solo lo que faltaba.
    const resumed = 8 * 1024 * 1024 + 12 * Q256
    expect(drive.log).toContain(`PUT sesion bytes */${video.length}`)
    expect(drive.log).toContain(`PUT sesion bytes ${resumed}-${16 * 1024 * 1024 - 1}/${video.length}`)
  })

  it('si se pierde la respuesta de la última parte, se pregunta y queda subido una vez', async () => {
    const r = remote()
    const video = bigBytes(9 * 1024 * 1024)
    let lost = false
    drive.setFault((_m, url, init) => {
      const range = (init.headers as Record<string, string>)['Content-Range']
      if (!lost && url.host === 'upload.test' && range?.startsWith(`bytes ${8 * 1024 * 1024}-`)) {
        lost = true
        return 'despues'
      }
      return null
    })
    await r.putStream('archivos', 'video2.mp4', video.length, producer(video))
    expect(drive.named('video2.mp4')).toHaveLength(1)
    expect(same(drive.named('video2.mp4')[0].bytes, video)).toBe(true)
  })

  it('si el navegador no deja leer `Range`, un vídeo grande sube igual, entero y una vez', async () => {
    drive.opts.hideRange = true
    const video = bigBytes(20 * 1024 * 1024)
    await remote().putStream('archivos', 'video4.mp4', video.length, producer(video))
    expect(drive.named('video4.mp4')).toHaveLength(1)
    expect(same(drive.named('video4.mp4')[0].bytes, video)).toBe(true)
    // Cada parte, una sola vez.
    expect(drive.log.filter((l) => l.startsWith('PUT sesion bytes ') && !l.includes('*'))).toHaveLength(3)
  })

  it('sin `Range` legible y con una parte cortada antes de llegar, se reenvía esa parte y queda entero una vez', async () => {
    drive.opts.hideRange = true
    const video = bigBytes(9 * 1024 * 1024)
    let cut = false
    drive.setFault((_m, url, init) => {
      if (!cut && url.host === 'upload.test' && (init.headers as Record<string, string>)['Content-Range']?.startsWith(`bytes ${8 * 1024 * 1024}-`)) {
        cut = true
        return 'antes'
      }
      return null
    })
    await remote().putStream('archivos', 'video5.mp4', video.length, producer(video))
    expect(drive.named('video5.mp4')).toHaveLength(1)
    expect(same(drive.named('video5.mp4')[0].bytes, video)).toBe(true)
  })

  it('una parte que no llega tras unos intentos: «red», y no queda nada a medias en la carpeta', async () => {
    const r = remote()
    const video = bigBytes(9 * 1024 * 1024)
    drive.setFault((_m, url, init) => (url.host === 'upload.test' && (init.headers as Record<string, string>)['Content-Range']?.startsWith(`bytes ${8 * 1024 * 1024}-`) ? 'antes' : null))
    const err = await r.putStream('archivos', 'video3.mp4', video.length, producer(video)).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(RemoteError)
    expect((err as RemoteError).code).toBe('red')
    expect(drive.named('video3.mp4')).toHaveLength(0)
  })
})
