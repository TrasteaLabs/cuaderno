import { RemoteError, type Remote, type RemoteDir, type RemoteFile } from './remote'

/**
 * La carpeta de la familia en Google Drive (D39), con la API REST v3 y el permiso `drive.file`: la app
 * solo ve las carpetas y archivos que ha creado ella (y las dos apps, Android y web, son la misma app
 * para Google porque comparten proyecto).
 */
const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'
const FOLDER = 'application/vnd.google-apps.folder'
const BIN = 'application/octet-stream'
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
// Las pruebas con una cuenta real usan otra carpeta (VITE_DRIVE_FOLDER) para no tocar la de la familia.
export const ROOT_NAME = (import.meta.env.VITE_DRIVE_FOLDER as string | undefined) || 'Cuaderno'
/** Hasta aquí, una sola petición; por encima, subida reanudable. */
const MULTIPART_MAX = 5 * 1024 * 1024
/** Partes de la subida por trozos: múltiplo de 256 KiB, como pide Drive (D42). */
const PART = 8 * 1024 * 1024

/** `force` pide un token nuevo (el anterior ha caducado o lo han revocado). */
export type TokenSource = (force?: boolean) => Promise<string>

const q = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * `canCreateRoot`: si puede crear la carpeta del cuaderno cuando no está. Solo un móvil que aún no ha sincronizado
 * (o que lo pide con «Crear la carpeta de nuevo»); los demás paran con `carpeta` en vez de empezar una a medias.
 */
