import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useNav } from '../router'
import { useServices } from '../services'
import { PageHead, Screen } from '../../ui/Screen'
import { RowsSkeleton, ThumbRow } from '../../ui/rows'
import { customAlbum, recommendations } from '../../domain/album'
import { formatShortDate, today } from '../../domain/dates'
import { useFeedback } from '../../ui/feedback'
import { useAlbumWorld } from './data'
import { PhotoPicker } from './PhotoPicker'
import { to } from '../../domain/paths'
import { plural } from '../../domain/plural'

/** Álbumes (D34): los recomendados por su edad y temporada, los vuestros y «Nuevo álbum». */
export function AlbumsScreen() {
  const nav = useNav()
  const { store } = useServices()
  const { toast } = useFeedback()
  const { child, pool, files, albums, ready } = useAlbumWorld()
  const [picking, setPicking] = useState(false)
  if (!ready)
    return (
      <Screen title="Álbumes">
        <RowsSkeleton groups={[3, 1]} />
      </Screen>
    )

  const day = today()
  const recs = recommendations(child.data.birthDate, day, pool, child.data.sex)
  const squares = albums.filter((a) => a.data.format === 'square21')
  const savedFor = (key: string) => squares.find((a) => a.data.recommended === key)
  const own = squares.filter((a) => !a.data.recommended || !recs.some((r) => r.key === a.data.recommended))
  // Solo las que siguen: una foto borrada se queda en el álbum guardado, por si vuelve con «Deshacer».
  const alive = new Set(pool.map((p) => p.fileId))
  const countOf = (selection: string[] | undefined) => new Set(selection?.filter((id) => alive.has(id))).size
  const editedOn = (updatedAt: string) => formatShortDate(today(new Date(updatedAt)))
  const thumb = (id?: string | null) => (id ? files.get(id) ?? null : null)

  async function createCustom(ids: string[]) {
    setPicking(false)
    if (!ids.length) return
    const data = customAlbum(pool, ids, 'Nuestro álbum')
    const e = await store.create({ type: 'album', childId: child.id, date: data.from, data })
    toast('Álbum creado')
    nav.push(to.album(e.id))
  }

  return (
    <Screen title="Álbumes">
      <PageHead title="Álbumes" />
      <section className="section" aria-labelledby="alb-rec">
        <h2 id="alb-rec" className="section__kicker">
          Recomendados
        </h2>
        <ul className="group">
          {recs.map((r) => {
            const saved = savedFor(r.key)
            const sub = saved ? `Editado el ${editedOn(saved.updatedAt)}` : r.current ? `En curso: hasta el ${formatShortDate(r.to)}` : `${r.count} ${r.count === 1 ? 'foto' : 'fotos'}`
            return (
              <ThumbRow
                key={r.key}
                file={thumb(saved?.data.coverFileId ?? r.thumb)}
                icon={<Icon name="photo_album" size="lg" />}
                title={saved?.data.title ?? r.title}
                sub={sub}
                onClick={() => nav.push(saved ? to.album(saved.id) : to.albumIdea(r.key))}
              />
            )
          })}
        </ul>
        <p className="quiet-note">Los de temporada aparecen cuando hay fotos suficientes.</p>
      </section>
      {own.length > 0 && (
        <section className="section" aria-labelledby="alb-own">
          <h2 id="alb-own" className="section__kicker">
            Los vuestros
          </h2>
          <ul className="group">
            {own.map((a) => (
              <ThumbRow key={a.id} file={thumb(a.data.coverFileId ?? a.data.selection?.[0])} icon={<Icon name="photo_album" size="lg" />} title={a.data.title} sub={`${plural(countOf(a.data.selection), 'foto', 'fotos')} · editado el ${editedOn(a.updatedAt)}`} onClick={() => nav.push(to.album(a.id))} />
            ))}
          </ul>
        </section>
      )}
      <button className="btn btn--secondary btn--block more-btn" onClick={() => setPicking(true)} disabled={!pool.length}>
        <Icon name="add" size="md" /> Nuevo álbum
      </button>
      {picking && <PhotoPicker title="Nuevo álbum" pool={pool} files={files} birth={child.data.birthDate} grouping="month" selected={[]} confirmLabel="Crear el álbum" onClose={() => setPicking(false)} onDone={(ids) => void createCustom(ids)} />}
    </Screen>
  )
}
