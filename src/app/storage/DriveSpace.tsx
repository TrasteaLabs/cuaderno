import { Icon } from '../../ui/icons/Icon'
import { useEffect, useState } from 'react'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { ChoiceChips } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { mediaPath } from '../../store/files'
import { restartCursor } from '../../sync/engine'
import { fileDate, keepCutoff, META_KEEP_MONTHS } from '../../sync/service'
import { useSyncStatus } from '../settings/SyncScreen'
import type { FileMeta } from '../../domain/types'
import { formatBytes } from './storage'
import { to } from '../../domain/paths'

const TITLE: Record<string, string> = {
  '12': '¿Guardar en el móvil solo el último año?',
  '6': '¿Guardar en el móvil solo los últimos 6 meses?',
  '3': '¿Guardar en el móvil solo los últimos 3 meses?',
}

const OPTIONS = [
  { value: '', label: 'Todo' },
  { value: '12', label: 'Último año' },
  { value: '6', label: 'Últimos 6 meses' },
  { value: '3', label: 'Últimos 3 meses' },
]

/**
 * Almacenamiento → Espacio en el móvil (D40): con la sincronización conectada, el original de las fotos
 * y vídeos antiguos puede quedarse solo en la carpeta de Drive. En el móvil quedan su miniatura y todo
 * lo demás; el original se trae al abrirlo.
 */
export function DriveSpace({ files }: { files: FileMeta[] }) {
  const { store, files: fileStore, sync } = useServices()
  const nav = useNav()
  const { confirm, toast } = useFeedback()
  const status = useSyncStatus()
  const { data: months } = useLive(async ({ store }) => (await store.getMeta(META_KEEP_MONTHS)) ?? '', [], ['child', 'file'])
  const [local, setLocal] = useState<Set<string> | null>(null)

  useEffect(() => {
    let alive = true
    void (async () => {
      const here = new Set<string>()
      for (const f of files) if (await fileStore.exists(mediaPath(f.id, f.ext))) here.add(f.id)
      if (alive) setLocal(here)
    })()
    return () => {
      alive = false
    }
  }, [files, fileStore])

  // Solo en el móvil que guarda los originales (Android): el iPhone ya trae cada uno al abrirlo.
  if (!sync?.mirrorOriginals || !status || months === undefined || !local) return null

  const onPhone = files.filter((f) => local.has(f.id)).reduce((a, f) => a + f.size, 0)
  const onlyDrive = files.filter((f) => !local.has(f.id)).reduce((a, f) => a + f.size, 0)

  if (!status.backend) {
    return (
      <section className="section drive-space">
        <p className="muted drive-space__off">
          <Icon name="cloud_upload" size="md" /> Conectada la sincronización, lo antiguo puede quedarse solo en Drive.
        </p>
        <button className="link-btn" onClick={() => nav.push(to.sync)}>
          Conectar la sincronización
        </button>
      </section>
    )
  }

  // Lo que se liberaría con cada opción: originales que están aquí y son anteriores a su fecha.
  const wouldFree = (m: string) => {
    const cutoff = keepCutoff(Number(m) || null)
    if (!cutoff) return 0
    return files.filter((f) => local.has(f.id) && fileDate(f) < cutoff).reduce((a, f) => a + f.size, 0)
  }

  async function choose(next: string | null) {
    const value = next ?? ''
    if (value === months) return
    if (value) {
      const ok = await confirm({
        title: TITLE[value],
        text: 'El original de lo anterior se queda solo en Drive; aquí, su miniatura. Para verlo en grande hace falta conexión.',
        confirm: 'Guardar solo eso',
      })
      if (!ok) return
    }
    await store.setMeta(META_KEEP_MONTHS, value || null)
    // Ningún archivo ha cambiado: sin esto, la vuelta no los repasaría.
    await restartCursor(store)
    store.emit(['file'])
    toast(value ? 'Se liberará al sincronizar' : 'Los originales vuelven al móvil al sincronizar')
    void sync?.sync()
  }

  const freeing = wouldFree(months)
  const hint = months
    ? freeing > 0
      ? `Al sincronizar se liberarán unos ${formatBytes(freeing)}.`
      : onlyDrive > 0
        ? 'Lo anterior está solo en Drive; se trae al abrirlo.'
        : ''
    : wouldFree('3') > 0
      ? `Con los últimos 3 meses, se liberarían unos ${formatBytes(wouldFree('3'))}.`
      : ''
  return (
    <section className="section drive-space" aria-labelledby="drive-space-title">
      <h2 id="drive-space-title" className="section__kicker">
        Qué se guarda en el móvil
      </h2>
      <p className="muted drive-space__now">
        {formatBytes(onPhone)} en este móvil{onlyDrive > 0 ? ` · ${formatBytes(onlyDrive)} solo en Drive` : ''}
      </p>
      <ChoiceChips options={OPTIONS} value={months} onChange={(v) => void choose(v)} />
      {hint && <p className="field__hint">{hint}</p>}
    </section>
  )
}
