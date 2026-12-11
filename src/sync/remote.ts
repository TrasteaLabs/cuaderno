/**
 * La carpeta de la familia en la nube (D39), vista como tres carpetas planas de archivos con nombre
 * único. Todo lo que entra ya va cifrado: aquí solo se mueven bytes.
 *
 *   Cuaderno/            cuaderno.json (sal y comprobación de la frase de paso)
 *   Cuaderno/cambios/    <móvil>-<n.º>.cdc: paquetes de cambios de cada móvil, solo se añaden
 *   Cuaderno/archivos/   <id>.<ext> (original) y <id>.thumb (miniatura) de cada archivo
 */
export type RemoteDir = 'raiz' | 'cambios' | 'archivos'

export interface RemoteFile {
  /** Identificador en la nube (en Drive no es el nombre). */
  id: string
  name: string
  size: number
}

export interface Remote {
  /** Nombre para mostrar: la cuenta o la carpeta. */
  readonly label: string
  list(dir: RemoteDir): Promise<RemoteFile[]>
  /** Un archivo por su nombre (sin listar la carpeta entera). */
  find(dir: RemoteDir, name: string): Promise<RemoteFile | null>
  get(dir: RemoteDir, file: RemoteFile): Promise<Uint8Array>
  /**
   * Crea el archivo. En la raíz, si ya hay uno con ese nombre, lo sustituye; en `cambios` y `archivos` cada nombre
   * se escribe una vez, y un reintento tras un corte no lo crea dos veces (026).
   */
  put(dir: RemoteDir, name: string, bytes: Uint8Array): Promise<void>
  /** A la papelera de la nube (Drive la vacía sola a los 30 días). */
  remove(dir: RemoteDir, file: RemoteFile): Promise<void>
  /**
   * Lo nuevo en `cambios` y `archivos` desde `cursor`, con una sola petición (D41). Con `cursor` null
   * solo da el punto de partida. Sirve para saber, con la app abierta, si el otro móvil ha subido algo.
   */
  peek(cursor: string | null): Promise<{ cursor: string; names: string[] }>
  /** Un trozo de un archivo (D42): para bajar un vídeo grande sin tenerlo entero en memoria. */
  getRange(dir: RemoteDir, file: RemoteFile, offset: number, length: number): Promise<Uint8Array>
  /**
   * Sube un archivo de `size` bytes que `produce` va entregando por trozos (D42). Una parte que se corta se
   * reanuda donde llegó (026); si aun así falla, no queda nada a medias en la carpeta y se vuelve a subir entero
   * la próxima vez.
   */
  putStream(dir: RemoteDir, name: string, size: number, produce: (send: (bytes: Uint8Array) => Promise<void>) => Promise<void>): Promise<void>
  /**
   * Si la carpeta del cuaderno sigue ahí, sin crearla (020): un móvil que ya sincronizaba no debe empezar
   * una carpeta nueva y a medias porque la de siempre se borró o porque ha entrado con otra cuenta.
   */
  rootState(): Promise<RootState>
}

/** `putStream` para nubes sin subida por partes: junta los trozos y sube de una vez. */
async function putCollected(remote: Pick<Remote, 'put'>, dir: RemoteDir, name: string, size: number, produce: (send: (bytes: Uint8Array) => Promise<void>) => Promise<void>) {
  const out = new Uint8Array(size)
  let off = 0
  await produce(async (b) => {
    out.set(b, off)
    off += b.length
  })
  if (off !== size) throw new RemoteError('otro', 'El tamaño no cuadra')
  await remote.put(dir, name, out)
}

/** `peek` para nubes sin fechas fiables: compara la lista de nombres con la anterior. */
async function peekByListing(remote: Pick<Remote, 'list'>, cursor: string | null): Promise<{ cursor: string; names: string[] }> {
  const now = [...(await remote.list('cambios')), ...(await remote.list('archivos'))].map((f) => f.name).sort()
  const before = new Set(cursor ? (JSON.parse(cursor) as string[]) : now)
  return { cursor: JSON.stringify(now), names: now.filter((n) => !before.has(n)) }
}

/**
 * - `auth`: Google pide volver a conectar (permiso retirado desde la cuenta, meses sin usar, cancelado).
 * - `caducado`: el permiso corto de la web ha caducado y no se ha podido renovar sin preguntar.
 * - `carpeta`: en este Drive no está la carpeta del cuaderno (otra cuenta, o la han borrado).
 * - `papelera`: la carpeta del cuaderno está en la papelera de Drive.
 * - `sin-configurar`: esta versión no tiene configurado Google Drive.
 * - `red`: sin conexión o la nube no responde. `lleno`: Drive está lleno.
 */
export type RemoteErrorCode = 'auth' | 'caducado' | 'carpeta' | 'papelera' | 'sin-configurar' | 'red' | 'lleno' | 'otro'

/**
 * Dónde está la carpeta del cuaderno en la nube, sin crearla. `nueva`: está, pero no es la que se usaba en esta
 * sesión (el otro móvil la ha creado de nuevo): se olvida lo guardado de la anterior.
 */