export function googleDriveRemote(token: TokenSource, label = 'Google Drive', canCreateRoot: () => boolean = () => true): Remote {
  const folders = new Map<RemoteDir, Promise<string>>()

  async function call(url: string, init: RequestInit = {}, attempt = 0, renewed = false): Promise<Response> {
    let res: Response
    try {
      res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${await token(renewed)}` } })
    } catch (e) {
      if (e instanceof RemoteError) throw e
      if (attempt < 2) {
        await sleep(1000 * (attempt + 1))
        return call(url, init, attempt + 1, renewed)
      }
      throw new RemoteError('red', 'Sin conexión con Google Drive')
    }
    if (res.ok) return res
    if (res.status === 401 && !renewed) return call(url, init, attempt, true)
    // Con un permiso recién dado y aun así 401: lo han retirado desde la cuenta de Google.
    if (res.status === 401) throw new RemoteError('auth', 'Google pide volver a conectar la cuenta')
    const body = await res.text().catch(() => '')
    if (res.status === 403 && /storageQuotaExceeded/.test(body)) throw new RemoteError('lleno', 'Google Drive está lleno')
    const retry = res.status === 429 || res.status >= 500 || (res.status === 403 && /rateLimitExceeded|userRateLimitExceeded/.test(body))
    if (retry && attempt < 4) {
      await sleep(1000 * 2 ** attempt + Math.random() * 500)
      return call(url, init, attempt + 1, renewed)
    }
    if (res.status === 403) throw new RemoteError('auth', 'Google Drive no da permiso a la app')
    throw new RemoteError('otro', `Google Drive ha respondido ${res.status}`)
  }

  const json = async <T>(url: string, init?: RequestInit) => (await (await call(url, init)).json()) as T

  async function listQuery(query: string, fields = 'id,name,size'): Promise<RemoteFile[]> {
    const out: RemoteFile[] = []
    let page: string | undefined
    do {
      const params = new URLSearchParams({ q: query, fields: `nextPageToken,files(${fields})`, pageSize: '1000', orderBy: 'createdTime', spaces: 'drive' })
      if (page) params.set('pageToken', page)
      const r = await json<{ nextPageToken?: string; files: { id: string; name: string; size?: string }[] }>(`${API}/files?${params}`)
      for (const f of r.files) out.push({ id: f.id, name: f.name, size: Number(f.size ?? 0) })
      page = r.nextPageToken
    } while (page)
    return out
  }

  /**
   * La carpeta del cuaderno, esté donde esté de este Drive: con `drive.file` solo se ven las que creó la app,
   * así que si la familia la mueve a otra carpeta se sigue encontrando (020).
   */
  const rootQuery = () => `name = '${q(ROOT_NAME)}' and mimeType = '${FOLDER}'`

  /** Busca la carpeta y, si no está, la crea. Si hay dos (dos móviles a la vez), se queda la más antigua. */
  async function ensureFolder(name: string, parent: string): Promise<string> {
    const found = await listQuery(parent === 'root' ? `${rootQuery()} and trashed = false` : `name = '${q(name)}' and mimeType = '${FOLDER}' and '${q(parent)}' in parents and trashed = false`, 'id,name')
    if (found[0]) return found[0].id
    if (parent === 'root' && !canCreateRoot()) throw new RemoteError('carpeta', 'En esta cuenta de Google no está la carpeta del cuaderno')
    const created = await json<{ id: string }>(`${API}/files?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }),
    })
    return created.id
  }

  function folder(dir: RemoteDir): Promise<string> {
    let p = folders.get(dir)
    if (!p) {
      p = dir === 'raiz' ? ensureFolder(ROOT_NAME, 'root') : folder('raiz').then((root) => ensureFolder(dir, root))
      p.catch(() => folders.delete(dir))
      folders.set(dir, p)
    }
    return p
  }

  async function upload(parent: string, name: string, bytes: Uint8Array, existing?: string) {
    const meta = existing ? {} : { name, parents: [parent], mimeType: BIN }
    const target = existing ? `${UPLOAD}/files/${existing}` : `${UPLOAD}/files`
    const method = existing ? 'PATCH' : 'POST'
    if (bytes.length <= MULTIPART_MAX) {
      const boundary = `cuaderno${crypto.randomUUID().replace(/-/g, '')}`
      const body = new Blob([
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: ${BIN}\r\n\r\n`,
        bytes as BlobPart,
        `\r\n--${boundary}--`,
      ])
      await call(`${target}?uploadType=multipart&fields=id`, { method, headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body })
      return
    }
    const start = await call(`${target}?uploadType=resumable&fields=id`, {
      method,
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': BIN, 'X-Upload-Content-Length': String(bytes.length) },
      body: JSON.stringify(meta),
    })
    const session = start.headers.get('Location')
    if (!session) throw new RemoteError('otro', 'Google Drive no ha abierto la subida')
    await call(session, { method: 'PUT', headers: { 'Content-Type': BIN }, body: bytes as BodyInit })
  }

  return {
    label,
    async list(dir) {
      return listQuery(`'${q(await folder(dir))}' in parents and mimeType != '${FOLDER}' and trashed = false`)
    },
    async find(dir, name) {
      return (await listQuery(`name = '${q(name)}' and '${q(await folder(dir))}' in parents and trashed = false`))[0] ?? null
    },
    async get(_dir, file) {
      return new Uint8Array(await (await call(`${API}/files/${file.id}?alt=media`)).arrayBuffer())
    },
    async put(dir, name, bytes) {
      const parent = await folder(dir)
      // Solo los de la raíz se sustituyen; en `cambios` y `archivos` cada nombre se escribe una vez.
      const existing = dir === 'raiz' ? (await this.find(dir, name))?.id : undefined
      await upload(parent, name, bytes, existing)
    },
    async peek(cursor) {
      // Cursor: fecha de creación (del servidor) de lo último visto y los nombres creados en ese instante.
      const prev = cursor ? (JSON.parse(cursor) as { t: string; at: string[] }) : null
      const parents = `('${q(await folder('cambios'))}' in parents or '${q(await folder('archivos'))}' in parents)`
      const params = new URLSearchParams({
        q: prev ? `${parents} and createdTime >= '${prev.t}' and trashed = false` : `${parents} and trashed = false`,
        fields: 'files(name,createdTime)',
        orderBy: 'createdTime desc',
        pageSize: prev ? '200' : '1',
        spaces: 'drive',
      })
      const r = await json<{ files: { name: string; createdTime: string }[] }>(`${API}/files?${params}`)
      if (!prev) {
        const last = r.files[0]
        return { cursor: JSON.stringify({ t: last?.createdTime ?? new Date(0).toISOString(), at: last ? [last.name] : [] }), names: [] }
      }
      const seen = new Set(prev.at)
      const names = r.files.filter((f) => !(f.createdTime === prev.t && seen.has(f.name))).map((f) => f.name)
      const t = r.files[0]?.createdTime ?? prev.t
      const at = r.files.filter((f) => f.createdTime === t).map((f) => f.name)
      return { cursor: JSON.stringify({ t, at: t === prev.t ? [...new Set([...prev.at, ...at])] : at }), names }
    },
    async getRange(_dir, file, offset, length) {
      const res = await call(`${API}/files/${file.id}?alt=media`, { headers: { Range: `bytes=${offset}-${offset + length - 1}` } })
      const bytes = new Uint8Array(await res.arrayBuffer())
      return res.status === 206 ? bytes : bytes.subarray(offset, offset + length)
    },
    async putStream(dir, name, size, produce) {
      const parent = await folder(dir)
      const start = await call(`${UPLOAD}/files?uploadType=resumable&fields=id`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': BIN, 'X-Upload-Content-Length': String(size) },
        body: JSON.stringify({ name, parents: [parent], mimeType: BIN }),
      })
      const session = start.headers.get('Location')
      if (!session) throw new RemoteError('otro', 'Google Drive no ha abierto la subida')
      let buf = new Uint8Array(PART)
      let len = 0
      let sent = 0
      const flush = async (last: boolean) => {
        const end = sent + len - 1
        let res: Response
        try {
          // La sesión ya está autorizada por su dirección: no lleva token.
          res = await fetch(session, { method: 'PUT', headers: { 'Content-Range': `bytes ${sent}-${end}/${size}` }, body: buf.slice(0, len) as BodyInit })
        } catch {
          throw new RemoteError('red', 'Sin conexión con Google Drive')
        }
        // 308: Drive ha recibido la parte y espera la siguiente.
        if (!(last ? res.ok : res.status === 308)) throw new RemoteError(res.status === 403 ? 'lleno' : 'otro', `Google Drive ha respondido ${res.status} a una parte de la subida`)
        sent += len
        len = 0
      }
      await produce(async (bytes) => {
        let off = 0
        while (off < bytes.length) {
          if (len === PART) await flush(false)
          const n = Math.min(PART - len, bytes.length - off)
          buf.set(bytes.subarray(off, off + n), len)
          len += n
          off += n
        }
      })
      if (sent + len !== size) throw new RemoteError('otro', 'El tamaño de la subida no cuadra')
      await flush(true)
      buf = new Uint8Array(0)
    },
    async rootState() {
      const live = await listQuery(`${rootQuery()} and trashed = false`, 'id,name')
      if (live[0]) {
        // La de esta sesión era otra (la anterior, en la papelera o borrada): se vuelven a buscar las carpetas.
        const cached = await folders.get('raiz')?.catch(() => null)
        if (cached && cached !== live[0].id) {
          folders.clear()
          return 'nueva'
        }
        return 'ok'
      }
      return (await listQuery(rootQuery(), 'id,name')).length ? 'papelera' : 'falta'
    },
    async remove(_dir, file) {
      await call(`${API}/files/${file.id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) })
    },
  }
}
