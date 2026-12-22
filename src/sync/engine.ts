import { fileRefsIn } from '../domain/fileRefs'
import type { Entry, FileMeta } from '../domain/types'
import { decryptBytes, decryptStream, deriveKey, encryptBytes, BackupError, CHUNK, DEFAULT_ITERATIONS, EncryptedWriter, HEADER_LEN, newHeader, TAG, type ByteSource } from '../store/backup/crypto'
import { ENTRY_MANIFEST, readPack, writePackEnd, writePackEntry, writePackStart } from '../store/backup/pack'
import { base64ToBytes, bytesToBase64, mediaPath, settleDeletedFiles, thumbPath, type FileStore } from '../store/files'
import { mergeInto } from '../store/merge'
import { SCHEMA_VERSION } from '../store/migrate'
import type { Store } from '../store/records'
import { RemoteError, type Remote, type RemoteFile } from './remote'

/**
 * Sincronización por una carpeta compartida en la nube (D39). Es la misma fusión que las copias: por
 * registro gana la marca HLC mayor, así que da igual el orden en que lleguen los cambios o si llegan
 * repetidos.
 *
 * - Cada móvil sube solo sus cambios, en paquetes cifrados numerados (`<móvil>-<n.º>.cdc`) que nunca
 *   se reescriben. Cada 100, una foto del cuaderno entero; con dos fotos, lo que está dentro de las dos va a la
 *   papelera de Drive (D113), así la carpeta no crece sin fin y un móvil atrasado arranca de la foto.
 * - Cada vuelta pide solo lo nuevo (por fecha de creación, con un margen) y repasa solo los archivos que pueden haber
 *   cambiado; las listas enteras, una vez al día y tras un fallo (027).
 * - Cada archivo (foto, vídeo, PDF) sube una vez, cifrado, con su miniatura aparte.
 * - El móvil que guarda la copia completa (Android) baja también los originales; el iPhone baja solo
 *   las miniaturas, y cada original cuando se abre (`fetchRemoteFile`).
 */

export const META_SYNC_PUSHED = 'sync_pushed_hlc'
export const META_SYNC_SEQ = 'sync_seq'
export const META_SYNC_APPLIED = 'sync_applied'
/** Hasta dónde ha subido Android con la app cerrada (D67). */
const META_SYNC_PUSHED_BG = 'sync_pushed_bg_hlc'
const META_SYNC_SEQ_BG = 'sync_seq_bg'
/**
 * Hasta qué paquete de cada móvil ha bajado Android con la app cerrada (D110). Es aparte del de la app
 * (`sync_applied`), que no se toca: la app vuelve a bajar esos paquetes y hace lo que aquí no se hace
 * (quitar los bytes de lo borrado en el otro móvil, traer las fotos).
 */
export const META_SYNC_APPLIED_BG = 'sync_applied_bg'
/**
 * Qué carpeta es la de este móvil (su `createdAt` y `createdBy`, 020). Si cambia (el otro móvil la ha creado de
 * nuevo), este vuelve a subir todo lo suyo: en la carpeta nueva solo está lo que tenía el otro.
 */
export const META_SYNC_FOLDER = 'sync_folder'

/**
 * Lo que sube Android con la app cerrada (D67) va en una serie de paquetes aparte, `<móvil>w-<n.º>`:
 * así su numeración nunca choca con la de la app, que puede estar sincronizando a la vez. Los
 * identificadores de los móviles tienen 8 caracteres, así que no se confunde con otro móvil.
 */
export const backgroundDevice = (device: string) => `${device}w`

/**
 * Por dónde va este móvil en la carpeta (027): hasta qué fecha de creación ha visto `cambios` y `archivos`, cuándo
 * pidió las listas enteras por última vez y hasta qué marca ha repasado sus archivos. Sin él, la vuelta siguiente
 * lo pide todo.
 */
export const META_SYNC_CURSOR = 'sync_cursor'
/** Las fotos del cuaderno que hay en la carpeta, con lo que incluye cada una cuando se sabe (027). */
export const META_SYNC_SNAPSHOTS = 'sync_snapshots'
/** La foto que acaba de escribir este móvil y que le toca usar para ordenar la carpeta (D113). */
export const META_SYNC_COMPACT = 'sync_compact'

/** Por encima de este tamaño, los archivos se suben y se bajan por trozos (D42). */
const STREAM_MIN = 8 * 1024 * 1024
/** Cada cuántos paquetes nuevos se escribe una foto del cuaderno entero (D42). */
const SNAPSHOT_EVERY = 100
/** Cuántos paquetes se bajan a la vez al ponerse al día (D65). */
const FETCH_CONCURRENCY = 6
/** Cada cuánto, como mínimo, se piden las listas enteras de la carpeta: la red de seguridad del cursor (027). */
const FULL_EVERY_MS = 24 * 60 * 60_000
/** Solape del cursor: Drive tarda a veces unos segundos en enseñar lo recién creado (027). */
const OVERLAP_MS = 10 * 60_000
/** Un hueco en los paquetes de un móvil que no explica ninguna foto se espera este rato antes de saltarlo (027). */
const HOLE_WAIT_MS = 10 * 60_000
/** Cuántos archivos de `cambios` van como mucho a la papelera en una vuelta (D113). */
const COMPACT_LIMIT = 30
/**
 * Desde que la carpeta dice `format: 2` hasta que se manda nada a la papelera (D113): una app antigua que ya tenía
 * leída la ficha de la carpeta solo se entera al volver a abrirse.
 */
const COMPACT_GRACE_MS = 7 * 24 * 60 * 60_000
/** El formato de la carpeta que entiende esta versión: 2 = se compacta (D113). */
const FOLDER_FORMAT = 2

const FOLDER_FILE = 'cuaderno.json'
const CHECK_TEXT = 'cuaderno-de-la-familia'
const PACKAGE = /^([a-z0-9]{1,16})-(\d{8})\.cdc$/
/** Foto del cuaderno: `snap-<móvil>-<total>.cdc`, con `total` = suma de los paquetes que incluye. */
const SNAPSHOT = /^snap-([a-z0-9]{1,16})-(\d{8})\.cdc$/

export interface FolderInfo {
  /**
   * 1: los paquetes se quedan para siempre (D42). 2: la carpeta se compacta y puede faltar lo que está dentro de una
   * foto (D113); las versiones que solo saben del 1 paran y piden actualizar.
   */
  format: 1 | 2
  /** Sal común de la carpeta (base64): la clave se deriva una vez para todos sus archivos. */
  salt: string
  iterations: number
  /** Un texto conocido cifrado con la frase: dice si la de este móvil es la misma. */
  check: string
  createdAt: string
  createdBy: string
  /** Con `format: 2`: desde cuándo se puede mandar algo a la papelera (D113). */
  compactAfter?: string
}

interface PackageManifest {
  format: 1
  /** `foto`: el cuaderno entero hasta `vector` (D42). */
  kind: 'cambios' | 'foto'
  /** Solo en las fotos: hasta qué paquete de cada móvil incluye. */
  vector?: Record<string, number>
  app: string
  schema: number
  device: string
  /** Quién usa el móvil que lo subió («Papá», «Mamá»…), para decir de quién es lo último (D65). */
  author?: string
  seq: number
  createdAt: string
  records: Entry[]
  files: FileMeta[]
}

export class SyncError extends Error {
  readonly code: 'clave' | 'version'
  constructor(code: SyncError['code'], message: string) {
    super(message)
    this.code = code
    this.name = 'SyncError'
  }
}

export interface SyncProgress {
  label: string
  done: number
  total: number
}

