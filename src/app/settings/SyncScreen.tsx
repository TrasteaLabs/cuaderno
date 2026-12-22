import type { IconName } from '../../ui/icons/names'
import { Icon } from '../../ui/icons/Icon'
import { Capacitor } from '@capacitor/core'
import { useEffect, useState } from 'react'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { Screen, Section } from '../../ui/Screen'
import { Fold, Folds, TextField } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { AuthorPicker } from '../memories/memoryFields'
import { useAuthor } from '../memories/parts'
import { META_PASSPHRASE } from '../../store/backup/backup'
import { formatShortDate, toIsoDate, toIsoTime } from '../../domain/dates'
import { googleAvailable, NOT_CONFIGURED, syncBackend } from '../../sync/auth'
import { META_KEEP_MONTHS, type SyncService, type SyncStatus } from '../../sync/service'
import { to } from '../../domain/paths'
import './settings.css'

/** Estado de la sincronización, en vivo. */
export function useSyncStatus(): SyncStatus | null {
  const { sync } = useServices()
  const [status, setStatus] = useState<SyncStatus | null>(sync?.getStatus() ?? null)
  useEffect(() => {
    if (!sync) return
    setStatus(sync.getStatus())
    return sync.subscribe(setStatus)
  }, [sync])
  return status
}

/** «hace un momento», «hace 5 min», «hace 2 h» o «el 17 oct, 10:30». */
export function sinceText(iso: string, now = new Date()): string {
  const d = new Date(iso)
  const min = Math.round((now.getTime() - d.getTime()) / 60_000)
  if (min < 1) return 'hace un momento'
  if (min < 60) return `hace ${min} min`
  if (min < 12 * 60) return `hace ${Math.round(min / 60)} h`
  return `el ${formatShortDate(toIsoDate(d))}, ${toIsoTime(d)}`
}

/** Una línea para Ajustes. */
export function syncSummary(s: SyncStatus | null): string {
  if (!s?.backend) return 'Sin conectar. Cada móvil guarda lo suyo.'
  if (s.running) return 'Sincronizando…'
  if (needsReconnect(s)) return 'Hay que volver a conectar'
  if (s.error && s.error.code !== 'red') return 'Hay que revisarla'
  return syncTitle(s)
}

/** El estado sin fallo que arreglar, como en Hoy: ni «Al día» sin red ni con algo por enviar. */
export function syncTitle(s: SyncStatus): string {
  if (s.error) return syncProblem(s.error).title
  if (s.unsent) return 'Queda algo por enviar'
  return s.lastAt ? `Al día · ${sinceText(s.lastAt)}` : 'Conectada'
}

/** El estado de la sincronización en Hoy (D65, D112). */
export interface SyncBadgeInfo {
  tone: 'ok' | 'busy' | 'warn'
  icon: IconName
  /** El estado dicho entero, para el lector de pantalla. */
  label: string
  /** Solo cuando la familia tiene algo que saber o hacer; si no, basta el icono. */
  text: string | null
}

/**
 * El estado para Hoy (D65, D112): si este móvil está al día con la carpeta y si le queda algo por enviar. Mientras
 * todo va bien o está trabajando, solo un icono; con texto, solo lo que la familia tiene que saber o hacer. Lo que
 * el otro móvil aún no ha subido no se puede saber desde aquí: por eso Sincronización dice cuándo llegó lo último
 * suyo. Sin conexión se sigue diciendo mientras reintenta, para que el aviso no vaya y venga.
 */
export function syncBadge(s: SyncStatus | null): SyncBadgeInfo | null {
  if (!s?.backend) return null
  if (needsReconnect(s)) return { tone: 'warn', icon: 'error', label: 'Volver a conectar', text: 'Volver a conectar' }
  if (s.error && s.error.code !== 'red') return { tone: 'warn', icon: 'error', label: 'Revisar sincronización', text: 'Revisar sincronización' }
  if (s.error) return { tone: 'warn', icon: 'cloud_off', label: 'Sin conexión, lo apuntado se guarda aquí', text: 'Sin conexión · lo apuntado se guarda aquí' }
  if (s.running || s.checking) return { tone: 'busy', icon: 'sync', label: 'Poniéndose al día', text: null }
  if (s.unsent) return { tone: 'busy', icon: 'cloud_upload', label: 'Enviando lo de este móvil', text: null }
  return AL_DIA
}

