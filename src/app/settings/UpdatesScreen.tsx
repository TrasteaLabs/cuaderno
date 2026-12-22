import { useEffect, useRef } from 'react'
import { Icon } from '../../ui/icons/Icon'
import type { IconName } from '../../ui/icons/names'
import { Screen, Section } from '../../ui/Screen'
import { Switch } from '../../ui/Switch'
import { Fold, Folds } from '../../ui/fields'
import { formatBytes } from '../storage/storage'
import { sinceText } from './SyncScreen'
import { appUpdater, useUpdate } from '../../update/useUpdate'
import { buildLabel, releaseLabel } from '../../update/releases'
import type { UpdateView } from '../../update/updater'

/**
 * Ajustes › Actualizaciones (021, como en Tiempo; D107): solo en Android, la web se actualiza sola. Qué versión hay,
 * si hay una nueva y bajarla e instalarla, más los dos interruptores: buscar al abrir (de serie) y recibir betas.
 */
export function UpdatesScreen() {
  const v = useUpdate()
  const card = updateCard(v)
  const u = appUpdater()
  // El botón pulsado desaparece al cambiar de estado (bajar, instalar, reintentar): el foco pasa al título de la tarjeta
  // para que el lector de pantalla no se quede en ninguna parte.
  const title = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (document.activeElement === document.body || document.activeElement === null) title.current?.focus()
  }, [v.phase.kind])
  const downloading = v.phase.kind === 'downloading'
  return (
    <Screen title="">
      <h1 className="page-title">Actualizaciones</h1>
      <Section>
        {/* Mientras baja, los bytes cambian a cada bloque: la barra ya lo cuenta, el lector no lo repite. */}
        <div className="backup-card" role={card.alert ? 'alert' : 'status'} aria-live={downloading ? 'off' : undefined}>
          <Icon name={card.icon} size="xl" className={`backup-card__icon${card.alert ? ' sync-icon--warn' : ''}`} />
          <div>
            <p className="backup-card__title" ref={title} tabIndex={-1}>
              {card.title}
            </p>
            {card.text && <p className="muted backup-card__text">{card.text}</p>}
          </div>
        </div>
        {v.phase.kind === 'downloading' && v.phase.total > 0 && (
          <div className="busy__bar sync-bar" role="progressbar" aria-label="Bajando" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((v.phase.done / v.phase.total) * 100)}>
            <span style={{ transform: `scaleX(${v.phase.done / v.phase.total})` }} />
          </div>
        )}
        {card.action === 'download' && (
          <button className="btn btn--primary btn--block" onClick={() => void u.download()}>
            <Icon name="system_update" size="md" /> Bajar e instalar{v.found?.apkSize ? ` · ${formatBytes(v.found.apkSize)}` : ''}
          </button>
        )}
        {card.action === 'install' && (
          <button className="btn btn--primary btn--block" onClick={() => void u.install()}>
            Instalar
          </button>
        )}
        {card.action === 'retry' && (
          <button className="btn btn--primary btn--block" onClick={() => void u.download()}>
            Volver a intentarlo
          </button>
        )}
        {card.action === 'back' && (
          <button className="btn btn--secondary btn--block" onClick={() => u.reset()}>
            Entendido
          </button>
        )}
        {card.action === 'check' && (
          // Mientras busca no se desmonta ni se deshabilita: un botón deshabilitado suelta el foco.
          <button className="btn btn--secondary btn--block" aria-disabled={v.checking || undefined} onClick={() => void (v.checking ? null : u.check())}>
            <Icon name="search" size="md" /> {v.checking ? 'Buscando…' : 'Buscar ahora'}
          </button>
        )}
        <p className="faint settings__note">Instalada: {v.installedLabel ?? buildLabel(__APP_VERSION__)}</p>
      </Section>

      {v.found?.notes && v.phase.kind !== 'installing' && (
        <Folds>
          <Fold title="Novedades" summary={releaseLabel(v.found)}>
            <p className="update-notes">{v.found.notes}</p>
          </Fold>
        </Folds>
      )}

      {v.enabled && (
        <Section>
          <ul className="group">
            <li>
              <Switch
                checked={v.auto}
                onChange={(on) => u.setAuto(on)}
                label="Buscar versiones nuevas"
                detail="Una vez al día, sin enviar nada del cuaderno"
              />
            </li>
            <li>
              <Switch checked={v.beta} onChange={(on) => u.setBeta(on)} label="Recibir versiones beta" detail="Versiones de prueba, que pueden tener fallos." />
            </li>
          </ul>
        </Section>
      )}
    </Screen>
  )
}