export interface SyncOptions {
  store: Store
  files: FileStore
  remote: Remote
  passphrase: string
  /**
   * Qué originales se guardan en este móvil. Android guarda los recientes (o todos) y el iPhone ninguno:
   * lo demás se trae de la carpeta al abrirlo. Con `freeSpace`, los que no se guardan y ya están en la
   * carpeta se borran de aquí (D40).
   */
  keepOriginal: boolean | ((f: FileMeta) => boolean)
  /** Borrar de este móvil los originales que no se guardan y ya están, completos, en la carpeta. */
  freeSpace?: boolean
  app?: string
  /** Quién usa este móvil: viaja en sus paquetes (D65). */
  author?: string
  /** La ficha de la carpeta de una vuelta anterior: ahorra dos peticiones en cada vuelta (D65). */
  folder?: FolderInfo
  /** Solo en los tests, para no esperar a PBKDF2. */
  iterations?: number
  /** Solo en los tests: tamaño desde el que se sube y baja por trozos, y cada cuántos paquetes hay foto. */
  streamMin?: number
  snapshotEvery?: number
  concurrency?: number
  onProgress?: (p: SyncProgress) => void
}

export interface SyncResult {
  /** Registros nuevos o más recientes que han llegado del otro móvil. */
  received: number
  /** Registros subidos. */
  sent: number
  uploaded: number
  downloaded: number
  /** Archivos que aún faltan por subir o bajar (se reintentan la próxima vez). */
  pending: number
  /** Bytes liberados en este móvil (originales que quedan solo en la carpeta). */
  freed: number
  /** Nombres que ha creado este móvil en la carpeta (para no confundirlos con lo del otro, D41). */
  created: string[]
  /** Lo último que ha llegado de cada uno de los otros móviles en esta vuelta: cuándo lo subió y quién. */
  peers: Record<string, PeerInfo>
  /** La ficha de la carpeta, para la vuelta siguiente. */
  folder: FolderInfo
}

export interface PeerInfo {
  at: string
  author?: string
}

export const packageName = (device: string, seq: number) => `${device}-${String(seq).padStart(8, '0')}.cdc`
const snapshotName = (device: string, total: number) => `snap-${device}-${String(total).padStart(8, '0')}.cdc`
export const remoteMediaName = (f: Pick<FileMeta, 'id' | 'ext'>) => `${f.id}.${f.ext}`
export const remoteThumbName = (id: string) => `${id}.thumb`

/** Lee (o crea, si la carpeta está vacía) la ficha de la carpeta y comprueba la frase de paso. */
async function openFolder(remote: Remote, passphrase: string, device: string, iterations = DEFAULT_ITERATIONS, create = true): Promise<FolderInfo> {
  const root = await remote.list('raiz')
  const file = root.find((f) => f.name === FOLDER_FILE)
  if (!file && !create) throw new RemoteError('otro', 'No está la carpeta del cuaderno en Drive')
  if (file) {
    const info = JSON.parse(new TextDecoder().decode(await remote.get('raiz', file))) as FolderInfo
    if (info.format > FOLDER_FORMAT) throw new SyncError('version', 'La carpeta de Drive es de una versión más nueva de la app: actualizad Cuaderno en este móvil')
    try {
      const plain = await decryptBytes(base64ToBytes(info.check), passphrase)
      if (new TextDecoder().decode(plain) !== CHECK_TEXT) throw new Error()
    } catch (e) {
      if (e instanceof BackupError && e.code === 'version') throw new SyncError('version', e.message)
      throw new SyncError('clave', 'La frase de paso de este móvil no es la de la carpeta de Drive')
    }
    return info
  }
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const check = await encryptBytes(new TextEncoder().encode(CHECK_TEXT), passphrase, salt, iterations)
  const info: FolderInfo = { format: 1, salt: bytesToBase64(salt), iterations, check: bytesToBase64(check), createdAt: new Date().toISOString(), createdBy: device }
  await remote.put('raiz', FOLDER_FILE, new TextEncoder().encode(JSON.stringify(info, null, 2)))
  return info
}

