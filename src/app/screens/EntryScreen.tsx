import { Icon } from '../../ui/icons/Icon'
import { useEffect, useRef, useState } from 'react'
import { useChild } from '../child'
import { useNav, useParams, useScreenActive, useScreenSwipe } from '../router'
import { useLive, useServices } from '../services'
import { moduleOf, type ViewProps } from '../types/registry'
import { Block } from '../types/view'
import { Screen, EmptyState } from '../../ui/Screen'
import { UNDO_MS, useFeedback } from '../../ui/feedback'
import { purgeUnusedIn } from '../storage/storage'
import { openFile, Photo, prefetchPhotos, useFiles } from '../../ui/photos'
import { PhotoViewer } from '../../ui/PhotoViewer'
import { formatAge } from '../../domain/age'
import { formatLongDate, today, weekday } from '../../domain/dates'
import { CATEGORY_LABEL, filesOf, summarize, TYPE_CATEGORY, TYPE_LABEL } from '../../domain/kinds'
import { assess, formatPercentile } from '../../domain/growth'
import type { AnyEntry, Entry, FileMeta, RecordType } from '../../domain/types'
import { iconFor } from '../../ui/icons'
import { entryNeighbors, swipeTypes } from '../../domain/neighbors'
import { to } from '../../domain/paths'
import { ALL_SPECS } from '../../domain/types/registry'

type Loaded = { e: AnyEntry; children: AnyEntry[]; contact: Entry<'contact'> | null }

async function loadEntry(store: ReturnType<typeof useServices>['store'], id: string): Promise<Loaded | null> {
  const e = await store.get(id)
  // Una lápida (borrada aquí o en el otro móvil) no se abre como viva: ni editarla ni «Deshacer» la resucitan.
  if (!e || e.deletedAt) return null
  const children = await store.list({ parentId: e.id })
  const contactId = (e.data as { contactId?: string }).contactId
  const contact = contactId ? await store.get<'contact'>(contactId) : null
  return { e: e as AnyEntry, children: children as AnyEntry[], contact }
}

/**
 * Lo último abierto y lo de al lado, ya leído (D61): al pasar al siguiente deslizando, la hoja llega
 * con su contenido y no parpadea vacía mientras carga. Lo de verdad llega enseguida y lo sustituye.
 */
const cache = new Map<string, Loaded>()
const remember = (id: string, v: Loaded) => {
  cache.delete(id)
  cache.set(id, v)
  if (cache.size > 24) cache.delete(cache.keys().next().value!)
}

/**
 * Qué tipos de hijos puede ganar un registro ya abierto (los crean `editor/save.ts` y `reminders/sync.ts`).
 * Fijos por tipo de padre, no los que tenga cargados: una medicina sin tomas tiene que enterarse de la
 * primera «Dada» (o la hoja seguiría diciendo «Ninguna todavía» y la toma se apuntaría dos veces).
 */
export const CHILD_TYPES: Partial<Record<RecordType, RecordType[]>> = Object.fromEntries(ALL_SPECS.filter((s) => s.childTypes).map((s) => [s.type, s.childTypes!]))

