import { Icon } from '../../ui/icons/Icon'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Capacitor } from '@capacitor/core'
import { useNav, useParams } from '../router'
import { useServices } from '../services'
import { EmptyState, Screen } from '../../ui/Screen'
import { useFeedback } from '../../ui/feedback'
import { pdfFileName, savePagePdf } from '../../native/print'
import { Sheet } from '../../ui/Sheet'
import { layoutAlbum, mergeSelection, newAlbum, poolFor, recommendations, replaceInSelection, sectionsOf, YEAR_CAP, kindOf, type AlbumPage, type PoolPhoto } from '../../domain/album'
import { yearRange, chapterLabel } from '../../domain/memories'
import { today } from '../../domain/dates'
import { plural } from '../../domain/plural'
import type { AlbumData, Entry } from '../../domain/types'
import { useAlbumWorld } from './data'
import { AlbumPageView } from './AlbumPageView'
import { PhotoPicker } from './PhotoPicker'
import { PhotoSheet, SettingsSheet, TextSheet } from './sheets'

/**
 * Un álbum (D34): la vista previa es el álbum. Se toca una foto o un texto para cambiarlo, cada página
 * puede cambiar de composición o quitarse, y «Fotos del álbum» cambia la selección entera.
 * Un recomendado no se guarda hasta el primer cambio o el PDF.
 */