interface Card {
  icon: IconName
  title: string
  text?: string
  alert?: boolean
  /** `retry` vuelve a bajarla; `back`, tras un fichero que no era el bueno, vuelve a la versión encontrada. */
  action?: 'download' | 'install' | 'retry' | 'back' | 'check'
}

/** Lo que dice la tarjeta en cada estado; también da la línea de la fila de Ajustes (`updateSummary`). */
export function updateCard(v: UpdateView, now = new Date()): Card {
  const found = v.found
  const name = found ? releaseLabel(found) : ''
  const p = v.phase
  if (!v.enabled) return { icon: 'system_update', title: 'Versión de desarrollo', text: 'Sin actualizaciones automáticas.' }
  if (p.kind === 'downloading')
    return { icon: 'system_update', title: `Bajando la ${name}`, text: p.total > 0 ? `${formatBytes(p.done)} de ${formatBytes(p.total)}` : formatBytes(p.done) }
  if (p.kind === 'ready')
    return {
      icon: 'system_update',
      title: `Lista para instalar: ${name}`,
      text: v.canInstall ? 'Vuestros datos no se tocan.' : 'Android pedirá permitir que Cuaderno se actualice.',
      action: 'install',
    }
  if (p.kind === 'permission')
    return { icon: 'system_update', title: 'Falta el permiso de Android', text: 'Activad «Permitir de esta fuente», volved y tocad «Instalar».', alert: true, action: 'install' }
  if (p.kind === 'installing') return { icon: 'system_update', title: 'Confirmadlo en la ventana de Android', action: 'install' }
  if (p.kind === 'failed') {
    if (p.problem === 'download') return { icon: 'cloud_off', title: 'La descarga no se ha completado', text: 'Comprobad la conexión.', alert: true, action: 'retry' }
    if (p.problem === 'install') return { icon: 'error', title: 'Android no ha podido instalarla', alert: true, action: 'retry' }
    if (p.problem === 'no-digest')
      return { icon: 'error', title: 'No se puede verificar la descarga', text: 'No se instala.', alert: true, action: 'back' }
    if (p.problem === 'version') return { icon: 'error', title: 'No era la versión anunciada', text: 'Borrada, sin instalar.', alert: true, action: 'back' }
    return { icon: 'error', title: 'El archivo descargado no es correcto', text: 'Borrado, sin instalar.', alert: true, action: 'back' }
  }
  if (v.checking) return { icon: 'system_update', title: 'Buscando…', action: 'check' }
  if (found) return { icon: 'system_update', title: found.prerelease ? `Hay una beta nueva: ${name}` : `Hay una versión nueva: ${name}`, action: 'download' }
  const when = v.lastCheck ? sinceText(new Date(v.lastCheck).toISOString(), now) : ''
  if (v.lastFailure === 'offline') return { icon: 'cloud_off', title: 'Sin conexión', text: `Último intento ${when}.`, action: 'check' }
  if (v.lastFailure) return { icon: 'cloud_off', title: 'No se ha podido comprobar', text: `Último intento ${when}.`, action: 'check' }
  if (v.lastCheck) return { icon: 'check_circle', title: 'Al día', text: `Comprobado ${when}.`, action: 'check' }
  return { icon: 'system_update', title: 'Sin comprobar', text: v.auto ? 'Se mira al abrir la app.' : 'Búsqueda apagada.', action: 'check' }
}

/** La segunda línea de «Actualizaciones» en Ajustes. */
export function updateSummary(v: UpdateView): string {
  const c = updateCard(v)
  if (v.enabled && !v.auto && !v.found && v.phase.kind === 'idle') return 'Búsqueda apagada'
  return c.title
}
