import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav } from '../router'
import { Screen, Section } from '../../ui/Screen'
import { ChoiceChips } from '../../ui/fields'
import { Switch } from '../../ui/Switch'
import { Row } from '../../ui/rows'
import { formatMonthYear, formatShortDate, toIsoDate, today } from '../../domain/dates'
import { reviewedRange, revisionSummary } from '../../domain/stale'
import { CONTENT_BLOCKS } from '../../content/revision'
import { getReduceTransparency, getTheme, setReduceTransparency, setTheme, type ThemePref } from '../../ui/theme'
import { useNotebook } from '../notebook'
import { readPrefs } from '../sleep/reminders'
import { readFoodPrefs } from '../food/foodReminders'
import { META_AUTHOR } from '../memories/parts'
import { META_GEO } from '../../native/location'
import { activeReminders } from './NotificationsScreen'
import { readCalendarPrefs } from '../reminders/prefs'
import { formatBytes } from '../storage/storage'
import { syncSummary, useSyncStatus } from './SyncScreen'
import { checkForUpdate, isWebApp } from '../../sw/register'
import { useUpdate, isUpdateForced } from '../../update/useUpdate'
import { updaterAvailable } from '../../native/updater'
import { updateSummary } from './UpdatesScreen'

import { META_LAST_BACKUP, META_PASSPHRASE } from '../../store/backup/backup'
import { to } from '../../domain/paths'
import { joinAnd } from '../../domain/plural'
import { useAssistant } from '../assistant/AssistantContext'
import type { ProviderId } from '../../assistant/provider'
import './settings.css'
export { META_LAST_BACKUP, META_PASSPHRASE }

/**
 * Ajustes (U4-03): un índice por categorías, cada una con su estado en una línea. Lo de cada una vive
 * en su pantalla.
 */
export function SettingsScreen() {
  const child = useChild()
  const nav = useNav()
  const { notebook } = useNotebook()
  const demo = notebook === 'prueba'
  const { data: meta, error } = useLive(
    async ({ store }) => {
      const files = await store.listFiles()
      return {
        pass: await store.getMeta(META_PASSPHRASE),
        last: await store.getMeta(META_LAST_BACKUP),
        author: await store.getMeta(META_AUTHOR),
        geo: (await store.getMeta(META_GEO)) !== 'no',
        // De la casa (017): lo que ocupa el cuaderno entero.
        records: await store.count(),
        files: files.length,
        bytes: files.reduce((a, f) => a + f.size, 0),
        reminders: activeReminders(await readPrefs(store, child.id), await readFoodPrefs(store, child.id), await readCalendarPrefs(store, child.id)),
      }
    },
    [child.id],
    // Cuenta todo (registros, archivos y avisos) y solo vive abierta: `'all'` a propósito.
    'all',
  )
  const sync = useSyncStatus()
  // Actualizaciones (021), solo en Android: la web se actualiza sola.
  const update = useUpdate()
  const showUpdates = updaterAvailable() || isUpdateForced()
  // Los ajustes del asistente, de este aparato (005 P7): los lee el contexto, que se refresca al cambiarlos.
  const assistant = useAssistant().settings
  const assistantSub = assistant?.enabled && assistant.provider ? `${PROVIDER_NAME[assistant.provider]} · tortuga ${assistant.turtle ? 'a la vista' : 'escondida'}` : 'Apagado'
  const [theme, setThemeState] = useState<ThemePref>(getTheme())
  const [solid, setSolid] = useState(getReduceTransparency)
  // La segunda línea de las filas que leen el cuaderno, mientras carga (un espacio, para no saltar) o si falla.
  const unread = error ? 'No se ha podido mirar' : ' '
  const backupSub = demo
    ? 'El cuaderno de prueba no tiene copias'
    : sync?.backend
      ? 'En Drive, con la sincronización'
      : !meta
      ? unread
      : !meta.pass
        ? 'Sin frase de paso: aún no se pueden hacer'
        : meta.last
          ? `La última, el ${formatShortDate(toIsoDate(new Date(meta.last)))}`
          : 'Aún no habéis hecho ninguna'

  return (
    <Screen title="">
      <h1 className="page-title">Ajustes</h1>

      <Section kicker="Vuestros datos">
        <ul className="list group">
          <Row icon={<Icon name="sync" size="md" />} title="Sincronización" sub={demo ? 'El cuaderno de prueba no se sincroniza' : syncSummary(sync)} onClick={() => nav.push(to.sync)} disabled={demo} />
          <Row icon={<Icon name="verified_user" size="md" />} title="Copia de seguridad" sub={backupSub} onClick={() => nav.push(to.backup)} disabled={demo} />
          <Row icon={<Icon name="storage" size="md" />} title="Almacenamiento" sub={meta ? (meta.files ? `${formatBytes(meta.bytes)} en ${count(meta.files, 'archivo', 'archivos')}` : 'Sin fotos ni archivos todavía') : unread} onClick={() => nav.push(to.storage)} />
          <Row icon={<Icon name="archive" size="md" />} title="Su archivo" onClick={() => nav.push(to.archive)} />
        </ul>
      </Section>

      <Section kicker="La app">
        <ul className="list group">
          <Row
            icon={<Icon name="notifications" size="md" />}
            title="Notificaciones"
            sub={!Capacitor.isNativePlatform() ? 'Sueño sin cerrar' : child.data.born === false ? 'Cuando nazca' : meta ? (meta.reminders.length ? capitalize(meta.reminders.join(', ')) : 'Ninguna activada') : unread}
            onClick={() => nav.push(to.notifications)}
          />
          <Row
            icon={<Icon name="smartphone" size="md" />}
            title="Este móvil"
            sub={meta ? `${meta.author ? `Apunta ${authorName(meta.author)}` : 'Sin indicar quién apunta'} · ${meta.geo ? 'con ubicación' : 'sin ubicación'}` : unread}
            onClick={() => nav.push(to.device)}
          />
          {showUpdates && <Row icon={<Icon name="system_update" size="md" />} title="Actualizaciones" sub={updateSummary(update)} onClick={() => nav.push(to.updates)} />}
          <Row icon={<Icon name="chat_bubble" size="md" />} title="Asistente" sub={assistantSub} onClick={() => nav.push(to.assistantSettings())} />
          <Row icon={<Icon name="person" size="md" />} title={`Perfil de ${child.data.name}`} sub="Nombre, nacimiento y foto" onClick={() => nav.push(to.profile)} />
          <Row icon={<Icon name="add" size="md" />} title="Añadir otro hijo" onClick={() => nav.push(to.addChild)} />
          <Row icon={<Icon name="science" size="md" />} title="Cuaderno de prueba" sub={demo ? 'Abierto ahora' : undefined} onClick={() => nav.push(to.demo)} />
        </ul>
      </Section>

      <Section kicker="Apariencia">
        <ChoiceChips
          ariaLabel="Apariencia"
          options={[
            { value: 'system', label: 'Como el móvil' },
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Oscuro' },
          ]}
          value={theme}
          onChange={(v) => {
            if (!v) return
            setTheme(v)
            setThemeState(v)
          }}
        />
        <ul className="group settings__transparency">
          <li>
            <Switch
              checked={solid}
              onChange={(v) => {
                setReduceTransparency(v)
                setSolid(v)
              }}
              label="Reducir transparencia"
            />
          </li>
        </ul>
      </Section>

      <Section kicker="Acerca de">
        <p className="muted settings__about">
          Cuaderno {__APP_VERSION__}
          {meta
            ? ` · ${count(meta.records, 'registro', 'registros')} y ${count(meta.files, 'archivo', 'archivos')} en ${demo ? 'el cuaderno de prueba' : 'este móvil'}`
            : error
              ? ' · no se han podido contar sus registros'
              : ''}
          .
        </p>
        <Revision />
        {isWebApp() && <UpdateCheck />}
        <p className="faint settings__note">
          Sin cuentas, sin anuncios: solo sale lo que decidáis.
        </p>
        <p className="faint settings__note">Hecho por Álvaro García · Córdoba</p>
        <p className="faint settings__note">Trastea Labs</p>
      </Section>
    </Screen>
  )
}

