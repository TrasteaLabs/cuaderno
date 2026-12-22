import { Capacitor } from '@capacitor/core'
import type { FileMeta } from '../domain/types'
import { META_PASSPHRASE } from '../store/backup/backup'
import { NotHereYet, THUMB_STANDIN, type FileStore } from '../store/files'
import type { Store } from '../store/records'
import { accountEmail, completeWebLogin, forgetNativeToken, forgetWebToken, googleAvailable, nativeAccessToken, NOT_CONFIGURED, RENEW_BEFORE_MS, savedWebToken, silentTried, startWebLogin, syncBackend, type Backend, type WebTokens } from './auth'
import { backgroundDevice, fetchRemoteFile, folderId, META_SYNC_APPLIED, META_SYNC_APPLIED_BG, META_SYNC_COMPACT, META_SYNC_CURSOR, META_SYNC_FOLDER, META_SYNC_SNAPSHOTS, META_SYNC_PUSHED, META_SYNC_SEQ, remoteMediaName, remoteThumbName, syncOnce, SyncError, type FolderInfo, type PeerInfo, type SyncProgress, type SyncResult } from './engine'
import { decryptBytes } from '../store/backup/crypto'
import { googleDriveRemote } from './googleDrive'
import { devRemote, RemoteError, type Remote, type RemoteErrorCode } from './remote'
import { RESUMABLE, TAB_NAMES } from '../app/resume'
import { openLayers } from '../ui/layers'
import { matchPath } from '../domain/paths'

/** Ajustes locales de la sincronización (no se sincronizan). */
export const META_SYNC_BACKEND = 'sync_backend'
const META_SYNC_ACCOUNT = 'sync_account'
/**
 * Hasta la 2.16, el token de renovación de la web (canjeado con un secreto). Desde la 2.17 (D106) no se usa:
 * al arrancar se olvida.
 */
export const META_SYNC_REFRESH = 'sync_google_refresh'
export const META_SYNC_LAST = 'sync_last_at'
export const META_SYNC_ERROR = 'sync_last_error'
/** Meses de fotos y vídeos cuyo original se guarda en este móvil (D40). Sin valor: todos. */
export const META_KEEP_MONTHS = 'sync_keep_months'
/** Lo último que ha llegado de cada uno de los otros móviles: cuándo lo subió y quién (D65). */
const META_SYNC_PEERS = 'sync_peers'
/** Quién usa este móvil (el `META_AUTHOR` de los recuerdos): viaja en los paquetes. */
const META_AUTHOR = 'author'

/** Fecha que cuenta para «lo antiguo»: cuándo se hizo la foto o, si no se sabe, cuándo se guardó. */
export const fileDate = (f: Pick<FileMeta, 'takenAt' | 'createdAt'>) => f.takenAt ?? f.createdAt

/** Desde qué fecha se guardan los originales en el móvil, o null si se guardan todos. */
export function keepCutoff(months: number | null, now = new Date()): string | null {
  if (!months) return null
  const d = new Date(now)
  d.setMonth(d.getMonth() - months)
  return d.toISOString()
}

type SyncErrorCode = RemoteErrorCode | 'clave' | 'version' | 'frase'

/**
 * Si se puede salir de la página para ir a Google y volver sin perder nada: no en un formulario, la cámara
 * ni nada a medias (lo mismo que `resume.ts` no reabre solo).
 */
/**
 * Además de la ruta (`canLeavePage`): nada abierto encima (una hoja, un diálogo, la cubierta), ni una pantalla con su
 * hoja de apuntar (`?nueva=1`), ni un campo de texto con el cursor. Lo que solo vive en la pantalla se perdería.
 */
export function pageIsQuiet(hash: string): boolean {
  if (!canLeavePage(hash) || hash.includes('?')) return false
  if (openLayers() > 0 || document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]')) return false
  const a = document.activeElement as HTMLElement | null
  return !(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable))
}