/** Detalle de un registro. */
export function EntryScreen() {
  const { id } = useParams()
  const nav = useNav()
  const child = useChild()
  const { store, files } = useServices()
  const { toast } = useFeedback()
  // Hasta saber qué registro es, cualquier cambio puede ser el suyo; después, solo los de su tipo, sus
  // hijos, su contacto (el sitio de una visita) y sus archivos. El tipo se recuerda al pintar: la consulta
  // necesita los tipos antes de saberlo, y al deslizar al de al lado cambia con él.
  const [kind, setKind] = useState<RecordType | null>(null)
  const types = kind ? [kind, ...(CHILD_TYPES[kind] ?? []), 'contact' as const, 'file' as const] : 'all'
  const { data: live, loading } = useLive(({ store }) => loadEntry(store, id), [id], types)
  const loaded = live?.e.type ?? null
  if (live !== undefined && loaded !== kind) setKind(loaded)
  useEffect(() => {
    if (live) remember(id, live)
  }, [id, live])
  // Al borrarlo desde aquí, la hoja que baja sigue enseñando lo que era, no «ya no existe».
  const active = useScreenActive()
  const [removing, setRemoving] = useState(false)
  const data = live === undefined || (live === null && (removing || !active)) ? (cache.get(id) ?? null) : live
  const near = useNeighbors(data?.e ?? null)

  if (!data) {
    // Mientras llega (lo que dura la subida de la hoja), la forma del registro, no una hoja vacía (014).
    return <Screen title="">{loading ? <EntrySkeleton /> : <EmptyState icon={<Icon name="link_off" size="xl" />} title="Este registro ya no existe" />}</Screen>
  }
  const { e, children, contact } = data
  const { title, subtitle } = summarize(e)
  const icon = iconFor(e)
  const cat = TYPE_CATEGORY[e.type]
  const view = moduleOf(e.type).view
  const props: ViewProps = { entry: e, children, contact, subtitle }

  async function remove() {
    setRemoving(true)
    await store.remove(e.id)
    nav.back()
    toast(view.removedText?.(e, children) ?? `${TYPE_LABEL[e.type]} eliminado`, { label: 'Deshacer', run: () => void store.restore(e.id) })
    // Pasado el «Deshacer», sus fotos y documentos se borran si no los usa nada más (D36). Si se
    // deshizo, el registro vuelve a usarlos y no se tocan.
    setTimeout(() => {
      void purgeUnusedIn(store, files, [e.data, ...children.map((c) => c.data)], new Set([e.id, ...children.map((c) => c.id)])).catch((err) => console.error(err))
    }, UNDO_MS + 1000)
  }

  return (
    <Screen
      title=""
      actions={
        // Lo dice su tipo: la niña no se edita aquí, una carta cerrada tampoco, y uno de un tipo que este
        // móvil no conoce (de una versión más nueva) solo se lee.
        <>
          {view.removable !== false && (
            <button className="icon-btn" aria-label="Eliminar" onClick={() => void remove()}>
              <Icon name="delete" size="lg" />
            </button>
          )}
          {(view.editable?.(e, today()) ?? true) && (
            <button className="icon-btn" aria-label="Editar" onClick={() => nav.push(to.edit(e.id))}>
              <Icon name="edit" size="lg" />
            </button>
          )}
        </>
      }
    >
      {view.Page ? (
        <view.Page entry={e} />
      ) : (
      <article className={`entry cat-${cat}`}>
        <p className="entry__kicker">
          <span className="cat-icon entry__icon">
            <Icon name={icon} size="sm" />
          </span>
          {view.kicker?.(e) ?? TYPE_LABEL[e.type]}
          <span className="faint"> · {CATEGORY_LABEL[cat]}</span>
        </p>
        <h1 className="entry__title" tabIndex={-1}>
          {title}
        </h1>
        {e.date && (
          view.addedOn ? (
            <p className="entry__when">Añadido el {formatLongDate(e.date)}</p>
          ) : (
          <p className="entry__when">
            {weekday(e.date)}, {formatLongDate(e.date)}
            {e.time && ` · ${e.time}`}
            {child.data.born !== false && e.date >= child.data.birthDate && <span className="entry__age"> · {formatAge(child.data.birthDate, e.date).replace('Primeros días', 'primeros días')}</span>}
          </p>
          )
        )}

        {view.Lead && <view.Lead {...props} />}
        <EntryPhotos ids={filesOf(e)} />
        {view.Body ? <view.Body {...props} /> : subtitle ? <p className="muted">{subtitle}</p> : null}

        <EntryDocs ids={filesOf(e)} />
      </article>
      )}
      {/* Deslizar a los lados pasa al anterior o al siguiente; para el lector de pantalla, botones. */}
      {(near.prev || near.next) && (
        <div className="visually-hidden">
          {near.prev && <button onClick={near.prev}>Anterior</button>}
          {near.next && <button onClick={near.next}>Siguiente</button>}
        </div>
      )}
    </Screen>
  )
}