async function readApplied(store: Store, key = META_SYNC_APPLIED): Promise<Record<string, number>> {
  try {
    return JSON.parse((await store.getMeta(key)) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

async function encodePackage(m: PackageManifest): Promise<Uint8Array> {
  const parts: Uint8Array[] = []
  const out = { write: async (b: Uint8Array) => void parts.push(b) }
  await writePackStart(out)
  await writePackEntry(out, ENTRY_MANIFEST, 'manifest.json', new TextEncoder().encode(JSON.stringify(m)))
  await writePackEnd(out)
  const size = parts.reduce((a, p) => a + p.length, 0)
  const bytes = new Uint8Array(size)
  let off = 0
  for (const p of parts) {
    bytes.set(p, off)
    off += p.length
  }
  return bytes
}

async function decodePackage(plain: Uint8Array): Promise<PackageManifest> {
  for await (const entry of readPack((async function* () {
    yield plain
  })())) {
    if (entry.type === ENTRY_MANIFEST) return JSON.parse(new TextDecoder().decode(entry.bytes)) as PackageManifest
  }
  throw new Error('Paquete sin datos')
}

/** Por dónde va este móvil en la carpeta (027). */
interface Cursor {
  /** La carpeta a la que se refiere (`folderId`): si cambia, se empieza de nuevo. */
  folder: string
  /** Cuándo se pidieron las listas enteras por última vez ('' = toca ya). */
  full: string
  /** La fecha de creación más reciente vista en `cambios` y en `archivos`. */
  cambios: string
  archivos: string
  /** Hasta qué marca se han repasado los archivos de este móvil ('' = toca repasarlos todos). */
  files: string
}

type SnapshotInfo = { file: RemoteFile; vector?: Record<string, number> }

async function readJson<T>(store: Store, key: string): Promise<T | null> {
  try {
    return JSON.parse((await store.getMeta(key)) ?? 'null') as T | null
  } catch {
    return null
  }
}

const latest = (a: string, files: RemoteFile[]) => files.reduce((t, f) => (f.createdTime && f.createdTime > t ? f.createdTime : t), a)
const minus = (iso: string, ms: number) => new Date(Date.parse(iso) - ms).toISOString()
const snapshotTotal = (name: string) => Number(SNAPSHOT.exec(name)?.[2] ?? 0)
const byTotal = (a: string, b: string) => snapshotTotal(b) - snapshotTotal(a) || (a < b ? 1 : -1)
const sum = (v: Record<string, number>) => Object.values(v).reduce((a, b) => a + b, 0)

/** Una vuelta completa: bajar lo del otro móvil, subir lo de este y ponerse al día con los archivos. */
export async function syncOnce(o: SyncOptions): Promise<SyncResult> {
  try {
    return await round(o)
  } catch (e) {
    // Tras un fallo, la vuelta siguiente pide las listas enteras (027): nada se queda sin ver por el atajo.
    await o.store.setMeta(META_SYNC_CURSOR, null).catch(() => undefined)
    throw e
  }
}

/**
 * La vuelta siguiente pide las listas enteras y repasa todos los archivos: lo que hay que subir o bajar ha cambiado sin
 * que lo diga ninguna marca nueva (027). Con `resend`, además vuelve a subir todo lo de este móvil. El valor es
 * distinto cada vez: una vuelta en marcha ve que ya no es el suyo y no guarda encima hasta dónde ha llegado.
 */
export async function restartCursor(store: Store, resend = false): Promise<void> {
  await store.setMeta(META_SYNC_CURSOR, JSON.stringify({ restart: crypto.randomUUID() }))
  if (resend) await store.setMeta(META_SYNC_PUSHED, null)
}

async function round(o: SyncOptions): Promise<SyncResult> {
  const { store, files, remote, passphrase } = o
  const keep = typeof o.keepOriginal === 'function' ? o.keepOriginal : () => o.keepOriginal as boolean
  let info = o.folder ?? (await openFolder(remote, passphrase, store.device, o.iterations))
  const result: SyncResult = { received: 0, sent: 0, uploaded: 0, downloaded: 0, pending: 0, freed: 0, created: [], peers: {}, folder: info }
  const salt = base64ToBytes(info.salt)
  const iterations = info.iterations
  const own = store.device
  const ownBg = backgroundDevice(own)
  const now = Date.now()

  // Solo lo nuevo (027): desde la fecha de creación de lo último visto, con un margen. Las listas enteras, la primera
  // vez, en otra carpeta, tras un fallo y una vez al día.
  const started = await store.getMeta(META_SYNC_CURSOR)
  // Hasta dónde se ha llegado, salvo que entretanto se haya pedido empezar de nuevo (`restartCursor`).
  const advance = (key: string, value: string) =>
    store.db.run('INSERT OR REPLACE INTO meta (key, value) SELECT ?, ? WHERE (SELECT value FROM meta WHERE key = ?) IS ?', [key, value, META_SYNC_CURSOR, started])
  const saved = await readJson<Cursor>(store, META_SYNC_CURSOR)
  const cursor: Cursor | null = saved && saved.folder === folderId(info) ? saved : null
  const full = !cursor || !cursor.full || !(now - Date.parse(cursor.full) < FULL_EVERY_MS)
  // El repaso entero de los archivos va siempre con la lista entera de `archivos` (también tras una vuelta con pendientes).
  let fullFiles = full || !cursor.files
  const listDir = (dir: 'cambios' | 'archivos', since: string | undefined, whole = full) => (whole || !since ? remote.list(dir) : remote.listSince(dir, minus(since, OVERLAP_MS)))

  // 1. Bajar los paquetes nuevos de los demás móviles.
  o.onProgress?.({ label: 'Buscando cambios…', done: 0, total: 0 })
  // La lista de archivos se pide ya, a la vez que los paquetes: hace falta en el paso 2.
  let archivos = listDir('archivos', cursor?.archivos, fullFiles)
  archivos.catch(() => undefined)
  const listing = await listDir('cambios', cursor?.cambios)
  // Otra carpeta (la primera vez, o creada de nuevo, D41): lo bajado y la numeración de la anterior no valen aquí. Cada
  // móvil empieza su numeración donde la dejó en esta carpeta, así que nadie ve un hueco al principio (D113).
  const knownFolder = await store.getMeta(META_SYNC_FOLDER)
  const newFolder = knownFolder !== folderId(info)
  const firstTime = newFolder || (await store.getMeta(META_SYNC_APPLIED)) === null
  const applied = newFolder ? {} : await readApplied(store)
  const pulled = new Map<string, string>()
  let ownSeq = newFolder ? 0 : Number((await store.getMeta(META_SYNC_SEQ)) ?? 0)
  let ownBgSeq = 0
  // Las fotos del cuaderno: las que había y las nuevas; con la lista entera, solo las que siguen ahí.
  const known = (await readJson<Record<string, SnapshotInfo>>(store, META_SYNC_SNAPSHOTS)) ?? {}
  const snaps: Record<string, SnapshotInfo> = full ? {} : { ...known }
  const seenNames = new Set<string>()
  for (const file of listing) {
    if (seenNames.has(file.name)) continue
    seenNames.add(file.name)
    if (SNAPSHOT.test(file.name)) {
      snaps[file.name] = { file, ...(known[file.name]?.vector ? { vector: known[file.name].vector } : {}) }
      continue
    }
    const m = PACKAGE.exec(file.name)
    if (m && m[1] === own) ownSeq = Math.max(ownSeq, Number(m[2]))
    if (m && m[1] === ownBg) ownBgSeq = Math.max(ownBgSeq, Number(m[2]))
  }
  const snapNames = () => Object.keys(snaps).sort(byTotal)

  // Las fotos que hacen falta (D42, D113): se bajan una vez y se recuerda lo que incluye cada una.
  const batch: PackageManifest[] = []
  const loaded = new Map<string, PackageManifest>()
  const fetchSnapshot = async (name: string) => {
    let manifest = loaded.get(name)
    if (!manifest) {
      manifest = await decodePackage(await decryptBytes(await remote.get('cambios', snaps[name].file), passphrase))
      if (manifest.schema > SCHEMA_VERSION) throw new SyncError('version', 'El otro móvil tiene una versión más nueva de la app: actualizad Cuaderno en este móvil')
      loaded.set(name, manifest)
      snaps[name].vector = manifest.vector ?? {}
    }
    return manifest
  }
  const applySnapshot = async (name: string) => {
    const manifest = await fetchSnapshot(name)
    if (batch.includes(manifest)) return
    batch.push(manifest)
    for (const [device, seq] of Object.entries(manifest.vector ?? {})) if (device !== own && device !== ownBg) applied[device] = Math.max(applied[device] ?? 0, seq)
  }

  // Un móvil que se conecta por primera vez empieza por la foto más completa del cuaderno (D42) y solo baja los
  // paquetes posteriores.
  const best = snapNames().find((n) => SNAPSHOT.exec(n)![1] !== own)
  if (firstTime && best) {
    o.onProgress?.({ label: 'Trayendo el cuaderno…', done: 0, total: 0 })
    await applySnapshot(best)
  }
  // En una carpeta que se compacta, con la lista entera, se mira qué incluyen las dos fotos más completas (las que se
  // conservan, D113): todo lo que ha ido a la papelera está dentro de las dos. Así se sabe también de un móvil cuyos
  // paquetes se compactaron sin que este llegara a verlos.
  if (full) for (const n of snapNames().slice(0, 2)) if (!snaps[n].vector) await fetchSnapshot(n)
  const claimed = () => {
    const out: Record<string, number> = {}
    for (const s of Object.values(snaps)) for (const [d, seq] of Object.entries(s.vector ?? {})) out[d] = Math.max(out[d] ?? 0, seq)
    return out
  }

  // Un hueco en los paquetes de un móvil (D113): si una foto lo incluye, se carga (fusionar es idempotente) y se sigue
  // desde lo que incluye. Si no, uno reciente de un móvil que ya se seguía se espera (la nube puede tardar en enseñar
  // lo recién creado); los demás se saltan, como antes: al empezar una carpeta de nuevo, cada móvil sigue con su
  // numeración y su primer paquete allí no es el 1.
  let waitFull = false
  for (let guard = 0; guard < 50; guard++) {
    const { gaps } = planPackages(listing, own, applied, claimed())
    if (!gaps.length) break
    let progressed = false
    for (const n of snapNames()) {
      if (batch.includes(loaded.get(n)!)) continue
      if (!snaps[n].vector) await fetchSnapshot(n)
      if (gaps.some((g) => (snaps[n].vector![g.device] ?? 0) >= g.next)) {
        o.onProgress?.({ label: 'Trayendo el cuaderno…', done: 0, total: 0 })
        await applySnapshot(n)
        progressed = true
        break
      }
    }
    if (progressed) continue
    for (const g of gaps) {
      if (!g.after) continue
      const at = g.after.file.createdTime
      if (!at || now - Date.parse(at) >= HOLE_WAIT_MS) {
        console.warn(`Faltan paquetes de ${g.device} (${g.next}–${g.after.seq - 1}) y ninguna foto los incluye: se saltan`)
        applied[g.device] = g.after.seq - 1
        progressed = true
      } else waitFull = true
    }
    if (!progressed) break
  }

  // Todos los paquetes pendientes a la vez (D65): se bajan en paralelo y se aplican juntos, en una sola
  // fusión, así lo del otro móvil aparece de golpe y no cambio a cambio.
  // Lo que subió este mismo móvil con la app cerrada (D67) ya está aquí: no se vuelve a bajar.
  const { incoming } = planPackages(listing, own, applied)
  // Tras cargar una foto, las copias con el mismo nombre (026) que incluye van igual: la foto solo tiene una de ellas.
  const loadedSnapshot = batch.some((m) => m.kind === 'foto')
  if (loadedSnapshot) {
    const count = new Map<string, number>()
    for (const f of listing) count.set(f.name, (count.get(f.name) ?? 0) + 1)
    for (const file of listing) {
      const m = PACKAGE.exec(file.name)
      if (m && (count.get(file.name) ?? 0) > 1 && m[1] !== own && m[1] !== ownBg && Number(m[2]) <= (applied[m[1]] ?? 0) && !incoming.some((x) => x.file === file)) incoming.push({ file, device: m[1], seq: Number(m[2]) })
    }
  }
  let n = 0
  const label = incoming.length === 1 ? 'Trayendo 1 cambio del otro móvil…' : `Trayendo ${incoming.length} cambios del otro móvil…`
  if (incoming.length) o.onProgress?.({ label, done: 0, total: incoming.length })
  const { manifests, done, failure } = await fetchPackages(remote, passphrase, incoming, o.concurrency ?? FETCH_CONCURRENCY, () =>
    o.onProgress?.({ label, done: ++n, total: incoming.length }),
  )
  batch.push(...manifests)

  let merged: FileMeta[] = []
  if (batch.length) {
    const { received, metas } = await mergeBatch(store, batch, pulled)
    merged = metas
    result.received += received
    // Lo quitado en el otro móvil se borra también aquí (D36), si tras fusionar nadie lo usa. Se miran también los archivos
    // de los registros que llegan: pueden usar uno que se quitó en este.
    const ids = new Set(metas.filter((f) => f.deletedAt).map((f) => f.id))
    for (const m of batch) for (const r of m.records) if (!r.deletedAt) uuidsIn(r.data, ids)
    const touched: FileMeta[] = []
    for (let i = 0; i < ids.size; i += 500) touched.push(...(await store.getFiles([...ids].slice(i, i + 500))))
    const inFolder = async (f: FileMeta) => !!(await remote.find('archivos', remoteMediaName(f)))
    await settleDeletedFiles(store, files, touched.filter((f) => f.deletedAt), inFolder)
    // Quién y cuándo subió lo último de cada móvil: así se sabe hasta dónde está al día este (D65).
    for (const m of batch) {
      if (m.kind !== 'cambios' || m.device === own) continue
      const prev = result.peers[m.device]
      if (!prev || prev.at < m.createdAt) result.peers[m.device] = { at: m.createdAt, ...(m.author ? { author: m.author } : {}) }
    }
  }
  for (const pkg of done) applied[pkg.device] = Math.max(applied[pkg.device] ?? 0, pkg.seq)
  // Queda guardado siempre: la próxima vez ya no es la primera.
  await store.setMeta(META_SYNC_APPLIED, JSON.stringify(applied))
  await store.setMeta(META_SYNC_SNAPSHOTS, JSON.stringify(snaps))
  if (failure) throw failure

  // 2. Archivos: qué falta subir, bajar o retirar (027). Van en dos tandas (D112): las miniaturas antes que los
  // cambios, y los originales después. Así lo apuntado nunca espera a un vídeo, y el otro móvil recibe cada
  // recuerdo ya con su miniatura; el original llega detrás.
  // Con una foto cargada llegan las fichas de todo el cuaderno: se repasan contra la lista entera, no una a una.
  if (loadedSnapshot && !fullFiles) {
    fullFiles = true
    archivos = remote.list('archivos')
  }
  const remoteList = await archivos
  const filesMark = await store.maxHlc()
  const { thumbs, originals, all, remoteFiles } = await fileJobs({ store, files, remote, keep, full: fullFiles, remoteList, since: cursor?.files ?? '', merged })
  const total = thumbs.length + originals.length
  let step = 0
  const runJob = async (job: FileJob) => {
    o.onProgress?.({ label: job.kind === 'up' ? 'Subiendo fotos y documentos…' : job.kind === 'down' ? 'Trayendo fotos y documentos…' : 'Ordenando la carpeta…', done: step++, total })
    if (job.kind === 'up') {
      await uploadFile(remote, files, job.path, job.name, passphrase, salt, iterations, o.streamMin)
      result.uploaded++
      result.created.push(job.name)
    } else if (job.kind === 'down') {
      await downloadFile(remote, remoteFiles.get(job.name)!, passphrase, files, job.path, o.streamMin)
      result.downloaded++
    } else {
      await remote.remove('archivos', remoteFiles.get(job.name)!)
    }
  }

  // 2a. Las miniaturas. Un archivo que falla no para el resto: se reintenta en la siguiente vuelta. Lo que
  // para todo (sin permiso, Drive lleno, sin conexión, sin carpeta) para la vuelta y se dice: sin red, el
  // paquete tampoco subiría.
  for (const job of thumbs) {
    try {
      await runJob(job)
    } catch (e) {
      if (STOPS_ALL.includes(codeOf(e))) throw e
      console.error(e)
      result.pending++
    }
  }

  // La numeración propia nunca baja de lo que dicen las fotos: los paquetes de este móvil pueden haber ido a la
  // papelera (D113). En otra carpeta, también la serie de la app cerrada empieza donde la dejó allí.
  ownSeq = Math.max(ownSeq, claimed()[own] ?? 0)
  if (newFolder) {
    await store.setMeta(META_SYNC_SEQ_BG, String(Math.max(ownBgSeq, claimed()[ownBg] ?? 0)))
    // Lo que bajó la app cerrada era de la carpeta anterior (D110).
    await store.setMeta(META_SYNC_APPLIED_BG, null)
    // En una carpeta creada de nuevo, todo lo de este móvil vuelve a subir (D41).
    if (knownFolder) await store.setMeta(META_SYNC_PUSHED, null)
  }

  // 3. Subir los cambios de este móvil (sin devolver lo que acaba de llegar).
  const since = (await store.getMeta(META_SYNC_PUSHED)) ?? ''
  const changes = await store.changedSince(since)
  const records = changes.records.filter((r) => pulled.get(`r:${r.id}`) !== r.hlc)
  const metas = changes.files.filter((f) => pulled.get(`f:${f.id}`) !== f.hlc)
  let top = since
  for (const h of [...changes.records.map((r) => r.hlc), ...changes.files.map((f) => f.hlc), ...pulled.values()]) if (h > top) top = h
  if (records.length || metas.length) {
    o.onProgress?.({ label: 'Enviando los cambios de este móvil…', done: 0, total: 0 })
    const seq = ownSeq + 1
    const manifest: PackageManifest = { format: 1, kind: 'cambios', app: o.app ?? '', schema: SCHEMA_VERSION, device: own, ...(o.author ? { author: o.author } : {}), seq, createdAt: new Date().toISOString(), records, files: metas }
    await remote.put('cambios', packageName(own, seq), await encryptBytes(await encodePackage(manifest), passphrase, salt, iterations))
    result.created.push(packageName(own, seq))
    await store.setMeta(META_SYNC_SEQ, String(seq))
    result.sent = records.length
  } else if (newFolder) await store.setMeta(META_SYNC_SEQ, String(ownSeq))
  if (top !== since) await advance(META_SYNC_PUSHED, top)

  // Cada tantos paquetes, una foto del cuaderno entero (D42), para que un móvil nuevo o uno atrasado no tenga que
  // bajarlos todos. Dice hasta qué paquete de cada móvil incluye, también la serie de la app cerrada de este (D67): lo
  // que se lee antes de leer el cuaderno ya está en él.
  const seqBg = Number((await store.getMeta(META_SYNC_SEQ_BG)) ?? 0)
  const vector: Record<string, number> = { ...applied, [own]: Number((await store.getMeta(META_SYNC_SEQ)) ?? 0) || ownSeq, ...(seqBg ? { [ownBg]: seqBg } : {}) }
  const packages = sum(vector)
  const newest = snapNames()[0]
  if (packages - (newest ? snapshotTotal(newest) : 0) >= (o.snapshotEvery ?? SNAPSHOT_EVERY)) {
    o.onProgress?.({ label: 'Ordenando la carpeta…', done: 0, total: 0 })
    const everything = await store.changedSince('')
    const manifest: PackageManifest = { format: 1, kind: 'foto', vector, app: o.app ?? '', schema: SCHEMA_VERSION, device: own, seq: vector[own], createdAt: new Date().toISOString(), records: everything.records, files: everything.files }
    const name = snapshotName(own, packages)
    const bytes = await encryptBytes(await encodePackage(manifest), passphrase, salt, iterations)
    await remote.put('cambios', name, bytes)
    result.created.push(name)
    snaps[name] = { file: { id: '', name, size: bytes.length }, vector }
    await store.setMeta(META_SYNC_SNAPSHOTS, JSON.stringify(snaps))
    // Le toca a este móvil ordenar la carpeta con ella (D113), en esta vuelta o en las siguientes.
    await store.setMeta(META_SYNC_COMPACT, JSON.stringify({ name, size: bytes.length }))
  }

  // 4. Los originales (y lo que hay que bajar o retirar). Lo apuntado ya está en la carpeta: si se corta la
  // red o caduca el permiso, lo que queda se cuenta como pendiente y va en la vuelta siguiente, sin dar la
  // vuelta por fallida. Lo que necesita a la familia (sin permiso, Drive lleno, sin carpeta) sí se dice.
  let cut = false
  for (let i = 0; i < originals.length; i++) {
    try {
      await runJob(originals[i])
    } catch (e) {
      const code = codeOf(e)
      if (NEEDS_FAMILY.includes(code)) throw e
      console.error(e)
      if (code === 'red' || code === 'caducado') {
        result.pending += originals.length - i
        cut = true
        break
      }
      result.pending++
    }
  }

  // 5. Liberar espacio (D40): solo lo que ya está entero en la carpeta y tiene su miniatura aquí. Con la red
  // cortada, en la vuelta siguiente: volver a listar fallaría y se perdería el resultado de esta. Va con el repaso
  // entero de los archivos (027): no corre prisa.
  if (o.freeSpace && !cut && all) {
    // Se vuelve a listar: incluye lo que se acaba de subir.
    const stored = new Map((await remote.list('archivos')).map((f) => [f.name, f]))
    for (const f of all) {
      if (f.deletedAt || keep(f)) continue
      const path = mediaPath(f.id, f.ext)
      const size = await files.size(path)
      if (size == null) continue
      const up = stored.get(remoteMediaName(f))
      if (!up || up.size !== encryptedSize(size)) continue
      // Fotos y vídeos, solo con su miniatura aquí: las listas nunca necesitan el original.
      const visual = /^(image|video)\//.test(f.mime)
      if (visual && !(f.hasThumb && (await files.exists(thumbPath(f.id))))) continue
      await files.remove(path)
      result.freed += size
    }
  }

  // 6. Ordenar la carpeta (D113), poco a poco y solo con la red bien.
  if (!cut && (await store.getMeta(META_SYNC_COMPACT))) {
    info = await compact({ store, remote, passphrase, info, snaps })
    result.folder = info
  }

  // El cursor solo avanza tras fusionar y subir (027). Un hueco que se espera, o archivos pendientes, piden las
  // listas enteras la próxima vez.
  const next: Cursor = {
    folder: folderId(info),
    full: waitFull ? '' : full ? new Date(now).toISOString() : cursor!.full,
    cambios: latest(cursor && !full ? cursor.cambios : '', listing),
    archivos: latest(cursor && !full ? cursor.archivos : '', remoteList),
    files: result.pending > 0 ? '' : filesMark,
  }
  await advance(META_SYNC_CURSOR, JSON.stringify(next))
  await store.setMeta(META_SYNC_FOLDER, folderId(info))
  return result
}

/**
 * Qué archivos hay que subir, bajar o retirar (D112, 027). Con `full`, se repasan todos los del móvil contra la lista
 * entera de la carpeta. Si no, solo los que pueden haber cambiado: las fichas y los registros de este móvil posteriores a
 * `since`, lo que acaba de llegar del otro (`merged`) y lo nuevo en la carpeta (`remoteList`); lo que no está en esa
 * lista se pregunta por su nombre.
 */
async function fileJobs(a: { store: Store; files: FileStore; remote: Remote; keep: (f: FileMeta) => boolean; full: boolean; remoteList: RemoteFile[]; since: string; merged: FileMeta[] }) {
  const { store, files, remote, keep, full, remoteList } = a
  const remoteFiles = new Map(remoteList.map((f) => [f.name, f]))
  let candidates: FileMeta[]
  let used: (id: string) => Promise<boolean>
  let all: FileMeta[] | null = null
  if (full) {
    all = await store.listFiles(true)
    // Solo se sube lo que usa algún registro: lo elegido en un formulario que aún no se ha guardado (o
    // que se descarta) no sale del móvil.
    const refs = fileRefsIn(
      (await store.list({ includeDeleted: true })).map((r) => r.data),
      new Set(all.map((f) => f.id)),
    )
    candidates = all
    used = async (id) => refs.has(id)
  } else {
    const changed = await store.changedSince(a.since)
    const ids = new Set<string>([...changed.files.map((f) => f.id), ...a.merged.map((f) => f.id)])
    for (const r of changed.records) for (const id of uuidsIn(r.data)) ids.add(id)
    for (const f of remoteList) {
      const id = /^([0-9a-f-]{36})\./.exec(f.name)?.[1]
      if (id) ids.add(id)
    }
    candidates = await store.getFiles([...ids])
    used = (id) => store.usesFile(id)
  }
  // Lo que no salió en la lista nueva puede estar ya en la carpeta: se pregunta por su nombre, solo si hace falta.
  const there = async (name: string) => {
    if (remoteFiles.has(name)) return true
    if (full) return false
    const found = await remote.find('archivos', name)
    if (found) remoteFiles.set(name, found)
    return !!found
  }
  const thumbs: FileJob[] = []
  const originals: FileJob[] = []
  for (const f of candidates) {
    const media = { name: remoteMediaName(f), path: mediaPath(f.id, f.ext) }
    const thumb = { name: remoteThumbName(f.id), path: thumbPath(f.id) }
    const parts = f.hasThumb ? [media, thumb] : [media]
    for (const p of parts) {
      const jobs = p === thumb ? thumbs : originals
      if (f.deletedAt) {
        if (await there(p.name)) jobs.push({ kind: 'remove', ...p })
        continue
      }
      const here = await files.exists(p.path)
      if (here && (await used(f.id)) && !(await there(p.name))) jobs.push({ kind: 'up', ...p })
      else if (!here && (p === thumb || keep(f)) && (await there(p.name))) jobs.push({ kind: 'down', ...p })
    }
  }
  return { thumbs, originals, all, remoteFiles }
}

/** Los identificadores (UUID) que aparecen en `data`: los archivos que puede usar un registro. */
function uuidsIn(data: unknown, out = new Set<string>()): Set<string> {
  if (typeof data === 'string') {
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(data)) out.add(data)
  } else if (Array.isArray(data)) {
    for (const v of data) uuidsIn(v, out)
  } else if (data && typeof data === 'object') {
    for (const v of Object.values(data)) uuidsIn(v, out)
  }
  return out
}

/**
 * Ordena la carpeta (D113). Se conservan las dos fotos del cuaderno más completas y los paquetes que no están dentro
 * de las dos; lo demás de `cambios` va a la papelera de Drive (que se vacía sola a los 30 días), como mucho
 * `COMPACT_LIMIT` por vuelta. Antes, la carpeta pasa a `format: 2` (las apps que solo saben del 1 paran y piden
 * actualizar) y se espera `COMPACT_GRACE_MS`. Nunca va a la papelera nada que no esté dentro de las dos fotos, ni una
 * foto que alguna de ellas no incluya entera, ni un paquete repetido con contenidos distintos.
 */
async function compact(a: { store: Store; remote: Remote; passphrase: string; info: FolderInfo; snaps: Record<string, SnapshotInfo> }): Promise<FolderInfo> {
  const { store, remote, passphrase, snaps } = a
  let info = a.info
  const pending = await readJson<{ name: string; size: number; tries?: number; verified?: boolean }>(store, META_SYNC_COMPACT)
  const stop = () => store.setMeta(META_SYNC_COMPACT, null)
  if (!pending) return info
  if (info.format < FOLDER_FORMAT || !info.compactAfter) {
    // La ficha que se tenía puede ser vieja: se vuelve a leer antes de escribirla.
    const file = await remote.find('raiz', FOLDER_FILE)
    if (!file) return info
    const fresh = JSON.parse(new TextDecoder().decode(await remote.get('raiz', file))) as FolderInfo
    if (folderId(fresh) !== folderId(info)) return stop().then(() => info)
    if (fresh.format >= FOLDER_FORMAT && fresh.compactAfter) info = fresh
    else {
      // La primera vez: la carpeta dice que se compacta, conservando todo lo demás (su sal, su comprobación y su fecha
      // de creación, para que nadie crea que es otra).
      info = { ...fresh, format: FOLDER_FORMAT, compactAfter: new Date(Date.now() + COMPACT_GRACE_MS).toISOString() }
      await remote.put('raiz', FOLDER_FILE, new TextEncoder().encode(JSON.stringify(info, null, 2)))
      return info
    }
  }
  if (!info.compactAfter || Date.now() < Date.parse(info.compactAfter)) return info

  const listing = await remote.list('cambios')
  const mine = listing.find((f) => f.name === pending.name)
  const snapshots = [...new Set(listing.filter((f) => SNAPSHOT.test(f.name)).map((f) => f.name))].sort(byTotal)
  if (!mine) {
    // Aún no sale en la lista (Drive tarda a veces): en la vuelta siguiente, unas pocas veces. Si ya hay otra más
    // completa, le toca a quien la escribió.
    if ((pending.tries ?? 0) >= 3 || snapshots.some((n) => snapshotTotal(n) > snapshotTotal(pending.name))) await stop()
    else await store.setMeta(META_SYNC_COMPACT, JSON.stringify({ ...pending, tries: (pending.tries ?? 0) + 1 }))
    return info
  }
  // La foto de este móvil, entera en la carpeta.
  if (mine.size !== pending.size || listing.filter((f) => f.name === pending.name).length > 1) {
    await stop()
    return info
  }
  // Y se lee de vuelta una vez: se descifra entera y dice lo mismo que se escribió.
  if (!pending.verified) {
    try {
      const m = await decodePackage(await decryptBytes(await remote.get('cambios', mine), passphrase))
      const written = snaps[pending.name]?.vector
      if (written && JSON.stringify(m.vector ?? {}) !== JSON.stringify(written)) throw new Error('La foto no dice lo que se escribió')
      snaps[pending.name] = { file: mine, vector: m.vector ?? {} }
      await store.setMeta(META_SYNC_COMPACT, JSON.stringify({ ...pending, verified: true }))
    } catch (e) {
      console.error(e)
      await stop()
      return info
    }
  }
  // Lo que incluye cada foto: lo sabido, o bajándola (y así se comprueba que se puede leer entera).
  const vectorOf = async (name: string): Promise<Record<string, number> | null> => {
    if (snaps[name]?.vector) return snaps[name].vector!
    const file = listing.find((f) => f.name === name)!
    try {
      const m = await decodePackage(await decryptBytes(await remote.get('cambios', file), passphrase))
      snaps[name] = { file, vector: m.vector ?? {} }
      return snaps[name].vector!
    } catch (e) {
      console.error(e)
      return null
    }
  }
  const kept = snapshots.slice(0, 2)
  if (kept.length < 2) return stop().then(() => info)
  const [v0, v1] = [await vectorOf(kept[0]), await vectorOf(kept[1])]
  if (!v0 || !v1) return info
  const inside = (d: string, seq: number) => seq <= (v0[d] ?? 0) && seq <= (v1[d] ?? 0)

  const trash: RemoteFile[] = []
  const groups = new Map<string, RemoteFile[]>()
  for (const f of listing) groups.set(f.name, [...(groups.get(f.name) ?? []), f])
  for (const [name, copies] of groups) {
    if (trash.length >= COMPACT_LIMIT) break
    if (kept.includes(name)) continue
    const pkg = PACKAGE.exec(name)
    const snap = SNAPSHOT.exec(name)
    if (!pkg && !snap) continue
    // Copias con el mismo nombre (026): solo si son iguales byte a byte; si no, se quedan todas.
    if (copies.length > 1) {
      const first = await remote.get('cambios', copies[0])
      let same = true
      for (const c of copies.slice(1)) same &&= c.size === copies[0].size && sameBytes(first, await remote.get('cambios', c))
      if (!same) continue
    }
    let covered: boolean
    if (pkg) covered = inside(pkg[1], Number(pkg[2]))
    else {
      const v = await vectorOf(name)
      covered = !!v && Object.entries(v).every(([d, seq]) => inside(d, seq))
    }
    if (covered) trash.push(...copies)
    else if (copies.length > 1) trash.push(...copies.slice(1))
  }
  for (const f of trash.slice(0, COMPACT_LIMIT)) {
    await remote.remove('cambios', f)
    if (SNAPSHOT.test(f.name)) delete snaps[f.name]
  }
  await store.setMeta(META_SYNC_SNAPSHOTS, JSON.stringify(snaps))
  if (trash.length < COMPACT_LIMIT) await stop()
  return info
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i])

type Incoming = { file: RemoteFile; device: string; seq: number }
type FileJob = { kind: 'up' | 'down' | 'remove'; name: string; path: string }

/** Fallos de la nube que necesitan a la familia: no se arreglan reintentando. */
const NEEDS_FAMILY = ['auth', 'carpeta', 'papelera', 'lleno']
/** Lo que para la vuelta entera si pasa antes de subir lo apuntado. */
const STOPS_ALL = [...NEEDS_FAMILY, 'caducado', 'red']
const codeOf = (e: unknown) => String((e as { code?: string })?.code)

/**
 * Baja en paralelo los paquetes pendientes (ordenados por móvil y número) y se queda, de cada móvil, con
 * los seguidos que han llegado bien: si falla uno, los siguientes se vuelven a pedir la próxima vez. Un
 * paquete de una versión más nueva no se salta: se queda sin aplicar hasta actualizar la app (D65).
 */
async function fetchPackages(remote: Remote, passphrase: string, incoming: Incoming[], concurrency: number, onFetched?: () => void) {
  const fetched = await mapLimit(incoming, concurrency, async (pkg) => {
    const manifest = await decodePackage(await decryptBytes(await remote.get('cambios', pkg.file), passphrase))
    onFetched?.()
    return manifest
  })
  let failure: unknown = null
  const blocked = new Set<string>()
  const manifests: PackageManifest[] = []
  const done: { device: string; seq: number }[] = []
  incoming.forEach((pkg, i) => {
    if (blocked.has(pkg.device)) return
    const r = fetched[i]
    const err = 'error' in r ? r.error : r.value.schema > SCHEMA_VERSION ? new SyncError('version', 'El otro móvil tiene una versión más nueva de la app: actualizad Cuaderno en este móvil') : null
    if (err) {
      failure ??= err
      blocked.add(pkg.device)
      // Si era uno de dos archivos con el mismo nombre (026), ese número tampoco cuenta como bajado: el que falta
      // se vuelve a pedir. Van seguidos, así que basta con mirar los últimos.
      while (done.length && done[done.length - 1].device === pkg.device && done[done.length - 1].seq === pkg.seq) done.pop()
      return
    }
    manifests.push((r as { value: PackageManifest }).value)
    done.push(pkg)
  })
  return { manifests, done, failure }
}

/**
 * Fusiona de una vez lo bajado (D65): si un registro cambió varias veces, basta con su última versión.
 * Apunta en `pulled` la marca de cada registro y archivo que ha llegado, para no devolverlo al subir.
 */
async function mergeBatch(store: Store, batch: PackageManifest[], pulled: Map<string, string>) {
  const records = new Map<string, Entry>()
  const metas = new Map<string, FileMeta>()
  for (const m of batch) {
    for (const r of m.records) if (!records.has(r.id) || records.get(r.id)!.hlc < r.hlc) records.set(r.id, r)
    for (const f of m.files) if (!metas.has(f.id) || metas.get(f.id)!.hlc < f.hlc) metas.set(f.id, f)
  }
  const merged = await mergeInto(store, [...records.values()], [...metas.values()])
  for (const r of records.values()) pulled.set(`r:${r.id}`, r.hlc)
  for (const f of metas.values()) pulled.set(`f:${f.id}`, f.hlc)
  return { received: merged.applied, metas: [...metas.values()] }
}

/** Un móvil del que falta el paquete `next` (027): está en la carpeta uno posterior (`after`) o una foto dice que hay más. */
type Gap = { device: string; next: number; after: { seq: number; file: RemoteFile } | null }

/**
 * Los paquetes de la lista que son de otros móviles y aún no se han aplicado aquí, por móvil y número, y solo los
 * seguidos (027): si falta uno, los de detrás de ese móvil esperan y se dice en `gaps` (una foto los incluye, la nube aún
 * no lo enseña, o se perdió). `claimed`: hasta dónde dicen las fotos que llega cada móvil. Si hay dos archivos con el
 * mismo nombre (Drive creó otro al reintentar, o dos pestañas subieron el mismo número), van los dos: la fusión deja
 * igual lo repetido y, si llevan cosas distintas, no se pierde ninguna (026).
 */
function planPackages(listing: RemoteFile[], device: string, applied: Record<string, number>, claimed: Record<string, number> = {}): { incoming: Incoming[]; gaps: Gap[] } {
  const own = (d: string) => d === device || d === backgroundDevice(device)
  const byDevice = new Map<string, Map<number, RemoteFile[]>>()
  for (const file of listing) {
    const m = PACKAGE.exec(file.name)
    if (!m || own(m[1])) continue
    const seqs = byDevice.get(m[1]) ?? new Map<number, RemoteFile[]>()
    byDevice.set(m[1], seqs)
    const seq = Number(m[2])
    seqs.set(seq, [...(seqs.get(seq) ?? []), file])
  }
  const incoming: Incoming[] = []
  const gaps: Gap[] = []
  const devices = new Set([...byDevice.keys(), ...Object.keys(claimed).filter((d) => !own(d))])
  for (const d of devices) {
    const seqs = byDevice.get(d) ?? new Map<number, RemoteFile[]>()
    let s = applied[d] ?? 0
    while (seqs.has(s + 1)) {
      s++
      for (const file of seqs.get(s)!) incoming.push({ file, device: d, seq: s })
    }
    const later = [...seqs.keys()].filter((x) => x > s).sort((x, y) => x - y)
    if (later.length || (claimed[d] ?? 0) > s) gaps.push({ device: d, next: s + 1, after: later.length ? { seq: later[0], file: seqs.get(later[0])![0] } : null })
  }
  incoming.sort((a, b) => (a.device === b.device ? a.seq - b.seq : a.device < b.device ? -1 : 1))
  return { incoming, gaps }
}

/** `fn` sobre cada elemento, como mucho `limit` a la vez, sin parar en el primer error. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<({ value: R } | { error: unknown })[]> {
  const out: ({ value: R } | { error: unknown })[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      try {
        out[i] = { value: await fn(items[i]) }
      } catch (error) {
        out[i] = { error }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

/** Tamaño exacto de un archivo cifrado con el formato de las copias: así se sabe que subió entero. */
export function encryptedSize(plain: number): number {
  return HEADER_LEN + plain + TAG * Math.max(1, Math.ceil(plain / CHUNK))
}

/** Baja un archivo de la carpeta cuando se abre y no está en este móvil (el iPhone no los guarda todos). */
export async function fetchRemoteFile(remote: Remote, passphrase: string, files: FileStore, meta: Pick<FileMeta, 'id' | 'ext'>, thumb = false): Promise<boolean> {
  const name = thumb ? remoteThumbName(meta.id) : remoteMediaName(meta)
  const file = await remote.find('archivos', name)
  if (!file) return false
  await downloadFile(remote, file, passphrase, files, thumb ? thumbPath(meta.id) : mediaPath(meta.id, meta.ext))
  return true
}

/**
 * Sube un archivo cifrado. Si es grande y este móvil lo puede leer por trozos (Android), se cifra y se
 * sube por trozos, sin tenerlo entero en memoria (D42).
 */
async function uploadFile(remote: Remote, files: FileStore, path: string, name: string, passphrase: string, salt: Uint8Array, iterations: number, streamMin = STREAM_MIN) {
  const readRange = files.readRange?.bind(files)
  const size = readRange ? await files.size(path) : null
  if (!readRange || size == null || size <= streamMin) {
    await remote.put('archivos', name, await encryptBytes(await files.readBytes(path), passphrase, salt, iterations))
    return
  }
  await remote.putStream('archivos', name, encryptedSize(size), async (send) => {
    const header = newHeader(iterations, salt)
    const writer = new EncryptedWriter(await deriveKey(passphrase, header.salt, header.iterations), header, send)
    await writer.start()
    for (let off = 0; off < size; off += CHUNK) await writer.write(await readRange(path, off, Math.min(CHUNK, size - off)))
    await writer.finish()
  })
}

/** Los bytes de un archivo de la carpeta, pidiendo trozos grandes para no hacer una petición por bloque. */
function remoteSource(remote: Remote, file: RemoteFile, window = 8 * 1024 * 1024): ByteSource {
  let cache: { offset: number; bytes: Uint8Array } | null = null
  return {
    size: file.size,
    async read(offset, length) {
      if (!cache || offset < cache.offset || offset + length > cache.offset + cache.bytes.length) {
        cache = { offset, bytes: await remote.getRange('archivos', file, offset, Math.max(length, Math.min(window, file.size - offset))) }
      }
      return cache.bytes.subarray(offset - cache.offset, offset - cache.offset + length)
    },
  }
}

/**
 * Baja y descifra un archivo de la carpeta: primero a `tmp/` y después a su sitio, para que un corte a
 * medias nunca deje un archivo incompleto que parezca bueno. Los grandes, por trozos donde se puede (D42).
 */
async function downloadFile(remote: Remote, file: RemoteFile, passphrase: string, files: FileStore, path: string, streamMin = STREAM_MIN) {
  const tmp = `tmp/dl-${file.name}`
  const append = files.append?.bind(files)
  if (append && file.size > streamMin) {
    let first = true
    for await (const plain of decryptStream(remoteSource(remote, file), passphrase)) {
      if (first) await files.write(tmp, plain)
      else await append(tmp, plain)
      first = false
    }
  } else {
    await files.write(tmp, await decryptBytes(await remote.get('archivos', file), passphrase))
  }
  await files.move(tmp, path)
}

export interface BackgroundPushOptions {
  store: Store
  remote: Remote
  passphrase: string
  app?: string
  author?: string
  /** La ficha de la carpeta, si ya se ha leído al bajar (D110): ahorra dos peticiones. */
  folder?: FolderInfo
  /** Solo en los tests, para no esperar a PBKDF2. */
  iterations?: number
}

/** `waiting`: hay fotos o documentos nuevos; se queda todo para la app, que sube antes sus miniaturas (D112). */
export type BackgroundPush = { sent: number; name?: string; waiting?: 'archivos' }

/**
 * Sube lo de este móvil que aún no está en la carpeta, con la app cerrada (D67): lo apuntado en el
 * widget o en la notificación del sueño llega al otro móvil sin abrir la app. Solo sube, nunca baja ni
 * toca archivos: lo demás lo hace la app al abrirse, que además vuelve a enviar estos registros en su
 * serie (llegan repetidos, y la fusión los deja igual).
 */
export async function pushInBackground(o: BackgroundPushOptions): Promise<BackgroundPush> {
  const { store, remote, passphrase } = o
  const pushed = (await store.getMeta(META_SYNC_PUSHED)) ?? ''
  const pushedBg = (await store.getMeta(META_SYNC_PUSHED_BG)) ?? ''
  const since = pushed > pushedBg ? pushed : pushedBg
  const changes = await store.changedSince(since)
  // Solo lo escrito en este móvil (D110): lo bajado del otro con la app cerrada, en esta vuelta o en una
  // anterior que no llegó a subir, ni se le devuelve ni cuenta como foto nueva de aquí.
  const records = changes.records.filter((r) => r.device === store.device)
  if (changes.files.some((f) => f.device === store.device)) return { sent: 0, waiting: 'archivos' }
  let top = since
  for (const h of [...changes.records.map((r) => r.hlc), ...changes.files.map((f) => f.hlc)]) if (h > top) top = h
  if (!records.length) {
    if (top !== since) await store.setMeta(META_SYNC_PUSHED_BG, top)
    return { sent: 0 }
  }
  const info = o.folder ?? (await openFolder(remote, passphrase, store.device, o.iterations, false))
  const device = backgroundDevice(store.device)
  let seq = Number((await store.getMeta(META_SYNC_SEQ_BG)) ?? 0)
  for (const f of await remote.list('cambios')) {
    const m = PACKAGE.exec(f.name)
    if (m && m[1] === device) seq = Math.max(seq, Number(m[2]))
  }
  seq++
  const manifest: PackageManifest = { format: 1, kind: 'cambios', app: o.app ?? '', schema: SCHEMA_VERSION, device, ...(o.author ? { author: o.author } : {}), seq, createdAt: new Date().toISOString(), records, files: [] }
  const name = packageName(device, seq)
  await remote.put('cambios', name, await encryptBytes(await encodePackage(manifest), passphrase, base64ToBytes(info.salt), info.iterations))
  await store.setMeta(META_SYNC_SEQ_BG, String(seq))
  await store.setMeta(META_SYNC_PUSHED_BG, top)
  return { sent: records.length, name }
}

export interface BackgroundPullOptions {
  store: Store
  remote: Remote
  passphrase: string
  /** Solo en los tests, para no esperar a PBKDF2. */
  iterations?: number
  /** Como mucho cuántos paquetes por vuelta: el resto, en la siguiente (o la app). */
  limit?: number
  concurrency?: number
  /** Justo antes de fusionar: si dice que sí (la app se ha abierto), no se fusiona nada y lo hace ella. */
  shouldStop?: () => boolean
}

export interface BackgroundPull {
  /** Registros nuevos o más recientes que han entrado en el cuaderno. */
  received: number
  /** Paquetes aplicados en esta vuelta. */
  packages: number
  /** La ficha de la carpeta, para la subida que va detrás (solo si ha hecho falta leerla). */
  folder?: FolderInfo
  /**
   * Por qué no ha bajado nada y lo deja para la app: `sin-sincronizar`, la app aún no ha hecho su primera
   * vuelta; `carpeta`, la carpeta de Drive no es la de siempre (D41); `version`, el otro móvil tiene una
   * versión más nueva; `app`, la app se ha abierto mientras tanto; `foto`, a algún móvil le falta un paquete
   * (la carpeta se ha compactado, D113) y sus paquetes esperan a que la app cargue la foto del cuaderno.
   */
  waiting?: 'sin-sincronizar' | 'carpeta' | 'version' | 'app' | 'foto'
  /**
   * Un paquete no ha llegado (sin conexión, Drive no respondió): lo anterior ya está fusionado, y ese y los
   * siguientes de su móvil se vuelven a pedir la próxima vez.
   */
  error?: unknown
}

/** Cuántos paquetes baja como mucho una vuelta con la app cerrada (Android le da unos minutos). */
const BACKGROUND_LIMIT = 60

/**
 * Pone al día este móvil con la app cerrada (D110): baja los paquetes nuevos de los otros móviles y los
 * fusiona en el cuaderno, como `syncOnce`, para que el widget del sueño enseñe lo apuntado en el otro.
 *
 * Solo registros y fichas de archivos: nunca baja ni borra bytes. Lleva su propio cursor
 * (`sync_applied_bg`) y no mueve el de la app, así que la app, al abrirse, vuelve a bajar esos paquetes
 * (la fusión los deja igual) y hace lo demás: trae las fotos nuevas y quita los bytes de lo borrado en el
 * otro móvil (D36). El cursor solo avanza tras fusionar, y de cada móvil solo por los paquetes seguidos que
 * han llegado bien.
 */
export async function pullInBackground(o: BackgroundPullOptions): Promise<BackgroundPull> {
  const { store, remote, passphrase } = o
  // La primera vuelta (con su foto del cuaderno, D42) es siempre de la app.
  const appText = await store.getMeta(META_SYNC_APPLIED)
  if (appText === null) return { received: 0, packages: 0, waiting: 'sin-sincronizar' }

  const app = await readApplied(store)
  const mine = await readApplied(store, META_SYNC_APPLIED_BG)
  const cursor: Record<string, number> = { ...app }
  for (const [device, seq] of Object.entries(mine)) cursor[device] = Math.max(cursor[device] ?? 0, seq)
  // Si a un móvil le falta un paquete (la carpeta se ha compactado, D113), sus paquetes esperan a la app, que carga la foto.
  const { incoming: all, gaps } = planPackages(await remote.list('cambios'), store.device, cursor)
  const gap = gaps.length ? ({ waiting: 'foto' } as const) : {}
  // Por móvil y número: cortar la lista deja de cada móvil sus primeros paquetes seguidos. Dos archivos con el mismo
  // nombre van juntos: si no, el cursor pasaría ese número con uno sin bajar.
  let cut = Math.min(all.length, o.limit ?? BACKGROUND_LIMIT)
  while (cut > 0 && cut < all.length && all[cut].device === all[cut - 1].device && all[cut].seq === all[cut - 1].seq) cut++
  const incoming = all.slice(0, cut)
  // Sin nada nuevo, una sola petición: la ficha de la carpeta (y su clave, cara de derivar) no hace falta.
  if (!incoming.length) return { received: 0, packages: 0, ...gap }
  const info = await openFolder(remote, passphrase, store.device, o.iterations, false)
  // Otra carpeta (creada de nuevo desde el otro móvil): la app tiene que volver a subirlo todo antes.
  const known = await store.getMeta(META_SYNC_FOLDER)
  if (known !== null && known !== folderId(info)) return { received: 0, packages: 0, waiting: 'carpeta' }
  const { manifests, done, failure } = await fetchPackages(remote, passphrase, incoming, o.concurrency ?? FETCH_CONCURRENCY)
  // Se ha abierto la app mientras se bajaba: que lo fusione ella, sin dos escritores a la vez.
  if (o.shouldStop?.()) return { received: 0, packages: 0, folder: info, waiting: 'app' }
  let received = 0
  if (manifests.length) received = (await mergeBatch(store, manifests, new Map())).received
  // Ya fusionado: solo ahora avanza el cursor.
  for (const pkg of done) mine[pkg.device] = Math.max(mine[pkg.device] ?? 0, pkg.seq)
  if (done.length) await store.setMeta(META_SYNC_APPLIED_BG, JSON.stringify(mine))
  const result: BackgroundPull = { received, packages: done.length, folder: info }
  if (failure instanceof SyncError && failure.code === 'version') return { ...result, waiting: 'version' }
  return failure ? { ...result, error: failure } : { ...result, ...gap }
}

/** Así se reconoce la carpeta de Drive: si cambia, la creó de nuevo otro móvil (D41). */
export const folderId = (info: FolderInfo) => `${info.createdAt}|${info.createdBy}`