export const AL_DIA: SyncBadgeInfo = { tone: 'ok', icon: 'cloud_done', label: 'Al día', text: null }

/** De quién es lo último que ha llegado del otro móvil, y cuándo lo subió (D65). */
function peersText(peers: SyncStatus['peers']): string | null {
  const last = Object.values(peers).sort((a, b) => b.at.localeCompare(a.at))[0]
  if (!last) return null
  return `lo último ${last.author ? `de ${last.author}` : 'del otro móvil'}, ${sinceText(last.at)}`
}

/** La línea bajo el estado (013): qué falta enviar y cuándo llegó lo último del otro móvil. */
export function sentText(status: Pick<SyncStatus, 'unsent' | 'peers'>): string {
  const peers = peersText(status.peers)
  return `${status.unsent ? 'Falta enviar lo de este móvil' : 'Todo enviado'}${peers ? ` · ${peers}` : ''}`
}

/** Bajo el fallo, una frase que dice qué hacer (013): lo que ha pasado ya lo dice el título. */
export const ERROR_HELP: Record<string, string> = {
  auth: 'Volved a conectar la misma cuenta del otro móvil: no se pierde nada.',
  caducado: 'Google ha pedido volver a entrar; lo apuntado sigue aquí y se enviará después.',
  carpeta: 'Entrad con la cuenta de Google del otro móvil.',
  papelera: 'Sacadla de la papelera de Drive e intentadlo de nuevo.',
  'sin-configurar': 'Lo apuntado sigue en este móvil, pero esta versión no puede sincronizar.',
  clave: 'Poned en Copia de seguridad la frase de paso del otro móvil.',
  frase: 'Poned la frase de paso de la familia en Copia de seguridad.',
  version: 'Actualizad Cuaderno en este móvil y se pondrá al día sola.',
  lleno: 'Liberad espacio en Google Drive y se reanudará sola.',
  red: 'Lo apuntado se queda aquí y se enviará solo cuando vuelva la red.',
  otro: 'Se reintentará sola; si sigue, desconectad y volved a conectar.',
}

/** Las salidas de un fallo (020); la primera va como botón principal. */
export type SyncExit = 'reconectar' | 'otra-cuenta' | 'recrear' | 'frase' | 'reintentar'

export const EXIT_LABEL: Record<SyncExit, string> = {
  reconectar: 'Volver a conectar',
  'otra-cuenta': 'Conectar con otra cuenta',
  recrear: 'Crear la carpeta de nuevo',
  frase: 'Poner la frase de paso',
  reintentar: 'Intentar de nuevo',
}

const ERROR_EXITS: Record<string, SyncExit[]> = {
  auth: ['reconectar'],
  caducado: ['reconectar'],
  carpeta: ['otra-cuenta', 'recrear'],
  papelera: ['reintentar', 'recrear'],
  'sin-configurar': [],
  clave: ['frase'],
  frase: ['frase'],
  version: [],
  lleno: ['reintentar'],
  red: ['reintentar'],
  otro: ['reintentar'],
}

/** El título en palabras llanas; los demás (permiso cancelado, frase, versión…) llevan ya el suyo. */
const ERROR_TITLE: Record<string, string> = {
  caducado: 'Hay que volver a conectar con Google',
  carpeta: 'En esta cuenta de Google no está la carpeta del cuaderno',
  papelera: 'La carpeta del cuaderno está en la papelera de Drive',
  lleno: 'Google Drive está lleno',
  red: 'Sin conexión',
  'sin-configurar': NOT_CONFIGURED,
}

/** Un fallo de la sincronización para enseñarlo (020): qué pasa, qué hacer y sus salidas. Nunca borra nada. */
export function syncProblem(err: NonNullable<SyncStatus['error']>): { title: string; help: string; exits: SyncExit[] } {
  return { title: ERROR_TITLE[err.code] ?? err.message, help: ERROR_HELP[err.code] ?? ERROR_HELP.otro, exits: ERROR_EXITS[err.code] ?? ERROR_EXITS.otro }
}

/** Fallos que se arreglan volviendo a conectar la cuenta de Google. */
const needsReconnect = (s: SyncStatus | null) => s?.error?.code === 'auth' || s?.error?.code === 'caducado'

