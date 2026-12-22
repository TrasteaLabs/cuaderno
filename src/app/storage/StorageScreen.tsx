import { Icon } from '../../ui/icons/Icon'
import { useEffect, useMemo, useState } from 'react'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { Screen } from '../../ui/Screen'
import { Sheet } from '../../ui/Sheet'
import { useFeedback } from '../../ui/feedback'
import { formatClock, mediaDuration, notHereText, Photo, useMediaDuration, useFileUrl } from '../../ui/photos'
import { VideoTrimSheet } from '../../ui/VideoTrimSheet'
import { formatShortDate } from '../../domain/dates'
import { TYPE_LABEL } from '../../domain/kinds'
import { isMemory } from '../../domain/memories'
import type { AnyEntry, FileMeta } from '../../domain/types'
import { canShrink, isVideo, remakeVideo, type Clip } from '../../store/media'
import { hasNativeMedia } from '../../native/media'
import { memoryTitle } from '../memories/parts'
import { DriveSpace } from './DriveSpace'
import { dropFile, formatBytes, kindOf, loadUsage, purgeFile, shrunkSize, swapFile, unusedFiles, type FileKind } from './storage'
import { to } from '../../domain/paths'
import { NotHereYet } from '../../store/files'

const KINDS: { k: FileKind | 'all'; label: string }[] = [
  { k: 'all', label: 'Todo' },
  { k: 'video', label: 'Vídeos' },
  { k: 'photo', label: 'Fotos' },
  { k: 'audio', label: 'Audios' },
  { k: 'doc', label: 'Documentos' },
]

const KIND_LABEL: Record<FileKind, string> = { video: 'Vídeo', photo: 'Foto', audio: 'Audio', doc: 'Documento' }

const PAGE = 40

/**
 * Almacenamiento (U2-04): todo lo que guarda la app, de lo que más pesa a lo que menos, con dónde
 * se usa. Desde aquí se aligeran los vídeos (1080p o un fragmento) o se quita lo que sobra, para
 * que las copias no pesen tanto.
 */