export function AlbumScreen() {
  const params = useParams()
  const nav = useNav()
  const { store } = useServices()
  const { toast, confirm } = useFeedback()
  const world = useAlbumWorld()
  const { child, pool, files, entries, measures, albums, dailies, letterPhotos, ready } = world
  const birth = child.data.birthDate
  const [album, setAlbum] = useState<AlbumData | null>(null)
  // Ni guardado ni recomendado (borrado en el otro móvil, o una recomendación que ya no sale): se dice, no se queda
  // cargando (revisión del 014).
  const [missing, setMissing] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(params.id ?? null)
  const [photoAt, setPhotoAt] = useState<{ page: AlbumPage; index: number } | null>(null)
  const [textOf, setTextOf] = useState<AlbumPage | null>(null)
  const [settings, setSettings] = useState(false)
  const [picking, setPicking] = useState(false)
  const [printKey, setPrintKey] = useState(0)
  const [making, setMaking] = useState(false)
  const [pdf, setPdf] = useState<{ uri: string; size: number } | null>(null)

  function fromLegacy(e: Entry<'album'>): AlbumData {
    const d = e.data
    const key = d.kind === 'year' && d.year != null ? `year:${d.year}` : null
    return { ...newAlbum(pool, { key: key ?? 'custom', kind: key ? 'year' : 'custom', title: d.title, from: d.from, to: d.to, grouping: 'month' }, birth), coverFileId: d.coverFileId ?? null }
  }

  // Al abrir: el guardado, o el recomendado montado por la app.
  useEffect(() => {
    if (!ready || album) return
    const saved = params.id ? albums.find((a) => a.id === params.id) : albums.find((a) => a.data.format === 'square21' && a.data.recommended === params.rec)
    if (saved) {
      setSavedId(saved.id)
      setAlbum(saved.data.format === 'square21' ? saved.data : fromLegacy(saved))
      return
    }
    const rec = recommendations(birth, today(), pool, child.data.sex).find((r) => r.key === params.rec)
    const legacyYear = params.year != null ? Number(params.year) : null
    if (rec) setAlbum(newAlbum(pool, rec, birth))
    else if (legacyYear != null) {
      const r = yearRange(birth, legacyYear)
      setAlbum(newAlbum(pool, { key: `year:${legacyYear}`, kind: 'year', title: chapterLabel(legacyYear), from: r.from, to: r.to, grouping: 'month' }, birth))
    } else setMissing(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando los datos están listos: después, el álbum es lo que se edita y no se vuelve a montar
  }, [ready])

  const layout = useMemo(() => (album ? layoutAlbum({ name: child.data.name, birth, birthTime: child.data.birthTime, sex: child.data.sex, today: today(), album, pool, entries, measures, dailies, letterPhotos }) : null), [album, child.data.name, birth, child.data.birthTime, child.data.sex, pool, entries, measures, dailies, letterPhotos])
  const albumPool = useMemo(() => (album ? poolFor(pool, album) : []), [pool, album])
  const prefs = album?.photo ?? {}

  // Guardar en cuanto se toca algo (el primer cambio crea el álbum).
  const saving = useRef(Promise.resolve())
  function update(patch: Partial<AlbumData>) {
    if (!album) return
    const next = { ...album, ...patch }
    setAlbum(next)
    saving.current = saving.current.then(async () => {
      if (savedIdRef.current) await store.update(savedIdRef.current, { data: next })
      else {
        const e = await store.create({ type: 'album', childId: child.id, date: next.from || today(), data: next })
        savedIdRef.current = e.id
        setSavedId(e.id)
      }
    })
    saving.current.catch(() => toast('No se pudo guardar el álbum'))
  }
  const savedIdRef = useRef(savedId)
  savedIdRef.current = savedId

  // Mientras lee, la forma de lo que viene (014): si no, la pantalla entra vacía con el PC o el móvil cargados.
  if (missing)
    return (
      <Screen title="">
        <EmptyState icon={<Icon name="link_off" size="xl" />} title="Este álbum ya no existe" />
      </Screen>
    )
  if (!ready || !album || !layout)
    return (
      <Screen title="">
        <div className="album-skel" role="status" aria-busy="true" aria-label="Abriendo">
          <span className="skeleton album-skel__title" />
          <span className="skeleton album-skel__sub" />
          <span className="skeleton album-skel__page" />
        </div>
      </Screen>
    )
  const kind = kindOf(album.recommended)
  const grouping = album.grouping ?? 'month'
  const selection = album.selection ?? []

  const sectionOfPhoto = (p: PoolPhoto) => sectionsOf(birth, [p], grouping)[0]?.key
  const candidatesFor = (page: AlbumPage, current: PoolPhoto): PoolPhoto[] => {
    if (page.template === 'cover' || page.template === 'back' || page.template === 'firsts') return albumPool
    const key = sectionOfPhoto(current)
    return albumPool.filter((p) => sectionOfPhoto(p) === key)
  }

  function setPhoto(page: AlbumPage, from: PoolPhoto, to: string) {
    if (page.template === 'cover') update({ coverFileId: to, coverStyle: 'photo' })
    else if (page.template === 'back') update({ backFileId: to })
    else if (page.template === 'firsts') toast('Esta foto sale de sus hitos')
    else update({ selection: replaceInSelection(selection, from.fileId, to) })
  }

  function cycleTemplate(page: AlbumPage) {
    const i = page.alternatives.indexOf(page.template)
    const next = page.alternatives[(i + 1) % page.alternatives.length]
    update({ variants: { ...album!.variants, [page.key]: next } })
  }

  async function createPdf() {
    update({})
    await saving.current
    setMaking(true)
    setPrintKey((k) => k + 1)
  }

  const subtitle = `${layout.pages.length} páginas · ${plural(layout.photoCount, 'foto', 'fotos')} · 21 × 21 cm`
  return (
    <Screen
      title=""
      actions={
        <button className="icon-btn" aria-label="Ajustes del álbum" onClick={() => setSettings(true)}>
          <Icon name="tune" size="lg" />
        </button>
      }
    >
      <h1 className="page-title">{album.title}</h1>
      <p className="page-subtitle">{subtitle}</p>
      <div className="album-actions">
        <button className="btn btn--secondary" onClick={() => setPicking(true)}>
          <Icon name="photo_library" size="md" /> Fotos del álbum
        </button>
      </div>
      {layout.overflow > 0 && (
        <p className="quiet-note">
          {layout.overflow} {layout.overflow === 1 ? 'foto no cabe' : 'fotos no caben'} en su mes (máximo {YEAR_CAP}) y {layout.overflow === 1 ? 'va' : 'van'} a «Más momentos».
        </p>
      )}

      <div className="album-pages">
        {layout.pages.map((page, i) => (
          <div key={page.key} className="album-page">
            <AlbumPageView page={page} files={files} prefs={prefs} mode="preview" handlers={{ onPhoto: (pg, index) => setPhotoAt({ page: pg, index }), onText: setTextOf }} />
            <div className="album-page__bar">
              <span className="album-page__label">
                {i + 1} · {page.label}
              </span>
              {page.alternatives.length > 1 && (
                <button className="link-btn" onClick={() => cycleTemplate(page)}>
                  <Icon name="shuffle" size="md" /> Otra composición
                </button>
              )}
              {page.removable && (
                <button className="icon-btn" aria-label={`Quitar la página «${page.label}»`} onClick={() => update({ hidden: [...(album.hidden ?? []), page.key] })}>
                  <Icon name="delete" size="md" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {layout.hidden.length > 0 && (
        <section className="section album-hidden" aria-labelledby="alb-hidden">
          <h2 id="alb-hidden" className="section__kicker">
            Páginas quitadas
          </h2>
          <ul className="group">
            {layout.hidden.map((p) => (
              <li key={p.key}>
                <button className="grow" onClick={() => update({ hidden: (album.hidden ?? []).filter((k) => k !== p.key) })}>
                  <span className="grow__icon">
                    <Icon name="undo" size="lg" />
                  </span>
                  <span className="grow__main">
                    <span className="grow__title">{p.label}</span>
                    <span className="grow__sub">Volver a ponerla</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="album-sticky">
        <button className="btn btn--primary btn--block" disabled={making} onClick={() => void createPdf()}>
          {making ? 'Preparando el PDF…' : 'Crear el PDF'}
        </button>
      </div>
      {pdf && (
        <Sheet
          open
          onClose={() => setPdf(null)}
          title="El PDF está listo"
          footer={
            <button className="btn btn--primary btn--block" onClick={() => void sharePdf(pdf.uri, album.title)}>
              Compartir
            </button>
          }
        >
          <p className="muted" style={{ marginTop: 0 }}>
            {layout.pages.length} páginas · {(pdf.size / 1048576).toFixed(1).replace('.', ',')} MB. Al compartirlo, sale del móvil.
          </p>
          <button className="btn btn--secondary btn--block" onClick={() => void openPdf(pdf.uri)}>
            Abrirlo
          </button>
        </Sheet>
      )}

      {photoAt && (
        <PhotoSheet
          page={photoAt.page}
          photo={photoAt.page.photos[photoAt.index]}
          index={photoAt.index}
          files={files}
          prefs={prefs}
          candidates={candidatesFor(photoAt.page, photoAt.page.photos[photoAt.index])}
          selection={selection}
          onClose={() => setPhotoAt(null)}
          onReplace={(to) => {
            setPhoto(photoAt.page, photoAt.page.photos[photoAt.index], to)
            setPhotoAt(null)
          }}
          onPrefs={(id, p) => update({ photo: { ...album.photo, [id]: { ...album.photo?.[id], ...p } } })}
          onRemove={() => {
            const pg = photoAt.page
            const p = pg.photos[photoAt.index]
            if (pg.template === 'cover') update({ coverStyle: 'illustrated' })
            else if (pg.template === 'back') update({ backFileId: null })
            else update({ selection: selection.filter((id) => id !== p.fileId) })
            setPhotoAt(null)
          }}
          onCover={(id) => {
            update({ coverFileId: id, coverStyle: 'photo' })
            toast('Es la nueva portada')
            setPhotoAt(null)
          }}
        />
      )}
      {textOf && (
        <TextSheet
          page={textOf}
          onClose={() => setTextOf(null)}
          onSave={(values) => {
            const texts = { ...album.texts }
            const patch: Partial<AlbumData> = {}
            for (const [field, value] of Object.entries(values) as [keyof AlbumPage['suggested'], string | undefined][]) {
              const k = `${textOf.key}:${field}`
              if (value == null || value === textOf.suggested[field]) delete texts[k]
              else texts[k] = value
            }
            update({ ...patch, texts })
            setTextOf(null)
          }}
        />
      )}
      {settings && (
        <SettingsSheet
          album={album}
          saved={!!savedId}
          onClose={() => setSettings(false)}
          onChange={(p) => update(p)}
          onReset={async () => {
            const ok = await confirm({ title: '¿Volver a las fotos que eligió Cuaderno?', text: 'Se pierden los cambios y las páginas quitadas. Vuestros textos se conservan.', confirm: 'Volver a empezar' })
            if (!ok) return
            const fresh = newAlbum(pool, { key: album.recommended ?? 'custom', kind, title: album.title, from: album.from, to: album.to, grouping }, birth)
            update({ selection: kind === 'custom' ? selection : fresh.selection, variants: {}, hidden: [] })
            setSettings(false)
          }}
          onDelete={async () => {
            const ok = await confirm({ title: '¿Borrar este álbum?', text: 'Las fotos siguen en Recuerdos.', confirm: 'Borrar', danger: true })
            if (!ok || !savedId) return
            await store.remove(savedId)
            setSettings(false)
            nav.back()
          }}
        />
      )}
      {picking && (
        <PhotoPicker
          title="Fotos del álbum"
          pool={albumPool}
          files={files}
          birth={birth}
          grouping={grouping}
          selected={selection}
          onClose={() => setPicking(false)}
          onDone={(ids) => {
            const next = mergeSelection(selection, new Set(ids))
            const changed = sectionsChanged(selection, next)
            update({ selection: next })
            setPicking(false)
            if (changed) toast(plural(changed, 'apartado recompuesto', 'apartados recompuestos'))
          }}
        />
      )}
      {/* En el navegador se queda montado: el diálogo de impresión lo lee después. */}
      {printKey > 0 && (making || !Capacitor.isNativePlatform()) && (
        <AlbumPrint
          key={printKey}
          pages={layout.pages}
          files={files}
          prefs={prefs}
          onReady={(ok) => {
            if (!ok) toast('Algunas fotos no se han podido cargar')
            void savePagePdf({ name: album.title || 'Álbum', fileName: pdfFileName(album.title, child.data.name), widthMm: 210, heightMm: 210 })
              .then((res) => res && setPdf(res))
              .catch(() => toast('No se pudo crear el PDF'))
              .finally(() => setMaking(false))
          }}
        />
      )}
    </Screen>
  )

  function sectionsChanged(prev: string[], next: string[]): number {
    const byId = new Map(pool.map((p) => [p.fileId, p]))
    const keyOf = (id: string) => {
      const p = byId.get(id)
      return p ? sectionOfPhoto(p) : ''
    }
    const a = new Set(prev)
    const b = new Set(next)
    const keys = new Set<string>()
    for (const id of prev) if (!b.has(id)) keys.add(keyOf(id))
    for (const id of next) if (!a.has(id)) keys.add(keyOf(id))
    return keys.size
  }
}

/** El álbum maquetado para imprimir: solo se ve al imprimir. Avisa cuando han cargado todas sus fotos. */
function AlbumPrint({ pages, files, prefs, onReady }: { pages: AlbumPage[]; files: Map<string, import('../../domain/types').FileMeta>; prefs: NonNullable<AlbumData['photo']>; onReady: (ok: boolean) => void }) {
  const total = pages.reduce((n, p) => n + p.photos.length, 0)
  const [loaded, setLoaded] = useState(0)
  const [failed, setFailed] = useState(false)
  const fired = useRef(false)
  useEffect(() => {
    if (fired.current || loaded < total) return
    fired.current = true
    // Que estén las letras y un respiro para maquetar antes del diálogo.
    void document.fonts.ready.then(() => setTimeout(() => onReady(!failed), 400))
  }, [loaded, total, failed, onReady])
  const onImg = (ok: boolean) => {
    if (!ok) setFailed(true)
    setLoaded((n) => n + 1)
  }
  return createPortal(
    <div className="album-print" aria-hidden>
      {pages.map((p) => (
        <AlbumPageView key={p.key} page={p} files={files} prefs={prefs} mode="print" onImg={onImg} />
      ))}
    </div>,
    document.body,
  )
}

/** «Compartir»: el menú de Android (Drive, WhatsApp, Archivos…). */
async function sharePdf(uri: string, title: string) {
  const { Share } = await import('@capacitor/share')
  await Share.share({ title, files: [uri], dialogTitle: 'Compartir el álbum' }).catch(() => undefined)
}

/** Abrir el PDF con el visor del móvil (desde ahí también se puede imprimir). */
async function openPdf(uri: string) {
  const { FileOpener } = await import('@capacitor-community/file-opener')
  await FileOpener.open({ filePath: uri, contentType: 'application/pdf', openWithDefault: true }).catch(() => undefined)
}
