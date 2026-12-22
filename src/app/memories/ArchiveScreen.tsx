import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { Screen } from '../../ui/Screen'
import { useFeedback } from '../../ui/feedback'
import { META_PASSPHRASE } from '../settings/SettingsScreen'
import { archiveAvailable, buildArchive, saveArchive } from './archive'
import { to } from '../../domain/paths'
import { joinAnd, plural } from '../../domain/plural'

const gb = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toLocaleString('es-ES', { maximumFractionDigits: 1 })} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`)

/** «Su archivo» (D32): todo lo suyo en una carpeta que se abre sin Cuaderno, cifrada. */
export function ArchiveScreen() {
  const child = useChild()
  const nav = useNav()
  const services = useServices()
  const { toast } = useFeedback()
  const [progress, setProgress] = useState<{ done: number; total: number; fetching?: boolean } | null>(null)
  const { data } = useLive(
    async ({ store }) => {
      const records = await store.list({})
      const files = await store.listFiles()
      const pass = await store.getMeta(META_PASSPHRASE)
      const built = buildArchive(child, records, files, __APP_VERSION__)
      const kinds = { photos: 0, videos: 0, audio: 0 }
      const byId = new Map(files.map((f) => [f.id, f]))
      for (const e of built.entries) {
        if (!e.src) continue
        const id = e.src.slice(6).split('.')[0]
        const f = byId.get(id)
        if (!f) continue
        if (f.mime.startsWith('image/')) kinds.photos++
        else if (f.mime.startsWith('video/')) kinds.videos++
        else kinds.audio++
      }
      return { built, kinds, pass }
    },
    [child.id],
    // Cuenta todo (es el archivo entero) y solo vive abierta: `'all'` a propósito.
    'all',
  )

  async function run() {
    if (!data?.pass) return
    setProgress({ done: 0, total: data.built.entries.length })
    try {
      const res = await saveArchive({ store: services.store, files: services.files, child, password: data.pass, root: services.notebook === 'real' ? '' : 'prueba/', appVersion: __APP_VERSION__, onProgress: (done, total) => setProgress({ done, total }), onFetch: (done, total) => setProgress({ done, total, fetching: true }) })
      toast(`Su archivo está listo (${gb(res.size)})`)
    } catch (e) {
      console.error(e)
      if (!String(e).toLowerCase().includes('cancel')) toast('No se ha podido crear su archivo')
    } finally {
      setProgress(null)
    }
  }

  const k = data?.kinds
  return (
    <Screen title="">
      <h1 className="page-title">Su archivo</h1>

      <section className="section" aria-labelledby="arch-lleva">
        <h2 id="arch-lleva" className="section__kicker">
          Qué lleva
        </h2>
        <ul className="group">
          <li className="grow grow--static">
            <span className="grow__icon">
              <Icon name="archive" size="lg" />
            </span>
            <span className="grow__main">
              <span className="grow__title">{k ? joinAnd([plural(k.photos, 'foto', 'fotos'), k.videos > 0 && plural(k.videos, 'vídeo', 'vídeos'), k.audio > 0 && plural(k.audio, 'grabación', 'grabaciones')].filter((x) => x !== false)) : ' '}</span>
              <span className="grow__sub">Por años{data ? ` · ${gb(data.built.bytes)}` : ''}</span>
            </span>
          </li>
          <li className="grow grow--static">
            <span className="grow__icon">
              <Icon name="web" size="lg" />
            </span>
            <span className="grow__main">
              <span className="grow__title">Su libro, para el navegador</span>
            </span>
          </li>
          <li className="grow grow--static">
            <span className="grow__icon">
              <Icon name="description" size="lg" />
            </span>
            <span className="grow__main">
              <span className="grow__title">Los datos, en un archivo de texto</span>
            </span>
          </li>
        </ul>
      </section>

      <section className="section" aria-labelledby="arch-sale">
        <h2 id="arch-sale" className="section__kicker">
          Cómo sale
        </h2>
        <ul className="group">
          <li className="grow grow--static">
            <span className="grow__icon">
              <Icon name="lock" size="lg" />
            </span>
            <span className="grow__main">
              <span className="grow__title">Con vuestra frase de paso</span>
              <span className="grow__sub">Sin frase no se abre</span>
            </span>
          </li>
        </ul>
        <p className="quiet-note">No incluye lo de «Solo para nosotros» ni las cartas cerradas.</p>
      </section>

      {!archiveAvailable() ? (
        <p className="quiet-note">Su archivo solo se crea en Android.</p>
      ) : !data?.pass && services.notebook === 'prueba' ? (
        <p className="quiet-note">El cuaderno de prueba no tiene frase de paso.</p>
      ) : !data?.pass ? (
        <button className="btn btn--secondary btn--block" onClick={() => nav.push(to.settings)}>
          Primero, la frase de paso (en Ajustes)
        </button>
      ) : (
        <button className="btn btn--primary btn--block" disabled={!!progress} onClick={() => void run()}>
          {progress ? `${progress.fetching ? 'Trayendo de Drive' : 'Preparando'}… ${progress.done} de ${progress.total}` : 'Guardar su archivo'}
        </button>
      )}
    </Screen>
  )
}