export function StorageScreen() {
  const services = useServices()
  const nav = useNav()
  const { toast, confirm } = useFeedback()
  // Cuenta todos los archivos y lo que los usa, y solo vive abierta: `'all'` a propósito.
  const { data: usage } = useLive(({ store }) => loadUsage(store), [], 'all')
  const [kind, setKind] = useState<FileKind | 'all'>('all')
  const [order, setOrder] = useState<'size' | 'date'>('size')
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState<FileMeta | null>(null)
  const [trim, setTrim] = useState<{ file: FileMeta; url: string } | null>(null)
  const [work, setWork] = useState<{ text: string; progress: number | null } | null>(null)
  const [seconds, setSeconds] = useState<Map<string, number>>(new Map())
  const native = hasNativeMedia()

  const files = useMemo(() => usage?.files ?? [], [usage])
  // Duración de los vídeos: hace falta para saber cuáles se pueden aligerar y cuánto se ahorra.
  useEffect(() => {
    let alive = true
    void (async () => {
      const out = new Map<string, number>()
      for (const f of files.filter(isVideo)) {
        const d = await mediaDuration(services.files, f)
        if (d) out.set(f.id, d)
      }
      if (alive) setSeconds(out)
    })()
    return () => {
      alive = false
    }
  }, [files, services.files])

  const total = files.reduce((a, f) => a + f.size, 0)
  const byKind = (k: FileKind) => files.filter((f) => kindOf(f) === k)
  const heavy = files.filter((f) => canShrink(f, seconds.get(f.id) ?? null))
  const saving = heavy.reduce((a, f) => a + Math.max(0, f.size - shrunkSize(seconds.get(f.id) ?? 0)), 0)
  const unused = usage ? unusedFiles(usage) : []
  const list = files.filter((f) => kind === 'all' || kindOf(f) === kind).sort((a, b) => (order === 'size' ? b.size - a.size : b.createdAt.localeCompare(a.createdAt)))

  async function remake(file: FileMeta, clip: Clip | null, label: string) {
    setWork({ text: label, progress: 0 })
    try {
      const next = await remakeVideo(services.store, services.files, file, clip, (p) => setWork({ text: label, progress: Math.round(p) }))
      await swapFile(services.store, services.files, file, next.id)
      return next
    } finally {
      setWork(null)
    }
  }

  async function shrinkAll() {
    const ok = await confirm({
      title: `¿Aligerar ${heavy.length} ${heavy.length === 1 ? 'vídeo' : 'vídeos'}?`,
      text: 'Se pasan a 1080p. El original se borra de la app, no de la galería.',
      confirm: 'Aligerar',
    })
    if (!ok) return
    let done = 0
    for (const f of heavy) {
      try {
        await remake(f, null, `Aligerando ${done + 1} de ${heavy.length}`)
        done++
      } catch (e) {
        console.error(e)
        toast(`No se ha podido aligerar «${f.name}»`)
      }
    }
    if (done) toast(`${done} ${done === 1 ? 'vídeo aligerado' : 'vídeos aligerados'}`)
  }

  async function dropUnused() {
    const ok = await confirm({
      title: `¿Quitar ${unused.length} ${unused.length === 1 ? 'archivo' : 'archivos'} sin usar?`,
      text: 'Se añadieron a algo que no se llegó a guardar.',
      confirm: 'Quitar',
    })
    if (!ok) return
    for (const f of unused) await purgeFile(services.store, services.files, f)
    toast('Quitados')
  }

  return (
    <Screen title="">
      <h1 className="page-title">Almacenamiento</h1>

      {usage && (
        <>
          <p className="storage__total">
            <span className="storage__figure">{formatBytes(total)}</span>
            <span className="storage__count">
              en {files.length} {files.length === 1 ? 'archivo' : 'archivos'}
            </span>
          </p>

          <DriveSpace files={files} />

          {(heavy.length > 0 || unused.length > 0) && (
            <ul className="group storage__tips">
              {heavy.length > 0 && (
                <li className="grow grow--static">
                  <span className="grow__icon storage__tip-icon">
                    <Icon name="history_edu" size="lg" />
                  </span>
                  <span className="grow__main">
                    <span className="grow__title">
                      {heavy.length} {heavy.length === 1 ? 'vídeo se puede aligerar' : 'vídeos se pueden aligerar'}
                    </span>
                    <span className="grow__sub">{`En 1080p ahorraríais unos ${formatBytes(saving)}`}</span>
                    {native && (
                      <button className="link-btn storage__tip-btn" onClick={() => void shrinkAll()}>
                        Aligerarlos
                      </button>
                    )}
                  </span>
                </li>
              )}
              {unused.length > 0 && (
                <li className="grow grow--static">
                  <span className="grow__icon storage__tip-icon">
                    <Icon name="delete" size="lg" />
                  </span>
                  <span className="grow__main">
                    <span className="grow__title">
                      {unused.length} {unused.length === 1 ? 'archivo sin usar' : 'archivos sin usar'}
                    </span>
                    <span className="grow__sub">{formatBytes(unused.reduce((a, f) => a + f.size, 0))}</span>
                    <button className="link-btn storage__tip-btn" onClick={() => void dropUnused()}>
                      Quitarlos
                    </button>
                  </span>
                </li>
              )}
            </ul>
          )}

          <div className="chips chips--scroll storage__kinds" role="group" aria-label="Qué ver">
            {KINDS.map(({ k, label }) => {
              const n = k === 'all' ? files : byKind(k)
              if (k !== 'all' && !n.length) return null
              return (
                <button
                  key={k}
                  className="chip"
                  aria-pressed={kind === k}
                  onClick={() => {
                    setKind(k)
                    setShown(PAGE)
                  }}
                >
                  {label} <span className="storage__chip-size">{formatBytes(n.reduce((a, f) => a + f.size, 0))}</span>
                </button>
              )
            })}
          </div>

          <div className="segmented" role="tablist" aria-label="Orden">
            <button role="tab" aria-selected={order === 'size'} onClick={() => setOrder('size')}>
              Lo que más pesa
            </button>
            <button role="tab" aria-selected={order === 'date'} onClick={() => setOrder('date')}>
              Lo último
            </button>
          </div>

          {list.length === 0 ? (
            <p className="muted">Aún no hay nada guardado.</p>
          ) : (
            <ul className="group">
              {list.slice(0, shown).map((f) => (
                <FileRow key={f.id} file={f} uses={usage.uses.get(f.id) ?? []} seconds={seconds.get(f.id) ?? null} onClick={() => setOpen(f)} />
              ))}
            </ul>
          )}
          {list.length > shown && (
            <button className="btn btn--ghost storage__more" onClick={() => setShown((n) => n + PAGE)}>
              Ver {Math.min(PAGE, list.length - shown)} más
            </button>
          )}
        </>
      )}

      {open && (
        <FileSheet
          file={open}
          uses={usage?.uses.get(open.id) ?? []}
          seconds={seconds.get(open.id) ?? null}
          native={native}
          onClose={() => setOpen(null)}
          onGo={(e) => {
            setOpen(null)
            nav.push(e.type === 'album' ? to.album(e.id) : e.type === 'child' ? to.profile : to.entry(e.id))
          }}
          onTrim={async () => {
            let url: string
            try {
              url = await services.files.url(`media/${open.id}.${open.ext}`, open.mime)
            } catch (e) {
              if (!(e instanceof NotHereYet)) throw e
              toast(notHereText('Este vídeo'))
              return
            }
            setTrim({ file: open, url })
            setOpen(null)
          }}
          onShrink={async () => {
            const f = open
            setOpen(null)
            try {
              await remake(f, null, 'Aligerando el vídeo')
              toast('Vídeo aligerado')
            } catch (e) {
              console.error(e)
              toast('No se ha podido aligerar el vídeo')
            }
          }}
          onDrop={async () => {
            const f = open
            const where = usage?.uses.get(f.id) ?? []
            const ok = await confirm({
              title: `¿Quitar ${kindOf(f) === 'photo' ? 'esta foto' : kindOf(f) === 'video' ? 'este vídeo' : kindOf(f) === 'audio' ? 'esta grabación' : 'este documento'}?`,
              text: `${where.length ? `Se quita de ${where.map((e) => `«${usedInLabel(e)}»`).join(', ')}; el resto del registro se queda. ` : ''}Se borra de la app y no se puede deshacer; la galería no se toca.`,
              confirm: 'Quitar',
              danger: true,
            })
            if (!ok) return
            setOpen(null)
            await dropFile(services.store, services.files, f)
            toast('Quitado del cuaderno')
          }}
        />
      )}

      {trim && (
        <VideoTrimSheet
          url={trim.url}
          action="Guardar"
          onCancel={() => setTrim(null)}
          onConfirm={async (clip) => {
            const f = trim.file
            setTrim(null)
            if (!clip && !canShrink(f, seconds.get(f.id) ?? null)) return
            try {
              await remake(f, clip, clip ? 'Recortando el vídeo' : 'Aligerando el vídeo')
              toast(clip ? 'Vídeo recortado' : 'Vídeo aligerado')
            } catch (e) {
              console.error(e)
              toast('No se ha podido preparar el vídeo')
            }
          }}
        />
      )}

      {work && (
        <div className="storage__work" role="status" aria-live="polite">
          <p>{work.text}…</p>
          {work.progress != null && <p className="storage__work-pct">{work.progress} %</p>}
        </div>
      )}
    </Screen>
  )
}

