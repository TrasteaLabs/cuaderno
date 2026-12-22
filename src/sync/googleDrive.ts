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
const ROOT_NAME = (import.meta.env.VITE_DRIVE_FOLDER as string | undefined) || 'Cuaderno'
/** Hasta aquí, una sola petición; por encima, subida reanudable. */
const MULTIPART_MAX = 5 * 1024 * 1024
/** Partes de la subida por trozos: múltiplo de 256 KiB, como pide Drive (D42). */
const PART = 8 * 1024 * 1024

/** `force` pide un token nuevo (el anterior ha caducado o lo han revocado). */
export type TokenSource = (force?: boolean) => Promise<string>

const q = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/**
 * El siguiente byte que espera una subida por partes, según su `Range: bytes=0-<último>`. Sin la cabecera, null:
 * puede ser que no haya nada guardado o que el navegador no la deje leer (CORS), y no se distingue.
 */
function nextByte(res: Response): number | null {
  const m = /bytes=0-(\d+)/.exec(res.headers.get('Range') ?? '')
  return m ? Number(m[1]) + 1 : null
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i])

/** Hasta dónde ha guardado Drive una subida por partes: el siguiente byte que espera, o `size` si ya está entera. */
async function uploadedSoFar(session: string, size: number): Promise<number> {
  let res: Response
  try {
    res = await fetch(session, { method: 'PUT', headers: { 'Content-Range': `bytes */${size}` } })
  } catch {
    throw new RemoteError('red', 'Sin conexión con Google Drive')
  }
  if (res.ok) return size
  // Sin `Range` no se sabe hasta dónde llegó: se deja para la vuelta siguiente, que empieza de cero.
  if (res.status === 308) {
    const next = nextByte(res)
    if (next === null) throw new RemoteError('red', 'Google Drive no dice hasta dónde llegó la subida')
    return next
  }
  if (res.status >= 500 || res.status === 429) throw new RemoteError('red', 'Google Drive no responde')
  throw new RemoteError('otro', `Google Drive no ha podido completar el envío (${res.status})`)
}

/**
 * `canCreateRoot`: si puede crear la carpeta del cuaderno cuando no está. Solo un móvil que aún no ha sincronizado
 * (o que lo pide con «Crear la carpeta de nuevo»); los demás paran con `carpeta` en vez de empezar una a medias.
 */
