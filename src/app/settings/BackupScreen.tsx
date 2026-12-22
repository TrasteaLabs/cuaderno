import { Icon } from '../../ui/icons/Icon'
import { useRef, useState } from 'react'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { tidyFiles } from '../storage/storage'
import { useNav } from '../router'
import { Screen, Section } from '../../ui/Screen'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { createBackup, restoreBackup, type Progress } from '../../store/backup/backup'
import { BackupError, blobSource } from '../../store/backup/crypto'
import { backupFileName, createBackupTarget } from '../../native/backupIo'
import { formatLongDate, formatShortDate, toIsoDate } from '../../domain/dates'
import { plural } from '../../domain/plural'
import { META_LAST_BACKUP, META_PASSPHRASE } from './SettingsScreen'
import { restartCursor } from '../../sync/engine'
import { backupSource } from '../../sync/service'
import { sinceText, useSyncStatus } from './SyncScreen'
import { to } from '../../domain/paths'
import { openPicker } from '../../ui/filePicker'
import './settings.css'

/** Ajustes → Copia de seguridad (U4-03): hacer copia, traer datos de otra, la frase de paso y lo que ocupa. */
export function BackupScreen() {
  const child = useChild()
  const nav = useNav()
  const services = useServices()
  const { store, files } = services
  const { toast, confirm } = useFeedback()
  const { data: meta } = useLive(
    async ({ store }) => ({ pass: await store.getMeta(META_PASSPHRASE), last: await store.getMeta(META_LAST_BACKUP) }),
    [],
    // Lee lo que deja cualquier copia o restauración y solo vive abierta: `'all'` a propósito.
    'all',
  )
  const sync = useSyncStatus()
  const synced = !!sync?.backend
  // Cambiar la frase con la carpeta conectada rompe la sincronización: se ve, y solo si es ella la que falla se puede poner.
  const passLocked = synced && !!meta?.pass && sync.error?.code !== 'clave' && sync.error?.code !== 'frase'
  const [passOpen, setPassOpen] = useState(false)
  const [busy, setBusy] = useState<{ label: string; p?: Progress } | null>(null)
  const [restoreFile, setRestoreFile] = useState<File | null>(null)
  const pickRef = useRef<HTMLInputElement>(null)

  async function doBackup() {
    if (!meta?.pass) return setPassOpen(true)
    setBusy({ label: 'Preparando la copia…' })
    try {
      const name = backupFileName(child.data.name)
      const target = await createBackupTarget(name)
      // Con la sincronización, lo que solo está en Drive se trae para que la copia vaya completa (D40).
      const source = services.sync?.getStatus().backend ? backupSource(files, services.sync) : files
      const res = await createBackup(store, source, meta.pass, target.sink, { app: __APP_VERSION__, onProgress: (p) => setBusy({ label: 'Cifrando fotos y documentos…', p }) })
      setBusy(null)
      // Primero se entrega: si se cancela «Compartir», no hay copia que apuntar.
      await target.deliver()
      await store.setMeta(META_LAST_BACKUP, new Date().toISOString())
      store.emit(['child'])
      toast(`Copia lista: ${plural(res.records, 'registro', 'registros')} y ${plural(res.files, 'archivo', 'archivos')}`)
      // Una copia incompleta no se dice de pasada: hay que leerlo.
      if (res.missing)
        await confirm({
          title: `${res.missing === 1 ? 'Falta 1 archivo que no está' : `Faltan ${res.missing} archivos que no están`} en este móvil${source === files ? '' : ' ni en Drive'}`,
          confirm: 'Entendido',
          notice: true,
        })
    } catch (e) {
      console.error(e)
      setBusy(null)
      if ((e as { code?: string })?.code === 'red') toast('Hay fotos que solo están en Drive. Probad otra vez con conexión.')
      else if (!String(e).toLowerCase().includes('cancel')) toast('No se ha podido hacer la copia')
    }
  }

  return (
    <Screen title="">
      <h1 className="page-title">Copia de seguridad</h1>
      <Section>
        {synced ? (
          <div className="backup-card">
            <Icon name="verified_user" size="xl" className="backup-card__icon" />
            <div>
              <p className="backup-card__title">Vuestra copia está en Drive{sync?.lastAt ? ` · ${sinceText(sync.lastAt)}` : ''}</p>
              <p className="muted backup-card__text">
                Una copia completa es opcional{meta?.last ? ` (la última, el ${formatShortDate(toIsoDate(new Date(meta.last)))})` : ''}.
              </p>
            </div>
          </div>
        ) : (
          <div className="backup-card">
            <Icon name="verified_user" size="xl" className="backup-card__icon" />
            <div>
              <p className="backup-card__title">{meta?.last ? `Última copia: ${formatShortDate(toIsoDate(new Date(meta.last)))}` : 'Aún no habéis hecho ninguna copia'}</p>
              <p className="muted backup-card__text">
                Guardada fuera, os protege si se pierde el móvil.
              </p>
            </div>
          </div>
        )}
        <button className={`btn ${synced ? 'btn--secondary' : 'btn--primary'} btn--block`} disabled={!!busy} onClick={() => void doBackup()}>
          <Icon name="cloud_upload" size="md" /> {synced ? 'Hacer una copia completa y guardarla' : 'Hacer copia y guardarla'}
        </button>
        <button className="btn btn--secondary btn--block" style={{ marginTop: 10 }} disabled={!!busy} onClick={() => openPicker(pickRef.current)}>
          <Icon name="download" size="md" /> Traer datos de una copia
        </button>
        <p className="field__hint">No borra nada: une la copia con lo de este móvil.</p>
        <input
          ref={pickRef}
          type="file"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) setRestoreFile(f)
          }}
        />
        <ul className="list group backup-more">
          <li>
            <button className="row" onClick={() => nav.push(to.storage)}>
              <span className="row__icon">
                <Icon name="storage" size="md" />
              </span>
              <span className="row__main">
                <span className="row__title">Almacenamiento</span>
              </span>
            </button>
          </li>
          <li>
            <button className="row" onClick={() => nav.push(to.archive)}>
              <span className="row__icon">
                <Icon name="archive" size="md" />
              </span>
              <span className="row__main">
                <span className="row__title">Su archivo</span>
              </span>
            </button>
          </li>
          <li>
            <button className="row" onClick={() => setPassOpen(true)}>
              <span className="row__icon">
                <Icon name="key" size="md" />
              </span>
              <span className="row__main">
                <span className="row__title">Frase de paso de la familia</span>
                <span className="row__sub">{meta?.pass ? 'Configurada' : 'Sin configurar'}</span>
              </span>
            </button>
          </li>
        </ul>
      </Section>
      {passOpen && <PassphraseSheet current={meta?.pass ?? null} locked={passLocked} onClose={() => setPassOpen(false)} />}
      {restoreFile && (
        <RestoreSheet
          file={restoreFile}
          defaultPass={meta?.pass ?? ''}
          onClose={() => setRestoreFile(null)}
          onDone={(msg) => {
            setRestoreFile(null)
            toast(msg)
          }}
        />
      )}
      {busy && (
        <div className="busy" role="status">
          <div className="busy__box">
            <p>{busy.label}</p>
            {busy.p && busy.p.total > 0 && (
              <div className="busy__bar">
                <span style={{ transform: `scaleX(${busy.p.done / busy.p.total})` }} />
              </div>
            )}
          </div>
        </div>
      )}
    </Screen>
  )
}