/** Dónde se usa: el título del recuerdo o del registro. */
function usedInLabel(e: AnyEntry): string {
  if (isMemory(e)) return memoryTitle(e)
  const d = e.data as { title?: string; name?: string }
  return d.title || d.name || TYPE_LABEL[e.type]
}

function detail(file: FileMeta, seconds: number | null): string {
  const parts = [KIND_LABEL[kindOf(file)]]
  if (seconds) parts.push(formatClock(seconds))
  if (file.width && file.height) parts.push(`${Math.max(file.width, file.height)} × ${Math.min(file.width, file.height)}`)
  parts.push(formatShortDate((file.takenAt ?? file.createdAt).slice(0, 10)))
  return parts.join(' · ')
}

function FileRow({ file, uses, seconds, onClick }: { file: FileMeta; uses: AnyEntry[]; seconds: number | null; onClick: () => void }) {
  const kind = kindOf(file)
  const d = useMediaDuration(kind === 'audio' ? file : null) ?? seconds
  return (
    <li>
      <button className="grow storage__row" onClick={onClick}>
        {kind === 'photo' || kind === 'video' ? (
          <Photo file={file} className="grow__thumb" />
        ) : (
          <span className="grow__icon">{kind === 'audio' ? <Icon name="mic" size="lg" /> : <Icon name="picture_as_pdf" size="lg" />}</span>
        )}
        <span className="grow__main">
          <span className="grow__title storage__where">{uses.length ? usedInLabel(uses[0]) + (uses.length > 1 ? ` y ${uses.length - 1} más` : '') : 'Sin usar'}</span>
          <span className="grow__sub">{detail(file, d)}</span>
        </span>
        <span className="storage__size">{formatBytes(file.size)}</span>
      </button>
    </li>
  )
}