export type RootState = 'ok' | 'nueva' | 'papelera' | 'falta'

export class RemoteError extends Error {
  readonly code: RemoteErrorCode
  constructor(code: RemoteError['code'], message: string) {
    super(message)
    this.code = code
    this.name = 'RemoteError'
  }
}

/** Nube en memoria, para los tests. `root` fuerza dónde está la carpeta (la de siempre en la papelera…). */
export function memoryRemote(): Remote & { dirs: Map<RemoteDir, Map<string, Uint8Array>>; calls: string[]; root?: RootState } {
  const dirs = new Map<RemoteDir, Map<string, Uint8Array>>([
    ['raiz', new Map()],
    ['cambios', new Map()],
    ['archivos', new Map()],
  ])
  const calls: string[] = []
  return {
    label: 'memoria',
    dirs,
    calls,
    async list(dir) {
      calls.push(`list ${dir}`)
      return [...dirs.get(dir)!.entries()].map(([name, b]) => ({ id: `${dir}/${name}`, name, size: b.length }))
    },
    async find(dir, name) {
      calls.push(`find ${dir}/${name}`)
      const b = dirs.get(dir)!.get(name)
      return b ? { id: `${dir}/${name}`, name, size: b.length } : null
    },
    async get(dir, file) {
      calls.push(`get ${dir}/${file.name}`)
      const b = dirs.get(dir)!.get(file.name)
      if (!b) throw new RemoteError('otro', 'No existe')
      return b
    },
    async put(dir, name, bytes) {
      calls.push(`put ${dir}/${name}`)
      dirs.get(dir)!.set(name, bytes.slice())
    },
    async remove(dir, file) {
      calls.push(`remove ${dir}/${file.name}`)
      dirs.get(dir)!.delete(file.name)
    },
    async peek(cursor) {
      return peekByListing(this, cursor)
    },
    async getRange(dir, file, offset, length) {
      calls.push(`range ${dir}/${file.name} ${offset}`)
      const b = dirs.get(dir)!.get(file.name)
      if (!b) throw new RemoteError('otro', 'No existe')
      return b.slice(offset, offset + length)
    },
    async putStream(dir, name, size, produce) {
      calls.push(`stream ${dir}/${name}`)
      await putCollected(this, dir, name, size, produce)
    },
    async rootState() {
      calls.push('root')
      return this.root ?? (dirs.get('raiz')!.size ? 'ok' : 'falta')
    },
  }
}

/**
 * Nube de desarrollo: una carpeta del ordenador servida por `npm run dev` (vite.config.ts). Sirve para
 * probar la sincronización entre el navegador y el emulador sin una cuenta de Google. Con `token` (la web),
 * pide el permiso del Google falso, que caduca y se puede retirar; y la nube falsa simula los fallos de
 * Drive (`/__fakegoogle/config`), con las mismas respuestas que Drive.
 */
export function devRemote(base = '/__fakedrive', token?: (force?: boolean) => Promise<string>): Remote {
  async function call(path: string, init: RequestInit = {}, renewed = false): Promise<Response> {
    let res: Response
    const auth: Record<string, string> = token ? { Authorization: `Bearer ${await token(renewed)}` } : {}
    try {
      res = await fetch(`${base}/${path}`, { ...init, headers: { ...(init.headers as Record<string, string>), ...auth } })
    } catch {
      throw new RemoteError('red', 'Sin conexión con la nube de desarrollo')
    }
    if (res.ok) return res
    if (res.status === 401 && token && !renewed) return call(path, init, true)
    if (res.status === 401) throw new RemoteError('auth', 'Google pide volver a conectar la cuenta')
    if (res.status === 403 && /storageQuotaExceeded/.test(await res.clone().text().catch(() => ''))) throw new RemoteError('lleno', 'Google Drive está lleno')
    if (res.status === 503) throw new RemoteError('red', 'Sin conexión con la nube de desarrollo')
    throw new RemoteError('otro', `Nube de desarrollo: ${res.status}`)
  }
  return {
    label: 'Drive de desarrollo',
    async list(dir) {
      return (await (await call(`${dir}/`)).json()) as RemoteFile[]
    },
    async find(dir, name) {
      return (await this.list(dir)).find((f) => f.name === name) ?? null
    },
    async get(dir, file) {
      return new Uint8Array(await (await call(`${dir}/${encodeURIComponent(file.name)}`)).arrayBuffer())
    },
    async put(dir, name, bytes) {
      await call(`${dir}/${encodeURIComponent(name)}`, { method: 'PUT', body: bytes as BodyInit })
    },
    async remove(dir, file) {
      await call(`${dir}/${encodeURIComponent(file.name)}`, { method: 'DELETE' })
    },
    async peek(cursor) {
      return peekByListing(this, cursor)
    },
    async getRange(dir, file, offset, length) {
      return (await this.get(dir, file)).slice(offset, offset + length)
    },
    async putStream(dir, name, size, produce) {
      await putCollected(this, dir, name, size, produce)
    },
    async rootState() {
      return ((await (await call('__raiz')).json()) as { state: RootState }).state
    },
  }
}