export function canLeavePage(hash: string): boolean {
  const path = hash.replace(/^#/, '').split('?')[0] || '/'
  if (path === '/' || TAB_NAMES.includes(path.slice(1)) || ['/ajustes', '/ajustes/sincronizar'].includes(path)) return true
  return RESUMABLE.some((p) => matchPath(p, path) !== null)
}

export interface SyncStatus {
  /** Con qué nube está conectado este móvil (null: sin conectar). */
  backend: Backend | null
  account: string | null
  running: boolean
  progress: SyncProgress | null
  lastAt: string | null
  error: { code: SyncErrorCode; message: string } | null
  last: SyncResult | null
  /** Hay cambios de este móvil que aún no están en la carpeta (D65). */
  unsent: boolean
  /** Al abrir la app o volver a ella, hasta que termina la vuelta que la pone al día (D65). */
  checking: boolean
  /** Lo último que ha llegado de cada uno de los otros móviles (D65). */
  peers: Record<string, PeerInfo>
}

/** Tras un cambio en este móvil, cuánto se espera antes de sincronizar (se agrupan los cambios seguidos). */
const AFTER_CHANGE_MS = 3_000
const AT_START_MS = 1_000
/** Con la app abierta, cada cuánto se mira si el otro móvil ha subido algo (D41). */
const PEEK_MS = 10_000
/**
 * Tras un fallo que se arregla solo (sin conexión, Drive que no responde) o con archivos por subir, cuánto se espera
 * antes de volver a intentarlo: cada vez más, hasta 5 min (D112). Solo con la app a la vista.
 */
const RETRY_MS = [5_000, 15_000, 60_000, 5 * 60_000]
/** Fallos que se arreglan solos: se reintentan. Los demás necesitan a la familia y esperan a que haga algo. */
/** Reintentos seguidos por archivos pendientes, con la app a la vista (5 s, 15 s, 1 min, 5 min, 5 min, 5 min). */
const PENDING_RETRIES = 6
const RECOVERABLE: string[] = ['red', 'otro']
/** Con una renovación del permiso pendiente, cada cuánto se mira si la página ya está tranquila (D112). */
const QUIET_MS = 2_000

function errorOf(e: unknown): { code: SyncErrorCode; message: string } {
  if (e instanceof RemoteError || e instanceof SyncError) return { code: e.code, message: e.message }
  return { code: 'otro', message: String((e as Error)?.message ?? e) }
}

/**
 * La sincronización de este móvil con la carpeta de Drive (D39). Una por cuaderno real; el de prueba no
 * se sincroniza nunca (D13).
 */
export class SyncService {
  readonly store: Store
  readonly files: FileStore
  /**
   * Android guarda los originales (todos o los recientes, D40) y el iPhone, solo lo que abre. Lo que no
   * se guarda está en la carpeta y se trae al abrirlo.
   */
  readonly mirrorOriginals: boolean
  private status: SyncStatus = { backend: null, account: null, running: false, progress: null, lastAt: null, error: null, last: null, unsent: false, checking: false, peers: {} }
  private listeners = new Set<(s: SyncStatus) => void>()
  private remoteCache: Remote | null = null
  /** La ficha de la carpeta, para no pedirla en cada vuelta (con la frase con la que se abrió). */
  private folder: { passphrase: string; info: FolderInfo } | null = null
  private webTokens: WebTokens | null = null
  private running: Promise<SyncResult | null> | null = null
  private again = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private stopAuto: (() => void) | null = null
  private peekCursor: string | null = null
  /** Cuándo empezó la última vuelta (para no repetirla al volver a la app enseguida). */
  private lastRun = 0
  /** Vueltas seguidas que han fallado por algo que se arregla solo (un corte, Drive que no responde). */
  private failures = 0
  /** Vueltas seguidas que han ido bien pero dejado archivos sin subir (D112): su propio tope y su propia espera. */
  private pendingTries = 0
  /** Lo único que falta es algún archivo (lo apuntado ya está en la carpeta): al salir de la app no se sube. */
  private onlyFilesLeft = false
  /** Toca reintentar, pero la app estaba oculta o sin conexión: se hace al volver. */
  private retryDue = false
  /** Hay que renovar el permiso de la web en cuanto se pueda salir de la página (D112). */
  private renewWanted = false
  private quietTimer: ReturnType<typeof setTimeout> | undefined
  private peekTimer: ReturnType<typeof setTimeout> | undefined
  /** Lo que ha creado este móvil en la carpeta: al mirar si hay algo nuevo, no cuenta. */
  private ownNames = new Set<string>()

  /** Para los tests: la nube que se usa, con el permiso que daría la app (`token`). */
  private readonly makeRemote?: (token: (force?: boolean) => Promise<string>) => Remote

  constructor(store: Store, files: FileStore, mirrorOriginals = Capacitor.isNativePlatform(), makeRemote?: (token: (force?: boolean) => Promise<string>) => Remote) {
    this.store = store
    this.files = files
    this.mirrorOriginals = mirrorOriginals
    this.makeRemote = makeRemote
  }

  /** Lee el estado guardado y, si la página vuelve de Google, termina la conexión. */
  async init(): Promise<void> {
    const backend = (await this.store.getMeta(META_SYNC_BACKEND)) as Backend | null
    const errorText = await this.store.getMeta(META_SYNC_ERROR)
    const peersText = await this.store.getMeta(META_SYNC_PEERS)
    this.set({
      peers: peersText ? (JSON.parse(peersText) as SyncStatus['peers']) : {},
      unsent: backend ? await this.hasUnsent() : false,
      backend,
      account: await this.store.getMeta(META_SYNC_ACCOUNT),
      lastAt: await this.store.getMeta(META_SYNC_LAST),
      error: errorText ? (JSON.parse(errorText) as SyncStatus['error']) : null,
    })
    if (backend && !googleAvailable() && !Capacitor.isNativePlatform()) this.set({ error: { code: 'sin-configurar', message: NOT_CONFIGURED } })
    if (Capacitor.isNativePlatform()) return
    // El token de renovación de antes (2.16 y anteriores, con secreto): no se usa más y se olvida (D106).
    if (await this.store.getMeta(META_SYNC_REFRESH)) await this.store.setMeta(META_SYNC_REFRESH, null)
    try {
      const done = completeWebLogin()
      if (!done) {
        // Al abrir: si el permiso ha caducado o le queda poco, se pide otro sin preguntar (D112).
        await this.renewSilently()
        return
      }
      this.webTokens = done.tokens
      if (done.silent && this.status.backend) {
        // Renovado sin preguntar: sigue todo como estaba.
        await this.store.setMeta(META_SYNC_ERROR, null)
        this.set({ error: null })
        return
      }
      // Con «Conectar con otra cuenta» puede ser otra: manda la que Google acaba de dar.
      await this.finishConnect(syncBackend(), (await accountEmail(done.tokens.accessToken)) ?? this.status.account)
    } catch (e) {
      await this.fail(e)
    }
  }

  /** El permiso de la web aún vale (en memoria o guardado en este navegador). */
  private webToken(): WebTokens | null {
    if (this.webTokens && this.webTokens.expiresAt > Date.now()) return this.webTokens
    this.webTokens = savedWebToken()
    return this.webTokens
  }

  /**
   * En la web, con la carpeta conectada y el permiso caducado o a punto (menos de 10 min): va a Google a por otro
   * sin preguntar (`prompt=none`) y vuelve. Como mucho una vez cada 10 min, a la vista, con conexión y con la
   * página tranquila; lo escrito queda guardado antes de salir. Si la página no está tranquila (una hoja abierta,
   * el cursor en un campo), lo deja pendiente y lo hace en cuanto lo esté (D112). Devuelve si ha salido de la página.
   */
  private async renewSilently(): Promise<boolean> {
    const current = Capacitor.isNativePlatform() || !this.status.backend ? null : this.webToken()
    if (Capacitor.isNativePlatform() || !this.status.backend || (current && current.expiresAt - Date.now() > RENEW_BEFORE_MS) || this.status.error?.code === 'auth' || !googleAvailable()) {
      this.renewWanted = false
      return false
    }
    // Ya se intentó hace poco: queda pendiente para cuando pasen los 10 min.
    if (silentTried()) return this.wantRenew(false)
    const may = () => document.visibilityState === 'visible' && navigator.onLine && pageIsQuiet(location.hash)
    if (!may()) return this.wantRenew(false)
    await this.running?.catch(() => undefined)
    // Mientras terminaba la vuelta pueden haber abierto algo: se vuelve a mirar justo antes de salir.
    if (!may() || silentTried()) return this.wantRenew(false)
    await this.store.db.flush?.()
    // Y otra vez tras guardar: en ese rato puede haber empezado una vuelta o haberse abierto algo.
    if (!may() || silentTried() || this.running) return this.wantRenew(false)
    this.renewWanted = false
    startWebLogin({ silent: true, loginHint: this.status.account })
    return true
  }

  /** Queda una renovación por hacer: se mira cada 2 s si la página está tranquila (y han pasado los 10 min). */
  private wantRenew<T>(value: T): T {
    this.renewWanted = true
    if (this.quietTimer === undefined && this.stopAuto) {
      const tick = () => {
        this.quietTimer = undefined
        if (!this.renewWanted || !this.stopAuto) return
        void this.renewSilently()
          .catch(() => false)
          .then((left) => {
            if (!left && this.renewWanted && this.stopAuto && this.quietTimer === undefined) this.quietTimer = setTimeout(tick, QUIET_MS)
          })
      }
      this.quietTimer = setTimeout(tick, QUIET_MS)
    }
    return value
  }

  /**
   * El permiso de la web ha caducado y Google aún no ha dicho que no: la app todavía puede renovarlo sola, así que no
   * es un aviso, sino algo que falta enviar (D112). Si Google ya dijo que no (`caducado` tras la vuelta sin preguntar)
   * o lo han retirado (`auth`), sí hay que avisar.
   */
  private mayRenewLater(): boolean {
    return !Capacitor.isNativePlatform() && !!this.status.backend && googleAvailable() && this.status.error?.code !== 'auth' && this.status.error?.code !== 'caducado'
  }

  getStatus(): SyncStatus {
    return this.status
  }

  subscribe(fn: (s: SyncStatus) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private set(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch }
    for (const l of this.listeners) l(this.status)
  }

  /**
   * Conecta este móvil con la carpeta. En la web navega a Google y vuelve (la conexión se termina en
   * `init`). La frase de paso tiene que estar ya guardada.
   */
  async connect(): Promise<void> {
    const backend = syncBackend()
    this.set({ error: null })
    if (backend === 'dev' && Capacitor.isNativePlatform()) return this.finishConnect('dev', null)
    if (Capacitor.isNativePlatform()) {
      try {
        const token = await nativeAccessToken(false, true)
        return await this.finishConnect('google', await accountEmail(token))
      } catch (e) {
        await this.fail(e)
        throw e
      }
    }
    if (!googleAvailable()) {
      const e = new RemoteError('sin-configurar', NOT_CONFIGURED)
      await this.fail(e)
      throw e
    }
    // Volver a conectar: con la cuenta de antes, Google no pregunta cuál. Sin guardar lo escrito, no se sale.
    try {
      await this.store.db.flush?.()
    } catch (e) {
      await this.fail(e)
      throw e
    }
    startWebLogin({ loginHint: this.status.account })
  }

  /**
   * La carpeta de siempre no está (se borró o es otra cuenta, `carpeta`): empezar una nueva desde este móvil,
   * con todo lo que tiene. Nada local se toca; solo se vuelve a subir entero.
   */
  async recreateFolder(): Promise<void> {
    await this.running?.catch(() => undefined)
    await this.store.setMeta(META_SYNC_PUSHED, null)
    await this.store.setMeta(META_SYNC_LAST, null)
    await this.store.setMeta(META_SYNC_ERROR, null)
    await this.store.setMeta(META_SYNC_FOLDER, null)
    this.remoteCache = null
    this.folder = null
    this.peekCursor = null
    this.recreating = true
    this.set({ error: null, lastAt: null, unsent: true })
    void this.sync()
  }

  private async finishConnect(backend: Backend, account: string | null) {
    await this.store.setMeta(META_SYNC_BACKEND, backend)
    await this.store.setMeta(META_SYNC_ACCOUNT, account)
    this.remoteCache = null
    this.folder = null
    this.peekCursor = null
    this.set({ backend, account, error: null, unsent: await this.hasUnsent() })
    this.store.emit(['child'])
    void this.sync()
  }

  /** Deja de sincronizar. Los datos de este móvil no se tocan, tampoco la carpeta de Drive. */
  async disconnect(): Promise<void> {
    // La escucha automática sigue: sin conexión no hace nada, y si se vuelve a conectar ya está.
    clearTimeout(this.timer)
    await this.running?.catch(() => undefined)
    for (const k of [META_SYNC_BACKEND, META_SYNC_ACCOUNT, META_SYNC_REFRESH, META_SYNC_LAST, META_SYNC_ERROR, META_SYNC_PUSHED, META_SYNC_APPLIED, META_SYNC_APPLIED_BG, META_SYNC_PEERS, META_SYNC_FOLDER, META_SYNC_CURSOR, META_SYNC_SNAPSHOTS, META_SYNC_COMPACT]) await this.store.setMeta(k, null)
    forgetNativeToken()
    forgetWebToken()
    this.webTokens = null
    this.remoteCache = null
    this.folder = null
    this.peekCursor = null
    this.set({ backend: null, account: null, lastAt: null, error: null, last: null, progress: null, unsent: false, checking: false, peers: {} })
    this.store.emit(['child'])
  }

  /**
   * El permiso para Drive. En la web nunca sale de la página a mitad de una vuelta: si ha caducado, la vuelta
   * para con `caducado` (lo pendiente sigue en el móvil y sube al renovar); si Drive rechaza uno que aún
   * valía, lo han retirado (`auth`).
   */
  private async token(force = false): Promise<string> {
    if (Capacitor.isNativePlatform()) return nativeAccessToken(force)
    const current = this.webToken()
    if (current && !force) return current.accessToken
    this.webTokens = null
    forgetWebToken(current?.accessToken)
    // Retirado (o ya lo estaba): sigue diciendo eso, no «caducado», hasta que se vuelva a conectar.
    if (current || this.status.error?.code === 'auth') throw new RemoteError('auth', 'Google pide volver a conectar la cuenta')
    throw new RemoteError('caducado', 'Hay que volver a conectar con Google')
  }

  private remote(): Remote | null {
    if (!this.status.backend) return null
    const web = !Capacitor.isNativePlatform()
    this.remoteCache ??= this.makeRemote
      ? this.makeRemote((force) => this.token(force))
      : this.status.backend === 'dev'
        ? devRemote('/__fakedrive', web ? (force) => this.token(force) : undefined)
        : googleDriveRemote((force) => this.token(force), this.status.account ?? 'Google Drive', () => this.mayCreateRoot)
    return this.remoteCache
  }

  /** Una vuelta de sincronización. Si ya hay una en marcha, se encadena otra al terminar. */
  sync(): Promise<SyncResult | null> {
    if (this.running) {
      this.again = true
      return this.running
    }
    clearTimeout(this.timer)
    this.lastRun = Date.now()
    this.running = this.run().finally(() => {
      this.mayCreateRoot = false
      this.running = null
      if (this.again) {
        this.again = false
        this.schedule(1000)
      }
    })
    return this.running
  }

  private async run(): Promise<SyncResult | null> {
    const remote = this.remote()
    if (!remote) return null
    const passphrase = await this.store.getMeta(META_PASSPHRASE)
    if (!passphrase) {
      this.set({ checking: false })
      await this.fail(Object.assign(new Error('Falta la frase de paso de la familia en este móvil'), { code: 'frase' }))
      return null
    }
    this.set({ running: true, progress: null })
    try {
      // Un móvil que ya sincronizaba no empieza una carpeta nueva y a medias si la de siempre no está
      // (borrada, en la papelera, u otra cuenta de Google): para y lo dice (020).
      // Tampoco un móvil sin cuaderno que entra a traerlo (con otra cuenta crearía una carpeta vacía), ni uno que ya
      // sincronizó y vuelve a conectar (con la cuenta equivocada empezaría otra): solo «Crear la carpeta de nuevo».
      const joining = !this.status.lastAt && !(await this.hasNotebook())
      const syncedBefore = Number((await this.store.getMeta(META_SYNC_SEQ)) ?? 0) > 0
      const guarded = !this.recreating && (!!this.status.lastAt || joining || syncedBefore)
      this.mayCreateRoot = !guarded
      if (guarded) {
        const root = await remote.rootState()
        // La ficha guardada era de esa carpeta: si vuelve a haber una (sacada de la papelera o creada de nuevo
        // desde el otro móvil), se lee otra vez, que puede llevar otra sal.
        if (root !== 'ok') this.folder = null
        if (root === 'papelera') throw new RemoteError('papelera', 'La carpeta del cuaderno está en la papelera de Drive')
        if (root === 'falta') throw new RemoteError('carpeta', 'En esta cuenta de Google no está la carpeta del cuaderno')
      }
      const cutoff = this.mirrorOriginals ? keepCutoff(Number((await this.store.getMeta(META_KEEP_MONTHS)) ?? 0) || null) : null
      const keepOriginal = !this.mirrorOriginals ? false : cutoff ? (f: FileMeta) => fileDate(f) >= cutoff : true
      const result = await syncOnce({
        store: this.store,
        files: this.files,
        remote,
        passphrase,
        keepOriginal,
        freeSpace: !!cutoff,
        app: __APP_VERSION__,
        author: (await this.store.getMeta(META_AUTHOR)) ?? undefined,
        folder: this.folder?.passphrase === passphrase ? this.folder.info : undefined,
        onProgress: (progress) => this.set({ progress }),
      })
      this.folder = { passphrase, info: result.folder }
      this.recreating = false
      // Una carpeta distinta de la de antes (creada de nuevo desde el otro móvil): todo lo de este vuelve a subir.
      const currentFolder = folderId(result.folder)
      const knownFolder = await this.store.getMeta(META_SYNC_FOLDER)
      if (knownFolder !== currentFolder) {
        await this.store.setMeta(META_SYNC_FOLDER, currentFolder)
        if (knownFolder) await this.store.setMeta(META_SYNC_PUSHED, null)
      }
      for (const n of result.created) this.ownNames.add(n)
      const peers = { ...this.status.peers, ...result.peers }
      if (Object.keys(result.peers).length) await this.store.setMeta(META_SYNC_PEERS, JSON.stringify(peers))
      // Lo apuntado mientras se sincronizaba no ha entrado en esta vuelta: va en otra enseguida (D65), y
      // sin esperar si ya se ha salido de la app.
      const unsent = await this.hasUnsent()
      if (unsent) this.schedule(document.visibilityState === 'visible' ? AFTER_CHANGE_MS : 0)
      const now = new Date().toISOString()
      const first = !this.status.lastAt
      await this.store.setMeta(META_SYNC_LAST, now)
      await this.store.setMeta(META_SYNC_ERROR, null)
      // La primera vez, Hoy deja de pedir la primera copia (la carpeta ya lo es). Estos avisos, con
      // `running` aún activo, para que no programen otra vuelta.
      if (first) this.store.emit(['child'])
      if (result.downloaded || result.freed) this.store.emit(['file'])
      this.set({ running: false, checking: false, progress: null, lastAt: now, error: null, last: result, peers, unsent: unsent || result.pending > 0 })
      // Algún archivo no ha subido o bajado (D112): otra vuelta dentro de un rato, cada vez más espaciada, y
      // solo unas cuantas (un vídeo que falla siempre no se sube entero cada 5 min para siempre: vuelve a
      // intentarse al volver a la app, con la red o con el próximo cambio). Si ya va otra por lo apuntado
      // mientras tanto, esa no se retrasa: reintentará lo pendiente.
      this.failures = 0
      this.onlyFilesLeft = result.pending > 0 && !unsent
      if (result.pending > 0) {
        if (unsent) this.pendingTries++
        else this.retryLater(true)
      } else this.pendingTries = 0
      return result
    } catch (e) {
      console.error(e)
      this.set({ running: false, checking: false, progress: null, unsent: await this.hasUnsent().catch(() => this.status.unsent) })
      // El permiso de la web caducó en uso y aún se puede renovar solo: sin aviso; lo pendiente sube al renovarlo.
      if (errorOf(e).code === 'caducado' && this.mayRenewLater()) {
        void this.renewSilently()
        return null
      }
      await this.fail(e)
      if (RECOVERABLE.includes(errorOf(e).code)) this.retryLater()
      return null
    }
  }

  /**
   * Programa el siguiente reintento (D112): 5 s, 15 s, 1 min y después cada 5 min, solo con la app a la vista.
   * `pendingOnly` (la vuelta fue bien, pero quedan archivos): como mucho `PENDING_RETRIES` seguidos.
   */
  private retryLater(pendingOnly = false) {
    const n = pendingOnly ? ++this.pendingTries : ++this.failures
    if (!this.stopAuto) return
    if (pendingOnly && n > PENDING_RETRIES) return
    if (document.visibilityState !== 'visible' || !navigator.onLine) {
      this.retryDue = true
      return
    }
    this.schedule(RETRY_MS[Math.min(n, RETRY_MS.length) - 1], true)
  }

  private async fail(e: unknown) {
    const code = (e as { code?: string })?.code === 'frase' ? { code: 'frase' as const, message: String((e as Error).message) } : errorOf(e)
    this.set({ error: code })
    // Sin conexión no es un error que haya que recordar: se reintenta la próxima vez.
    if (code.code !== 'red') await this.store.setMeta(META_SYNC_ERROR, JSON.stringify(code)).catch(() => undefined)
  }

  /** Si en este móvil ya hay un cuaderno (algún niño): uno que se acaba de instalar viene a traerlo. */
  private async hasNotebook(): Promise<boolean> {
    return (await this.store.list({ types: ['child'] })).length > 0
  }

  /** Si este móvil puede crear la carpeta del cuaderno: solo dentro de una vuelta, con cuaderno y sin haber sincronizado. */
  private mayCreateRoot = false
  /** «Crear la carpeta de nuevo» pedido y aún sin una vuelta que haya terminado bien. */
  private recreating = false

  /** Si hay registros o archivos de este móvil posteriores a lo último que subió. */
  private async hasUnsent(): Promise<boolean> {
    const since = (await this.store.getMeta(META_SYNC_PUSHED)) ?? ''
    const rows = await this.store.db.query<{ n: number }>('SELECT EXISTS (SELECT 1 FROM records WHERE hlc > ?) OR EXISTS (SELECT 1 FROM files WHERE hlc > ?) AS n', [since, since])
    return !!rows[0]?.n
  }

  /** La vuelta siguiente dentro de `ms`. `retry`: si para entonces la app está oculta, se deja para cuando vuelva. */
  private schedule(ms: number, retry = false) {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      if (retry && document.visibilityState !== 'visible') {
        this.retryDue = true
        return
      }
      this.retryDue = false
      void this.sync()
    }, ms)
  }

  /** Sincroniza al abrir la app, al volver a ella y un rato después de cada cambio. */
  start(): void {
    if (this.stopAuto) return
    const unsub = this.store.subscribe(() => {
      // Los cambios que trae la propia sincronización no cuentan (lo apuntado mientras tanto se mira al
      // terminar la vuelta).
      if (this.status.backend && !this.status.running) {
        this.onlyFilesLeft = false
        if (!this.status.unsent) this.set({ unsent: true })
        this.schedule(AFTER_CHANGE_MS)
      }
    })
    const onVisible = () => {
      if (document.visibilityState !== 'visible') {
        // Al salir de la app, lo pendiente se sube ya: con la app en segundo plano, el temporizador
        // puede no llegar a saltar y el otro móvil no lo vería hasta volver a abrirla (D65). Si solo faltan archivos
        // (un vídeo que no acaba de subir), no: se intentan con la app a la vista (D112).
        if (this.status.backend && this.status.unsent && !this.onlyFilesLeft && !this.running) void this.sync()
        // Si hay una vuelta en marcha, al terminar mira si queda algo y lo sube sin esperar.
        return
      }
      // Al volver a la app con el permiso de la web caducado o a punto de caducar, primero se renueva (sale a Google y
      // vuelve). Si no se puede salir ahora, la vuelta va igual: lo que no suba, sube al renovarlo.
      const token = this.status.backend && !Capacitor.isNativePlatform() ? this.webToken() : undefined
      if (token === null || (token && token.expiresAt - Date.now() <= RENEW_BEFORE_MS)) {
        void this.renewSilently()
          .catch(() => false)
          .then((left) => {
            if (!left) this.schedule(500)
          })
        return
      }
      // Al volver a la app, una vuelta; pero no si se acaba de hacer (al cambiar rápido de app), salvo que quede algo
      // por enviar o la última haya fallado (D112).
      if (this.status.backend && (Date.now() - this.lastRun > 5_000 || this.status.unsent || this.retryDue || this.failures > 0)) {
        this.set({ checking: true })
        this.schedule(500)
      }
      if (this.peekTimer === undefined) this.schedulePeek()
    }
    // Vuelve la conexión: lo pendiente, ya (D112). Con la app oculta, al volver a ella.
    const onOnline = () => {
      if (!this.status.backend || !(this.status.unsent || this.failures > 0 || this.retryDue)) return
      if (document.visibilityState !== 'visible') {
        this.retryDue = true
        return
      }
      this.retryDue = false
      void this.sync()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    this.stopAuto = () => {
      unsub()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      clearTimeout(this.timer)
      clearTimeout(this.peekTimer)
      clearTimeout(this.quietTimer)
      this.peekTimer = undefined
      this.quietTimer = undefined
    }
    if (this.status.backend) {
      this.set({ checking: true })
      this.schedule(AT_START_MS)
    }
    this.schedulePeek()
  }

  /**
   * Con la app abierta y a la vista, cada pocos segundos una petición pequeña a la carpeta: si el otro
   * móvil ha subido algo, se sincroniza enseguida (D41). Sin servidor propio: el otro móvil no avisa,
   * se le pregunta a Drive. Con la app en segundo plano no se mira.
   */
  private schedulePeek() {
    clearTimeout(this.peekTimer)
    this.peekTimer = undefined
    if (!this.stopAuto) return
    this.peekTimer = setTimeout(() => {
      this.peekTimer = undefined
      void this.peek().finally(() => this.schedulePeek())
    }, PEEK_MS)
  }

  private async peek(): Promise<void> {
    if (document.visibilityState !== 'visible' || !this.status.backend || this.running) return
    // Con un error que necesita a la familia (permiso, frase…), no se insiste cada 10 segundos.
    if (this.status.error && this.status.error.code !== 'red') return
    const remote = this.remote()
    if (!remote) return
    try {
      const { cursor, names } = await remote.peek(this.peekCursor)
      const first = this.peekCursor === null
      this.peekCursor = cursor
      const fromOther = names.filter((n) => !this.ownNames.has(n) && !n.startsWith(`${this.store.device}-`) && !n.startsWith(`${backgroundDevice(this.store.device)}-`))
      if (!first && fromOther.length) void this.sync()
    } catch (e) {
      // El permiso de la web caducó con la app a la vista y sin apuntar nada: se renueva solo (D112), si se puede.
      if (errorOf(e).code === 'caducado' && this.mayRenewLater()) void this.renewSilently()
      // Sin conexión: se vuelve a mirar en el siguiente turno.
      console.warn(e)
    }
  }

  stop(): void {
    this.stopAuto?.()
    this.stopAuto = null
  }

  /** Para y espera a la vuelta en marcha: después se puede cerrar la base de datos. */
  async settle(): Promise<void> {
    this.stop()
    await this.running?.catch(() => undefined)
    // Lo que esa vuelta haya dejado programado, salvo que entretanto se haya vuelto a este cuaderno.
    if (!this.stopAuto) clearTimeout(this.timer)
  }

  /** Los nombres de lo que hay en la carpeta de archivos (para saber qué se puede traer). */
  async remoteNames(): Promise<Set<string>> {
    const remote = this.remote()
    if (!remote) return new Set()
    return new Set((await remote.list('archivos')).map((f) => f.name))
  }

  /** Lee un archivo de la carpeta sin guardarlo en el móvil (para una copia completa, D40). */
  async readRemote(meta: Pick<FileMeta, 'id' | 'ext'>, thumb: boolean): Promise<Uint8Array> {
    const remote = this.remote()
    const passphrase = await this.store.getMeta(META_PASSPHRASE)
    if (!remote || !passphrase) throw new RemoteError('auth', 'La sincronización no está conectada')
    const file = await remote.find('archivos', thumb ? remoteThumbName(meta.id) : remoteMediaName(meta))
    if (!file) throw new RemoteError('otro', 'El archivo no está en Drive')
    return decryptBytes(await remote.get('archivos', file), passphrase)
  }

  /** Trae de la carpeta un archivo que no está en este móvil (el iPhone baja los originales al abrirlos). */
  async fetchFile(meta: Pick<FileMeta, 'id' | 'ext'>, thumb: boolean): Promise<boolean> {
    const remote = this.remote()
    const passphrase = await this.store.getMeta(META_PASSPHRASE)
    if (!remote || !passphrase) return false
    try {
      return await fetchRemoteFile(remote, passphrase, this.files, meta, thumb)
    } catch (e) {
      console.error(e)
      return false
    }
  }
}