export function googleDriveRemote(token: TokenSource, label = 'Google Drive', canCreateRoot: () => boolean = () => true, pause: (ms: number) => Promise<void> = sleep): Remote {
  const folders = new Map<RemoteDir, Promise<string>>()

  /**
   * Una petición a Drive, con sus reintentos. `once`: sin reintentar por su cuenta si se corta o Drive no responde
   * (`red`): una subida que crea un archivo se reintenta en `put`, que antes mira si ya se creó (026).
   */
  async function call(url: string, init: RequestInit = {}, attempt = 0, renewed = false, once = false): Promise<Response> {
    let res: Response
    try {
      res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${await token(renewed)}` } })
    } catch (e) {
      if (e instanceof RemoteError) throw e
      if (attempt < 2 && !once) {
        await pause(1000 * (attempt + 1))
        return call(url, init, attempt + 1, renewed)
      }
      throw new RemoteError('red', 'Sin conexión con Google Drive')
    }
    if (res.ok) return res
    if (res.status === 401 && !renewed) return call(url, init, attempt, true, once)
    // Con un permiso recién dado y aun así 401: lo han retirado desde la cuenta de Google.
    if (res.status === 401) throw new RemoteError('auth', 'Google pide volver a conectar la cuenta')
    const body = await res.text().catch(() => '')
    if (res.status === 403 && /storageQuotaExceeded/.test(body)) throw new RemoteError('lleno', 'Google Drive está lleno')
    const retry = res.status === 429 || res.status >= 500 || (res.status === 403 && /rateLimitExceeded|userRateLimitExceeded/.test(body))
    // Un 5xx a una creación puede haberla hecho igual: lo reintenta `put`, que antes mira. Un límite de Google
    // (429, `rateLimitExceeded`) no ha creado nada: se espera y se reintenta aquí, como siempre.
    if (retry && once && res.status >= 500) throw new RemoteError('red', `Google Drive no responde (${res.status})`)
    if (retry && attempt < 4) {
      await pause(1000 * 2 ** attempt + Math.random() * 500)
      return call(url, init, attempt + 1, renewed, once)
    }
    // Un límite de Google que no pasa: se reintenta en la vuelta siguiente, sin pedir volver a conectar.
    if (retry) throw new RemoteError('otro', `Google Drive no responde (${res.status})`)
    if (res.status === 403) throw new RemoteError('auth', 'Google Drive no da permiso a la app')
    throw new RemoteError('otro', `Google Drive no ha podido completar la operación (${res.status})`)
  }

  const json = async <T>(url: string, init?: RequestInit) => (await (await call(url, init)).json()) as T

  async function listQuery(query: string, fields = 'id,name,size,createdTime'): Promise<RemoteFile[]> {
    const out: RemoteFile[] = []
    let page: string | undefined
    do {
      const params = new URLSearchParams({ q: query, fields: `nextPageToken,files(${fields})`, pageSize: '1000', orderBy: 'createdTime', spaces: 'drive' })
      if (page) params.set('pageToken', page)
      const r = await json<{ nextPageToken?: string; files: { id: string; name: string; size?: string; createdTime?: string }[] }>(`${API}/files?${params}`)
      for (const f of r.files) out.push({ id: f.id, name: f.name, size: Number(f.size ?? 0), ...(f.createdTime ? { createdTime: f.createdTime } : {}) })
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

  /** Sube `bytes` (crea el archivo o, con `existing`, sustituye su contenido). `once`: sin reintentos propios. */
  async function upload(parent: string, name: string, bytes: Uint8Array, existing?: string, once = false) {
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
      await call(`${target}?uploadType=multipart&fields=id`, { method, headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body }, 0, false, once)
      return
    }
    const session = await openSession(target, method, meta, bytes.length)
    await sendResumable(session, bytes.length, (send) => send(bytes))
  }

  /** Abre una subida por partes. Abrirla no crea nada en Drive: se puede reintentar sin miedo. */
  async function openSession(target: string, method: string, meta: object, size: number): Promise<string> {
    const start = await call(`${target}?uploadType=resumable&fields=id`, {
      method,
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': BIN, 'X-Upload-Content-Length': String(size) },
      body: JSON.stringify(meta),
    })
    const session = start.headers.get('Location')
    if (!session) throw new RemoteError('otro', 'Google Drive no ha abierto la subida')
    return session
  }

  /**
   * Envía por partes de 8 MB lo que `produce` va entregando (D42). Si una parte se corta o Drive no responde, se
   * pregunta a la sesión hasta dónde llegó (`bytes *\/total`, que contesta 308 con `Range`) y se sigue desde ahí,
   * unas pocas veces (026). La sesión no se guarda: si la vuelta muere, la próxima empieza de cero.
   */
  async function sendResumable(session: string, size: number, produce: (send: (bytes: Uint8Array) => Promise<void>) => Promise<void>) {
    let buf = new Uint8Array(Math.min(PART, size))
    let len = 0
    /** Lo que Drive ya tiene antes de lo que hay en `buf`. */
    let sent = 0
    const flush = async () => {
      /** Desde dónde de `buf` falta por enviar. */
      let from = 0
      for (let tries = 0; ; ) {
        // La sesión ya está autorizada por su dirección: no lleva token. Un corte da `null`.
        const res: Response | null = await fetch(session, { method: 'PUT', headers: { 'Content-Range': `bytes ${sent + from}-${sent + len - 1}/${size}` }, body: buf.slice(from, len) as BodyInit }).catch(() => null)
        let next: number | null = null
        // Un 308 sin `Range` legible a una parte que no es la última: como antes de 026, la parte ha llegado entera.
        // En la última, solo cuenta el 200 (Drive crea el archivo al tener todos los bytes).
        if (res && (res.ok || res.status === 308)) next = res.ok ? size : (nextByte(res) ?? (sent + len < size ? sent + len : null))
        else if (res && !(res.status >= 500 || res.status === 429)) throw new RemoteError(res.status === 403 ? 'lleno' : 'otro', `Google Drive no ha podido completar el envío (${res.status})`)
        // Lo guardado llega hasta el final de esta parte: la siguiente.
        if (next !== null && next >= sent + len) break
        if (++tries > 3) throw new RemoteError('red', 'Sin conexión con Google Drive')
        if (next === null) {
          await pause(1000 * 2 ** (tries - 1))
          next = await uploadedSoFar(session, size).catch((e: unknown) => {
            if (e instanceof RemoteError && e.code === 'red') return null
            throw e
          })
          if (next === null) continue
          if (next >= sent + len) break
        }
        // Drive tiene menos de lo enviado: lo que falta, otra vez. Si dice que tiene menos que antes de esta parte,
        // la subida ya no cuadra y se empieza de cero en la vuelta siguiente.
        if (next < sent) throw new RemoteError('otro', 'Google Drive ha perdido parte de la subida')
        from = next - sent
      }
      sent += len
      len = 0
    }
    await produce(async (bytes) => {
      let off = 0
      while (off < bytes.length) {
        if (len === buf.length) await flush()
        const n = Math.min(buf.length - len, bytes.length - off)
        buf.set(bytes.subarray(off, off + n), len)
        len += n
        off += n
      }
    })
    if (sent + len !== size) throw new RemoteError('otro', 'El tamaño de la subida no cuadra')
    await flush()
    buf = new Uint8Array(0)
  }

  return {
    label,
    async list(dir) {
      return listQuery(`'${q(await folder(dir))}' in parents and mimeType != '${FOLDER}' and trashed = false`)
    },
    async listSince(dir, since) {
      // Por la fecha de creación del servidor, como `peek` (027): con `drive.file` basta y no hace falta seguir el
      // registro de cambios de Drive (`changes.list`), que trae también lo movido y lo quitado.
      return listQuery(`'${q(await folder(dir))}' in parents and mimeType != '${FOLDER}' and trashed = false and createdTime >= '${q(since)}'`)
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
      if (existing) return upload(parent, name, bytes, existing)
      // Crear: si la respuesta se pierde, Drive puede haberlo creado igual. Antes de reintentar se mira si ya está
      // (con el mismo tamaño): así no quedan dos archivos con el mismo nombre (026).
      for (let attempt = 0; ; attempt++) {
        try {
          return await upload(parent, name, bytes, undefined, true)
        } catch (e) {
          if (!(e instanceof RemoteError && e.code === 'red') || attempt >= 2) throw e
          await pause(1000 * (attempt + 1))
          // Mismo nombre y tamaño; en `cambios`, además el mismo contenido (otra pestaña del mismo móvil puede
          // haber subido su número con otra cosa dentro). En `archivos` el nombre ya es el id del archivo.
          const there = await this.find(dir, name)
          if (there && there.size === bytes.length && (dir !== 'cambios' || sameBytes(await this.get(dir, there), bytes))) return
        }
      }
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
      const session = await openSession(`${UPLOAD}/files`, 'POST', { name, parents: [parent], mimeType: BIN }, size)
      await sendResumable(session, size, produce)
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