/** `locked`: con la sincronización conectada solo se lee, para ponerla en el otro móvil. */
function PassphraseSheet({ current, locked, onClose }: { current: string | null; locked: boolean; onClose: () => void }) {
  const { store } = useServices()
  const { toast } = useFeedback()
  const [a, setA] = useState(current ?? '')
  const [b, setB] = useState(current ?? '')
  const [show, setShow] = useState(false)
  const ok = a.length >= 10 && a === b

  async function save() {
    if (!ok) return
    await store.setMeta(META_PASSPHRASE, a)
    store.emit(['child'])
    onClose()
    toast('Frase de paso guardada')
  }

  return (
    <Sheet open onClose={onClose} title="Frase de paso" full footer={!locked && <button className="btn btn--primary btn--block" disabled={!ok} onClick={() => void save()}>Guardar</button>}>
      <p className="muted" style={{ marginTop: 0 }}>
        Sin frase <strong>nadie puede abrir las copias, tampoco vosotros</strong>: guardadla bien y usad la misma en los dos móviles.
      </p>
      <TextField label="Frase" type={show ? 'text' : 'password'} value={a} onChange={setA} readOnly={locked} autoComplete="new-password" hint={locked ? 'No se cambia mientras sincronizáis.' : 'Mínimo 10 caracteres.'} />
      {!locked && <TextField label="Repetidla" type={show ? 'text' : 'password'} value={b} onChange={setB} autoComplete="new-password" error={b && a !== b ? 'No coinciden' : undefined} />}
      <button type="button" className="link-btn" onClick={() => setShow((s) => !s)}>
        {show ? <Icon name="visibility_off" size="sm" /> : <Icon name="visibility" size="sm" />} {show ? 'Ocultar' : 'Mostrar'}
      </button>
    </Sheet>
  )
}