const MEDIA = /^media\/([0-9a-f-]{36})\.([a-z0-9]{1,8})$/
const THUMB = /^thumbs\/([0-9a-f-]{36})\.jpg$/

/**
 * Archivos con respaldo en la carpeta: si una foto no está en este móvil (en el iPhone, los originales),
 * se trae al abrirla. `exists` sigue diciendo solo lo que hay aquí.
 */
export function withRemoteFiles<F extends FileStore>(files: F, sync: () => SyncService | null): F {
  const pending = new Map<string, Promise<boolean>>()
  async function ensure(path: string) {
    const s = sync()
    if (!s?.getStatus().backend || (await files.exists(path))) return
    const m = MEDIA.exec(path)
    const t = THUMB.exec(path)
    if (!m && !t) return
    let p = pending.get(path)
    if (!p) {
      p = s.fetchFile(m ? { id: m[1], ext: m[2] } : { id: t![1], ext: 'jpg' }, !!t).finally(() => pending.delete(path))
      pending.set(path, p)
    }
    await p
  }
  return Object.assign(Object.create(files) as F, {
    async readBytes(path: string) {
      await ensure(path)
      return files.readBytes(path)
    },
    async url(path: string, mime: string) {
      await ensure(path)
      const m = MEDIA.exec(path)
      if (m && !(await files.exists(path))) {
        // Sin conexión, o mientras el original aún no ha subido desde el otro móvil (D112), una foto se ve con su
        // miniatura. Va marcada para que no se guarde como la grande: al volver a abrirla, ya con el original, se ve
        // la de verdad. Un vídeo o un documento no tienen con qué sustituirse: se dice que aún no está.
        if (mime.startsWith('image/') && (await files.exists(`thumbs/${m[1]}.jpg`))) return `${await files.url(`thumbs/${m[1]}.jpg`, 'image/jpeg')}${THUMB_STANDIN}`
        if (!mime.startsWith('image/')) throw new NotHereYet()
      }
      return files.url(path, mime)
    },
    // Compartir, el archivo ZIP o aligerar un vídeo leen el archivo desde Android: tiene que estar aquí.
    async nativeUri(path: string) {
      await ensure(path)
      return files.nativeUri(path)
    },
  })
}