function FileSheet({
  file,
  uses,
  seconds,
  native,
  onClose,
  onGo,
  onTrim,
  onShrink,
  onDrop,
}: {
  file: FileMeta
  uses: AnyEntry[]
  seconds: number | null
  native: boolean
  onClose: () => void
  onGo: (e: AnyEntry) => void
  onTrim: () => void
  onShrink: () => void
  onDrop: () => void
}) {
  const video = isVideo(file)
  const thumb = useFileUrl(kindOf(file) === 'photo' || video ? file : null)
  const shrink = canShrink(file, seconds)
  return (
    <Sheet open onClose={onClose} title={formatBytes(file.size)} label="Archivo">
      {thumb && <img className="storage__preview" src={thumb} alt="" />}
      <p className="storage__detail">{detail(file, seconds)}</p>
      <ul className="list storage__actions">
        {uses.map((e) => (
          <li key={e.id}>
            <button className="row" onClick={() => onGo(e)}>
              <span className="row__icon">
                <Icon name="open_in_new" size="md" />
              </span>
              <span className="row__main">
                <span className="row__title">{usedInLabel(e)}</span>
                <span className="row__sub">
                  {TYPE_LABEL[e.type]}
                  {e.date ? ` · ${formatShortDate(e.date)}` : ''}
                </span>
              </span>
            </button>
          </li>
        ))}
        {video && native && (
          <li>
            <button className="row" onClick={onTrim}>
              <span className="row__icon">
                <Icon name="content_cut" size="md" />
              </span>
              <span className="row__main">
                <span className="row__title">Elegir un fragmento</span>
                <span className="row__sub">Se guarda en 1080p</span>
              </span>
            </button>
          </li>
        )}
        {video && native && shrink && (
          <li>
            <button className="row" onClick={onShrink}>
              <span className="row__icon">
                <Icon name="history_edu" size="md" />
              </span>
              <span className="row__main">
                <span className="row__title">Aligerar</span>
                <span className="row__sub">En 1080p ocuparía unos {formatBytes(shrunkSize(seconds ?? 0))}</span>
              </span>
            </button>
          </li>
        )}
        <li>
          <button className="row row--danger" onClick={onDrop}>
            <span className="row__icon">
              <Icon name="delete" size="md" />
            </span>
            <span className="row__main">
              <span className="row__title">Quitar del cuaderno</span>
              <span className="row__sub">Se borra de la app y no irá en las próximas copias.</span>
            </span>
          </button>
        </li>
      </ul>
    </Sheet>
  )
}