/** Ajustes → Sincronización (D39): los dos móviles al día a través de una carpeta cifrada en Drive. */
export function SyncScreen() {
  const { sync } = useServices()
  const status = useSyncStatus()
  // Sin servicio (el cuaderno de prueba) o mientras llega su estado, la pantalla no sale en blanco: su título, la
  // flecha para volver y, si no hay servicio, por qué.
  return (
    <Screen title="">
      <h1 className="page-title">Sincronización</h1>
      {!sync ? (
        <p className="page-subtitle">El cuaderno de prueba no se sincroniza: para conectar Drive, volved al real.</p>
      ) : !status ? null : status.backend ? (
        <Connected sync={sync} status={status} />
      ) : (
        <ConnectForm sync={sync} status={status} />
      )}
    </Screen>
  )
}

function Connected({ sync, status }: { sync: SyncService; status: SyncStatus }) {
  const nav = useNav()
  const { confirm, toast } = useFeedback()
  const native = Capacitor.isNativePlatform()
  // Con «Qué se guarda en el móvil» en algo que no es «Todo» (D40), lo antiguo está solo en Drive.
  const { data: months } = useLive(({ store }) => store.getMeta(META_KEEP_MONTHS), [], ['child', 'file'])
  const err = status.error
  const problem = err && err.code !== 'red' ? syncProblem(err) : null

  async function disconnect() {
    const ok = await confirm({
      title: '¿Dejar de sincronizar este móvil?',
      text: 'No se borra nada.',
      confirm: 'Dejar de sincronizar',
      danger: true,
    })
    if (ok) {
      await sync.disconnect()
      toast('Sincronización desconectada')
    }
  }

  async function exit(e: SyncExit) {
    if (e === 'reconectar') return sync.connect().catch(() => undefined)
    if (e === 'frase') return nav.push(to.backup)
    if (e === 'reintentar') return void sync.sync()
    if (e === 'otra-cuenta') {
      // La frase y quién usa el móvil se quedan: solo hay que elegir la cuenta.
      await sync.disconnect()
      toast('Elegid la cuenta de Google del otro móvil')
      return
    }
    const ok = await confirm({
      title: '¿Crear la carpeta desde este móvil?',
      text: 'La carpeta anterior no se toca.',
      confirm: 'Crear la carpeta',
    })
    if (ok) await sync.recreateFolder()
  }

  return (
    <>
      <Section>
        <div className="backup-card" role={problem ? 'alert' : 'status'}>
          {problem ? <Icon name="error" size="xl" className="backup-card__icon sync-icon--warn" /> : err ? <Icon name="cloud_off" size="xl" className="backup-card__icon" /> : status.unsent ? <Icon name="cloud_upload" size="xl" className="backup-card__icon" /> : <Icon name="cloud_done" size="xl" className="backup-card__icon" />}
          <div>
            <p className="backup-card__title">
              {status.running ? (status.progress?.label ?? 'Sincronizando…') : problem ? problem.title : syncTitle(status)}
            </p>
            {(!status.running || (status.progress && status.progress.total > 0)) && (
              <p className="muted backup-card__text">{status.running ? `${status.progress!.done} de ${status.progress!.total}` : err ? syncProblem(err).help : sentText(status)}</p>
            )}
          </div>
        </div>
        {status.running && status.progress && status.progress.total > 0 && (
          <div className="busy__bar sync-bar">
            <span style={{ transform: `scaleX(${status.progress.done / status.progress.total})` }} />
          </div>
        )}
        {problem && !status.running ? (
          problem.exits.map((e, i) =>
            i === 0 ? (
              <button key={e} className="btn btn--primary btn--block" onClick={() => void exit(e)}>
                {e === 'reconectar' ? <><Icon name="add_to_drive" size="md" /> </> : e === 'reintentar' ? <><Icon name="sync" size="md" /> </> : null}
                {EXIT_LABEL[e]}
              </button>
            ) : (
              <button key={e} className="link-btn" onClick={() => void exit(e)}>
                {EXIT_LABEL[e]}
              </button>
            ),
          )
        ) : (
          <button className="btn btn--secondary btn--block" disabled={status.running} onClick={() => void sync.sync()}>
            <Icon name="sync" size="md" /> {status.running ? 'Sincronizando…' : 'Sincronizar ahora'}
          </button>
        )}
      </Section>

      <Folds>
        <Fold title="Cómo funciona" summary="3 pasos">
          <ol className="sync-facts">
            <li>Se sincroniza con la app abierta.</li>
            <li>
              Va cifrado a la carpeta «Cuaderno» de {status.account ? <strong>{status.account}</strong> : 'vuestro Google Drive'}: Google no puede leerlo.
            </li>
            <li>{native ? (months ? 'Aquí, lo reciente; lo demás, en miniatura.' : 'Aquí, todas las fotos.') : 'Aquí, miniaturas: cada foto llega al abrirla.'}</li>
          </ol>
        </Fold>
        <Fold title="Añadir el otro móvil" summary="3 pasos">
          <ol className="sync-facts">
            <li>En el otro móvil, abrid la app (en Android, tocad «Traerlo de Drive»).</li>
            <li>Poned la frase de paso: está en Ajustes › Copia de seguridad.</li>
            <li>
              Entrad con la misma cuenta de Google{status.account ? <>: <strong>{status.account}</strong></> : ''}.
            </li>
          </ol>
        </Fold>
      </Folds>

      <Section>
        <button className="link-btn link-btn--danger" onClick={() => void disconnect()}>
          <Icon name="cloud_off" size="md" /> Dejar de sincronizar este móvil
        </button>
      </Section>
    </>
  )
}

