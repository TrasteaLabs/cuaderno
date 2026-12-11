import { fileRefsIn } from '../domain/fileRefs'
import type { Entry, FileMeta } from '../domain/types'
import { decryptBytes, decryptStream, deriveKey, encryptBytes, BackupError, CHUNK, DEFAULT_ITERATIONS, EncryptedWriter, HEADER_LEN, newHeader, TAG, type ByteSource } from '../store/backup/crypto'
import { ENTRY_MANIFEST, readPack, writePackEnd, writePackEntry, writePackStart } from '../store/backup/pack'
import { base64ToBytes, bytesToBase64, mediaPath, thumbPath, type FileStore } from '../store/files'
import { changesSince, mergeInto } from '../store/merge'
import { SCHEMA_VERSION } from '../store/migrate'
import type { Store } from '../store/records'
import { RemoteError, type Remote, type RemoteFile } from './remote'

/**
 * Sincronización por una carpeta compartida en la nube (D39). Es la misma fusión que las copias: por
 * registro gana la marca HLC mayor, así que da igual el orden en que lleguen los cambios o si llegan
 * repetidos.
 *
 * - Cada móvil sube solo sus cambios, en paquetes cifrados numerados (`<móvil>-<n.º>.cdc`) que nunca
 *   se reescriben: la carpeta guarda la historia entera y sirve también de copia.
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

/** Por encima de este tamaño, los archivos se suben y se bajan por trozos (D42). */
const STREAM_MIN = 8 * 1024 * 1024
/** Cada cuántos paquetes nuevos se escribe una foto del cuaderno entero (D42). */
const SNAPSHOT_EVERY = 100
/** Cuántos paquetes se bajan a la vez al ponerse al día (D65). */
const FETCH_CONCURRENCY = 6

const FOLDER_FILE = 'cuaderno.json'
const CHECK_TEXT = 'cuaderno-de-la-familia'
const PACKAGE = /^([a-z0-9]{1,16})-(\d{8})\.cdc$/
/** Foto del cuaderno: `snap-<móvil>-<total>.cdc`, con `total` = suma de los paquetes que incluye. */
const SNAPSHOT = /^snap-([a-z0-9]{1,16})-(\d{8})\.cdc$/