/**
 * Las guías revisadas (C5): entre qué fechas y cuándo toca la próxima revisión, en una línea. Si alguna
 * pasa de un año, cuáles, destacado; el calendario está en src/content/REVISION.md.
 */
function Revision() {
  const r = revisionSummary(today())
  const all = r.stale.length === new Set(CONTENT_BLOCKS.map((b) => b.label)).size
  return (
    <p className="muted settings__revision">
      Guías revisadas {reviewedRange(r.from, r.to)}
      {r.stale.length ? (
        <>
          {' · '}
          <strong className="settings__stale">{all ? 'todas revisadas hace más de un año' : `${joinAnd(r.stale)}, revisadas hace más de un año`}</strong>
        </>
      ) : r.pending ? (
        ` · la revisión de ${formatMonthYear(`${r.next}-01`)}, pendiente`
      ) : (
        ` · la próxima revisión, en ${formatMonthYear(`${r.next}-01`)}`
      )}
    </p>
  )
}

const UPDATE_TEXT = {
  checking: 'Buscando…',
  latest: 'Ya tenéis la última versión.',
  found: 'Hay una versión nueva. La app se recarga sola en unos segundos.',
  offline: 'No se ha podido mirar. Comprobad la conexión.',
} as const

/** Solo en la web: busca una versión nueva sin esperar a la media hora (D43). */
function UpdateCheck() {
  const [state, setState] = useState<keyof typeof UPDATE_TEXT | null>(null)
  // Mientras busca no se deshabilita: un botón deshabilitado suelta el foco y el lector de pantalla lo pierde.
  const busy = state === 'checking' || state === 'found'
  const check = async () => {
    if (busy) return
    setState('checking')
    setState(await checkForUpdate())
  }
  return (
    <div className="settings__update">
      <button className="btn btn--secondary btn--block" aria-disabled={busy || undefined} onClick={() => void check()}>
        Buscar actualización
      </button>
      {state && (
        <p className="muted settings__update-status" role="status">
          {UPDATE_TEXT[state]}
        </p>
      )}
    </div>
  )
}

/**
 * El nombre del proveedor en la fila «Asistente». Aquí y no de `AssistantNoticeScreen`: Hoy carga este fichero (por
 * `META_LAST_BACKUP`) y no debe arrastrar `providers/` (`layers.test.ts`).
 */
const PROVIDER_NAME: Record<ProviderId, string> = { anthropic: 'Claude', openai: 'ChatGPT', gemini: 'Gemini', fake: 'Asistente de prueba' }
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const count = (n: number, one: string, many: string) => `${n.toLocaleString('es-ES')} ${n === 1 ? one : many}`
/** «Apunta mamá», pero «Apunta Abuela Carmen»: solo Mamá y Papá (las dos opciones de `AuthorPicker`) van en minúscula. */
const authorName = (a: string) => (a === 'Mamá' || a === 'Papá' ? a.toLowerCase() : a)