/**
 * Conectar este móvil (también al empezar en el iPhone, desde la primera pantalla): la frase de paso de
 * la familia, quién lo usa y la cuenta de Google.
 */
export function ConnectForm({ sync, status, firstRun = false }: { sync: SyncService; status: SyncStatus; firstRun?: boolean }) {
  const { store } = useServices()
  const [author, saveAuthor] = useAuthor()
  const [saved, setSaved] = useState<string | null | undefined>(undefined)
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const dev = syncBackend() === 'dev'
  const available = dev || googleAvailable()

  useEffect(() => {
    void store.getMeta(META_PASSPHRASE).then(setSaved)
  }, [store])

  const needsPass = saved === null
  const passOk = !needsPass || pass.length >= 10
  const ok = available && passOk && !!author && !busy

  async function connect() {
    if (!ok) return
    setBusy(true)
    try {
      if (needsPass) await store.setMeta(META_PASSPHRASE, pass)
      await sync.connect()
    } catch {
      // El error se ve en el estado.
    } finally {
      setBusy(false)
    }
  }

  if (saved === undefined) return null
  // Tres pasos numerados (013), una línea cada uno; si este móvil ya tiene la frase, son dos.
  const step = (n: number) => `${needsPass ? n : n - 1}. `
  return (
    <>
      <Section>
        <div className="backup-card">
          <Icon name="sync" size="xl" className="backup-card__icon" />
          <div>
            <p className="backup-card__title">{firstRun ? 'Su cuaderno, también en este móvil' : 'Los dos móviles, al día'}</p>
            <p className="muted backup-card__text">
              Lo apuntado y las fotos, cifrados, en una carpeta «Cuaderno» de vuestro Drive.
            </p>
          </div>
        </div>
        {status.error && <p className="field__error" role="alert">{syncProblem(status.error).title}</p>}
      </Section>

      {needsPass && (
        <Section kicker={`${step(1)}Frase de paso de la familia`}>
          <TextField
            label="Frase de paso"
            type={show ? 'text' : 'password'}
            value={pass}
            onChange={setPass}
            autoComplete="current-password"
            hint={firstRun ? 'La de Ajustes › Copia de seguridad del otro móvil. Mínimo 10 caracteres.' : 'La del otro móvil, o una nueva, de 10 caracteres como mínimo.'}
          />
          <button type="button" className="link-btn" onClick={() => setShow((s) => !s)}>
            {show ? <Icon name="visibility_off" size="sm" /> : <Icon name="visibility" size="sm" />} {show ? 'Ocultar' : 'Mostrar'}
          </button>
        </Section>
      )}

      <Section kicker={`${step(2)}¿Quién usa este móvil?`}>
        <p className="muted" style={{ marginTop: 0 }}>
          Lo que apuntéis aquí lleva su firma.
        </p>
        <AuthorPicker value={author} onChange={(v) => void saveAuthor(v)} />
      </Section>

      <Section kicker={`${step(3)}Vuestra cuenta de Google`}>
        <button className="btn btn--primary btn--block" disabled={!ok} onClick={() => void connect()}>
          <Icon name="add_to_drive" size="md" /> {busy ? 'Conectando…' : dev ? 'Conectar con el Drive de desarrollo' : 'Conectar con Google Drive'}
        </button>
        <p className="field__hint">
          {available ? 'La misma en los dos móviles.' : NOT_CONFIGURED}
        </p>
      </Section>
    </>
  )
}