/** Lo que ha dejado traer una copia: registros, o solo archivos que faltaban, o nada. */
export function restoreMessage(date: string, records: number, files: number): string {
  const what = records
    ? plural(records, 'registro nuevo o actualizado', 'registros nuevos o actualizados')
    : files
      ? plural(files, 'archivo recuperado', 'archivos recuperados')
      : 'no había nada nuevo'
  return `Copia del ${date}: ${what}`
}

/** «Traer datos de una copia»: en Ajustes › Copia de seguridad y, sin cuaderno aún, en el alta (la mudanza, 022). */
export function RestoreSheet({ file, defaultPass, onClose, onDone }: { file: File; defaultPass: string; onClose: () => void; onDone: (msg: string) => void }) {
  const { store, files, sync } = useServices()
  const [pass, setPass] = useState(defaultPass)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [running, setRunning] = useState(false)

  async function run() {
    setRunning(true)
    setError(null)
    try {
      // Lo que trae la copia puede ser anterior a lo ya enviado a Drive: se envía todo (D39), también las fotos que falten.
      // Se pide antes de fusionar, porque si la app se cierra a mitad, al repetirlo ya no hay nada nuevo que lo diga; y
      // otra vez después, por si entretanto ha pasado una sincronización.
      const resend = () => restartCursor(store, true)
      const r = await restoreBackup(store, files, blobSource(file), pass, { onProgress: setProgress, beforeMerge: resend })
      const changed = !!(r.applied || r.files || r.filesWritten)
      if (changed) await resend()
      // Lo que ya se había quitado no vuelve con una copia antigua (D36).
      await tidyFiles(store, files)
      if (changed) void sync?.sync()
      const date = formatLongDate(toIsoDate(new Date(r.createdAt)))
      onDone(restoreMessage(date, r.applied, r.filesWritten))
    } catch (e) {
      setRunning(false)
      setError(e instanceof BackupError || e instanceof Error ? e.message : 'No se ha podido leer la copia')
    }
  }

  return (
    <Sheet
      open
      onClose={() => !running && onClose()}
      title="Traer datos de una copia"
      footer={
        <button className="btn btn--primary btn--block" disabled={running || !pass} onClick={() => void run()}>
          {running ? (progress ? `Leyendo… ${Math.round((progress.done / Math.max(1, progress.total)) * 100)} %` : 'Leyendo…') : 'Traer datos'}
        </button>
      }
    >
      <p className="muted" style={{ marginTop: 0 }}>
        {file.name} · {(file.size / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB
      </p>
      <TextField label="Frase de paso de esa copia" type="password" value={pass} onChange={setPass} error={error ?? undefined} />
    </Sheet>
  )
}