export interface FolderInfo {
  format: 1
  /** Sal común de la carpeta (base64): la clave se deriva una vez para todos sus archivos. */
  salt: string
  iterations: number
  /** Un texto conocido cifrado con la frase: dice si la de este móvil es la misma. */
  check: string
  createdAt: string
  createdBy: string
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
    if (info.format > 1) throw new SyncError('version', 'La carpeta de Drive es de una versión más nueva de la app: actualízala primero')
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

/** Una vuelta completa: bajar lo del otro móvil, subir lo de este y ponerse al día con los archivos. */
export async function syncOnce(o: SyncOptions): Promise<SyncResult> {
  const { store, files, remote, passphrase } = o
  const keep = typeof o.keepOriginal === 'function' ? o.keepOriginal : () => o.keepOriginal as boolean
  const info = o.folder ?? (await openFolder(remote, passphrase, store.device, o.iterations))
  const result: SyncResult = { received: 0, sent: 0, uploaded: 0, downloaded: 0, pending: 0, freed: 0, created: [], peers: {}, folder: info }
  const salt = base64ToBytes(info.salt)
  const iterations = info.iterations

  // 1. Bajar los paquetes nuevos de los demás móviles.
  o.onProgress?.({ label: 'Buscando cambios…', done: 0, total: 0 })
  // La lista de archivos se pide ya, a la vez que los paquetes: hace falta en el paso 2.
  const archivos = remote.list('archivos')
  archivos.catch(() => undefined)
  const listing = await remote.list('cambios')
  const firstTime = (await store.getMeta(META_SYNC_APPLIED)) === null
  const applied = await readApplied(store)
  const pulled = new Map<string, string>()
  let ownSeq = Number((await store.getMeta(META_SYNC_SEQ)) ?? 0)
  const snapshots: { file: RemoteFile; device: string; total: number }[] = []
  const seenNames = new Set<string>()
  for (const file of listing) {
    if (seenNames.has(file.name)) continue
    seenNames.add(file.name)
    const snap = SNAPSHOT.exec(file.name)
    if (snap) {
      snapshots.push({ file, device: snap[1], total: Number(snap[2]) })
      continue
    }
    const m = PACKAGE.exec(file.name)
    if (m && m[1] === store.device) ownSeq = Math.max(ownSeq, Number(m[2]))
  }
  snapshots.sort((a, b) => b.total - a.total)

  // Un móvil que se conecta por primera vez empieza por la foto más completa del cuaderno (D42) y solo
  // baja los paquetes posteriores.
  const batch: PackageManifest[] = []
  const best = snapshots.find((x) => x.device !== store.device)
  if (firstTime && best) {
    o.onProgress?.({ label: 'Trayendo el cuaderno…', done: 0, total: 0 })
    const manifest = await decodePackage(await decryptBytes(await remote.get('cambios', best.file), passphrase))
    if (manifest.schema > SCHEMA_VERSION) throw new SyncError('version', 'El otro móvil tiene una versión más nueva de la app: actualiza esta')
    batch.push(manifest)
    for (const [device, seq] of Object.entries(manifest.vector ?? {})) if (device !== store.device) applied[device] = Math.max(applied[device] ?? 0, seq)
  }

  // Todos los paquetes pendientes a la vez (D65): se bajan en paralelo y se aplican juntos, en una sola
  // fusión, así lo del otro móvil aparece de golpe y no cambio a cambio.
  // Lo que subió este mismo móvil con la app cerrada (D67) ya está aquí: no se vuelve a bajar.
  const incoming = pendingPackages(listing, store.device, applied)
  let n = 0
  const label = incoming.length === 1 ? 'Trayendo 1 cambio del otro móvil…' : `Trayendo ${incoming.length} cambios del otro móvil…`
  if (incoming.length) o.onProgress?.({ label, done: 0, total: incoming.length })
  const { manifests, done, failure } = await fetchPackages(remote, passphrase, incoming, o.concurrency ?? FETCH_CONCURRENCY, () =>
    o.onProgress?.({ label, done: ++n, total: incoming.length }),
  )
  batch.push(...manifests)

  if (batch.length) {
    const { received, metas } = await mergeBatch(store, batch, pulled)
    result.received += received
    for (const f of metas) {
      // Lo quitado en el otro móvil se borra también aquí (D36).
      if (f.deletedAt) {
        await files.remove(mediaPath(f.id, f.ext))
        await files.remove(thumbPath(f.id))
      }
    }
    // Quién y cuándo subió lo último de cada móvil: así se sabe hasta dónde está al día este (D65).
    for (const m of batch) {
      if (m.kind !== 'cambios' || m.device === store.device) continue
      const prev = result.peers[m.device]
      if (!prev || prev.at < m.createdAt) result.peers[m.device] = { at: m.createdAt, ...(m.author ? { author: m.author } : {}) }
    }
  }
  for (const pkg of done) applied[pkg.device] = Math.max(applied[pkg.device] ?? 0, pkg.seq)
  // Queda guardado siempre: la próxima vez ya no es la primera.
  await store.setMeta(META_SYNC_APPLIED, JSON.stringify(applied))
  if (failure) throw failure

  // 2. Archivos: qué falta subir, bajar o retirar. Van en dos tandas (D112): las miniaturas antes que los
  // cambios, y los originales después. Así lo apuntado nunca espera a un vídeo, y el otro móvil recibe cada
  // recuerdo ya con su miniatura; el original llega detrás.
  const remoteFiles = new Map((await archivos).map((f) => [f.name, f]))
  const all = await store.listFiles(true)
  // Solo se sube lo que usa algún registro: lo elegido en un formulario que aún no se ha guardado (o
  // que se descarta) no sale del móvil.
  const used = fileRefsIn(
    (await store.list({ includeDeleted: true })).map((r) => r.data),
    new Set(all.map((f) => f.id)),
  )
  const thumbs: FileJob[] = []
  const originals: FileJob[] = []
  for (const f of all) {
    const media = { name: remoteMediaName(f), path: mediaPath(f.id, f.ext) }
    const thumb = { name: remoteThumbName(f.id), path: thumbPath(f.id) }
    const parts = f.hasThumb ? [media, thumb] : [media]
    for (const p of parts) {
      const there = remoteFiles.has(p.name)
      const jobs = p === thumb ? thumbs : originals
      if (f.deletedAt) {
        if (there) jobs.push({ kind: 'remove', ...p })
        continue
      }
      const here = await files.exists(p.path)
      if (here && !there && used.has(f.id)) jobs.push({ kind: 'up', ...p })
      else if (!here && there && (p === thumb || keep(f))) jobs.push({ kind: 'down', ...p })
    }
  }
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

  // 3. Subir los cambios de este móvil (sin devolver lo que acaba de llegar).
  const since = (await store.getMeta(META_SYNC_PUSHED)) ?? ''
  const changes = await changesSince(store, since)
  const records = changes.records.filter((r) => pulled.get(`r:${r.id}`) !== r.hlc)
  const metas = changes.files.filter((f) => pulled.get(`f:${f.id}`) !== f.hlc)
  let top = since
  for (const h of [...changes.records.map((r) => r.hlc), ...changes.files.map((f) => f.hlc), ...pulled.values()]) if (h > top) top = h
  if (records.length || metas.length) {
    o.onProgress?.({ label: 'Enviando los cambios de este móvil…', done: 0, total: 0 })
    const seq = ownSeq + 1
    const manifest: PackageManifest = { format: 1, kind: 'cambios', app: o.app ?? '', schema: SCHEMA_VERSION, device: store.device, ...(o.author ? { author: o.author } : {}), seq, createdAt: new Date().toISOString(), records, files: metas }
    await remote.put('cambios', packageName(store.device, seq), await encryptBytes(await encodePackage(manifest), passphrase, salt, iterations))
    result.created.push(packageName(store.device, seq))
    await store.setMeta(META_SYNC_SEQ, String(seq))
    result.sent = records.length
  }
  if (top !== since) await store.setMeta(META_SYNC_PUSHED, top)

  // Compactar (D42): cada tantos paquetes, una foto del cuaderno entero, para que un móvil nuevo no tenga
  // que bajarlos todos. Los paquetes se quedan: son la historia.
  const vector: Record<string, number> = { ...applied, [store.device]: Number((await store.getMeta(META_SYNC_SEQ)) ?? 0) || ownSeq }
  const packages = Object.values(vector).reduce((a, b) => a + b, 0)
  if (packages - (snapshots[0]?.total ?? 0) >= (o.snapshotEvery ?? SNAPSHOT_EVERY)) {
    o.onProgress?.({ label: 'Ordenando la carpeta…', done: 0, total: 0 })
    const everything = await changesSince(store, '')
    const manifest: PackageManifest = { format: 1, kind: 'foto', vector, app: o.app ?? '', schema: SCHEMA_VERSION, device: store.device, seq: vector[store.device], createdAt: new Date().toISOString(), records: everything.records, files: everything.files }
    const name = snapshotName(store.device, packages)
    await remote.put('cambios', name, await encryptBytes(await encodePackage(manifest), passphrase, salt, iterations))
    result.created.push(name)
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
  // cortada, en la vuelta siguiente: volver a listar fallaría y se perdería el resultado de esta.
  if (o.freeSpace && !cut) {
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
  return result
}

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
    const err = 'error' in r ? r.error : r.value.schema > SCHEMA_VERSION ? new SyncError('version', 'El otro móvil tiene una versión más nueva de la app: actualiza esta') : null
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

/**
 * Los paquetes de la lista que son de otros móviles y aún no se han aplicado aquí, por móvil y número. Si hay
 * dos archivos con el mismo nombre (Drive creó otro al reintentar, o dos pestañas subieron el mismo número), van
 * los dos: la fusión deja igual lo repetido y, si llevan cosas distintas, no se pierde ninguna (026).
 */
function pendingPackages(listing: RemoteFile[], device: string, applied: Record<string, number>): Incoming[] {
  const out: Incoming[] = []
  for (const file of listing) {
    const m = PACKAGE.exec(file.name)
    if (!m || m[1] === device || m[1] === backgroundDevice(device)) continue
    const seq = Number(m[2])
    if (seq > (applied[m[1]] ?? 0)) out.push({ file, device: m[1], seq })
  }
  return out.sort((a, b) => (a.device === b.device ? a.seq - b.seq : a.device < b.device ? -1 : 1))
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
  const changes = await changesSince(store, since)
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
   * versión más nueva; `app`, la app se ha abierto mientras tanto.
   */
  waiting?: 'sin-sincronizar' | 'carpeta' | 'version' | 'app'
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
  const all = pendingPackages(await remote.list('cambios'), store.device, cursor)
  // Por móvil y número: cortar la lista deja de cada móvil sus primeros paquetes seguidos. Dos archivos con el mismo
  // nombre van juntos: si no, el cursor pasaría ese número con uno sin bajar.
  let cut = Math.min(all.length, o.limit ?? BACKGROUND_LIMIT)
  while (cut > 0 && cut < all.length && all[cut].device === all[cut - 1].device && all[cut].seq === all[cut - 1].seq) cut++
  const incoming = all.slice(0, cut)
  // Sin nada nuevo, una sola petición: la ficha de la carpeta (y su clave, cara de derivar) no hace falta.
  if (!incoming.length) return { received: 0, packages: 0 }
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
  return failure ? { ...result, error: failure } : result
}

/** Así se reconoce la carpeta de Drive: si cambia, la creó de nuevo otro móvil (D41). */
export const folderId = (info: FolderInfo) => `${info.createdAt}|${info.createdBy}`