/** El registro anterior y el siguiente de su misma clase, para pasar deslizando a los lados (SU-09). */
function useNeighbors(e: AnyEntry | null) {
  const nav = useNav()
  const types = e ? swipeTypes(e) : null
  const { data: group } = useLive(
    async ({ store }) => (types && e ? store.list({ types, childId: e.childId ?? undefined, topLevel: true }) : []),
    [types?.join(), e?.childId],
    types ?? [],
  )
  const near = e && group ? entryNeighbors(e, group) : { prev: null, next: null }
  // Los de al lado, leídos de antemano para que al deslizar lleguen ya pintados.
  const services = useServices()
  const { store } = services
  useEffect(() => {
    for (const id of [near.prev, near.next]) {
      if (!id) continue
      const ready = cache.get(id)
      // El registro y sus fotos, ya decodificadas.
      void (ready ? Promise.resolve(ready) : loadEntry(store, id)).then((v) => {
        if (!v) return
        remember(id, v)
        void prefetchPhotos(services, filesOf(v.e)).catch(() => undefined)
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se precarga al cambiar de vecinos; services y la caché no deben repetirla
  }, [store, near.prev, near.next])
  const swipe = {
    prev: near.prev ? () => nav.replace(to.entry(near.prev!), 'prev') : undefined,
    next: near.next ? () => nav.replace(to.entry(near.next!), 'next') : undefined,
  }
  useScreenSwipe(swipe.prev || swipe.next ? swipe : null)
  return swipe
}

/** La forma de un registro mientras se lee: su tipo, el título y la fecha. */
function EntrySkeleton() {
  return (
    <div className="entry entry--skeleton" role="status" aria-busy="true" aria-label="Llegando">
      <span className="skeleton entry__skel-kicker" />
      <span className="skeleton entry__skel-title" />
      <span className="skeleton entry__skel-when" />
    </div>
  )
}

function EntryPhotos({ ids }: { ids: string[] }) {
  const { data } = useFiles(ids)
  const [viewer, setViewer] = useState<number | null>(null)
  // Las miniaturas, para que el visor salga de ellas y vuelva a ellas (D64).
  const thumbs = useRef<(HTMLElement | null)[]>([])
  const images = (data ?? []).filter((f) => f.mime.startsWith('image/'))
  if (!images.length) return null
  return (
    <>
      <div className={`entry__photos entry__photos--${Math.min(images.length, 3)}`}>
        {images.map((f, i) => (
          <button key={f.id} className="entry__photo" ref={(el) => void (thumbs.current[i] = el)} onClick={() => setViewer(i)} aria-label={`Ver foto ${i + 1}`}>
            <Photo file={f} full={images.length === 1} />
          </button>
        ))}
      </div>
      {viewer != null && <PhotoViewer files={images} start={viewer} thumb={(i) => thumbs.current[i]?.querySelector<HTMLElement>('.photo') ?? null} onClose={() => setViewer(null)} />}
    </>
  )
}

function EntryDocs({ ids }: { ids: string[] }) {
  const services = useServices()
  const { toast } = useFeedback()
  const { data } = useFiles(ids)
  const docs = (data ?? []).filter((f) => !f.mime.startsWith('image/'))
  if (!docs.length) return null
  const open = (f: FileMeta) => openFile(services, f).catch(() => toast('No hay ninguna app para abrir este archivo'))
  return (
    <Block label="Documentos">
      <ul className="list">
        {docs.map((f) => (
          <li key={f.id}>
            <button className="row" onClick={() => void open(f)}>
              <span className="row__icon">{f.mime === 'application/pdf' ? <Icon name="picture_as_pdf" size="lg" /> : <Icon name="draft" size="lg" />}</span>
              <span className="row__main">
                <span className="row__title">{f.name}</span>
                <span className="row__sub">{(f.size / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Block>
  )
}

export { assess, formatPercentile }