/**
 * Origen de una copia completa con la sincronización conectada (D40): lo que está en este móvil se lee
 * de aquí y lo que solo está en Drive se trae y se descifra, sin guardarlo en el móvil. Si falta algo y no hay
 * conexión, falla: nunca una copia incompleta sin decirlo.
 */
export function backupSource(files: FileStore, sync: SyncService): FileStore {
  // La lista de la carpeta, solo si falta algo aquí: con todo en el móvil, la copia se hace también sin conexión.
  let names: Promise<Set<string>> | undefined
  const remoteOf = (path: string) => {
    const m = MEDIA.exec(path)
    const t = THUMB.exec(path)
    if (m) return { meta: { id: m[1], ext: m[2] }, thumb: false, name: remoteMediaName({ id: m[1], ext: m[2] }) }
    if (t) return { meta: { id: t[1], ext: 'jpg' }, thumb: true, name: remoteThumbName(t[1]) }
    return null
  }
  return Object.assign(Object.create(files) as FileStore, {
    async exists(path: string) {
      if (await files.exists(path)) return true
      const r = remoteOf(path)
      return !!r && (await (names ??= sync.remoteNames())).has(r.name)
    },
    async readBytes(path: string) {
      if (await files.exists(path)) return files.readBytes(path)
      const r = remoteOf(path)
      if (!r) throw new Error('No existe')
      return sync.readRemote(r.meta, r.thumb)
    },
  })
}
