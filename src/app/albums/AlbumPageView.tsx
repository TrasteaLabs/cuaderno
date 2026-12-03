import { Icon } from '../../ui/icons/Icon'
import type { IconName } from '../../ui/icons/names'
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useFileUrl } from '../../ui/photos'
import { formatLongDate } from '../../domain/dates'
import { geometry, innerBox, isLowRes, type Slot } from '../../domain/albumTemplates'
import type { AlbumPage, PoolPhoto } from '../../domain/album'
import type { FileMeta } from '../../domain/types'
import ramita from '../../assets/album/ramita.svg'
import conejo from '../../assets/album/conejo.svg'
import { Doodle } from './Doodle'

export type TextField = 'title' | 'text' | 'sub'

export interface PageHandlers {
  onPhoto?: (page: AlbumPage, index: number) => void
  onText?: (page: AlbumPage) => void
}

/**
 * Una página del álbum. La misma para la vista previa (se adapta al ancho) y para imprimir (21 cm):
 * todo se mide en % y en cqw (centésimas del ancho de la página).
 */
export function AlbumPageView({
  page,
  files,
  prefs,
  mode,
  handlers,
  onImg,
}: {
  page: AlbumPage
  files: Map<string, FileMeta>
  prefs: Record<string, { fx?: number; fy?: number }>
  mode: 'preview' | 'print'
  handlers?: PageHandlers
  onImg?: (ok: boolean) => void
}) {
  const geo = geometry(page.template, page.photos.map((p) => p.w / p.h))
  const editable = mode === 'preview' && !!handlers
  // Las fotos de su primer mes, día a día, se cambian en «Su primer mes», no en el álbum.
  const photo = (p: PoolPhoto, s: Slot, i: number) => (
    <SlotView key={`${p.fileId}-${i}`} slot={s} photo={p} file={files.get(p.fileId)} focal={prefs[p.fileId]} caption={s.caption ? page.captions[p.fileId] : undefined} mode={mode} onImg={onImg} onClick={editable && page.template !== 'daily' ? () => handlers!.onPhoto?.(page, i) : undefined} index={i} />
  )
  const textButton = (children: ReactNode, className: string, style?: CSSProperties) =>
    editable && handlers?.onText && (page.editable.title || page.editable.text || page.editable.sub) ? (
      <button type="button" className={`${className} ap-edit`} style={style} onClick={() => handlers.onText!(page)} aria-label={`Cambiar el texto de «${page.label}»`}>
        {children}
      </button>
    ) : (
      <div className={className} style={style}>
        {children}
      </div>
    )

  return (
    <div className={`ap ap--${page.template} ap--${page.paper}`} data-key={page.key}>
      {page.template === 'cover' && <Cover page={page} photo={page.photos[0] ? photo(page.photos[0], geo.slots[0], 0) : null} textButton={textButton} />}
      {page.template === 'back' && <Back page={page} photo={page.photos[0] ? photo(page.photos[0], geo.slots[0], 0) : null} textButton={textButton} />}
      {page.template === 'opening' &&
        textButton(
          <>
            <Heart />
            <span className="ap-opening__text">{page.text}</span>
            <Doodle kind="sun" className="ap-opening__sun" />
            {page.sub && <span className="ap-opening__sub">{page.sub}</span>}
          </>,
          'ap-opening',
        )}
      {page.template === 'opening' && <Hills />}
      {page.template === 'closing' &&
        textButton(
          <>
            <img src={ramita} alt="" className="ap-closing__ramita" />
            <span className="ap-closing__text">{page.text}</span>
            <Heart />
          </>,
          'ap-closing',
        )}
      {page.template === 'letter' && page.letter && <Letter page={page} />}
      {geo.strip && <div className="ap-strip" style={box(geo.strip)} />}
      {!['cover', 'back'].includes(page.template) && page.photos.map((p, i) => geo.slots[i] && photo(p, geo.slots[i], i))}
      {geo.title &&
        page.template !== 'firsts' &&
        page.template !== 'bleed' &&
        textButton(
          <>
            <span className={`ap-title__h${(page.title ?? '').length > 10 ? ' ap-title__h--long' : ''}`}>{page.title}</span>
            {page.text && <span className="ap-title__text">{page.text}</span>}
            {page.tag ? <span className="ap-tag">{page.tag}</span> : <Heart />}
          </>,
          `ap-title ap-title--${geo.title.align}`,
          box(geo.title),
        )}
      {page.template === 'bleed' &&
        geo.title &&
        textButton(
          <>
            <span className="ap-tape ap-tape--note" />
            <span className="ap-title__h">{page.title}</span>
            {page.text && <span className="ap-title__text">{page.text}</span>}
            {page.tag && <span className="ap-note__tag">{page.tag}</span>}
          </>,
          'ap-note',
          box(geo.title),
        )}
      {page.template === 'daily' &&
        page.days?.map((d, i) =>
          geo.slots[i] ? (
            <span key={`day-${d}`} className="ap-daynum" style={{ left: `${geo.slots[i].x + 1}%`, top: `${geo.slots[i].y + 1}%` }} aria-hidden>
              {d}
            </span>
          ) : null,
        )}
      {page.template === 'firsts' && (
        <>
          {textButton(<span className="ap-title__h">{page.title}</span>, 'ap-title ap-title--left', box(geo.title!))}
          <ul className="ap-firsts">
            {page.firsts?.map((f, i) => {
              const icon = FIRST_ICONS[f.suggestionId ?? ''] ?? 'star'
              return (
                <li key={i}>
                  <span className="ap-firsts__icon">
                    <Icon name={icon} />
                  </span>
                  <span className="ap-firsts__main">
                    <span className="ap-firsts__name">{f.title}</span>
                    <span className="ap-firsts__age">{f.age}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {page.doodles.map((d, i) => (
        <Doodle key={i} kind={d.kind} className={`ap-doodle ap-doodle--${d.color}`} style={{ left: `${d.x}%`, top: `${d.y}%`, width: `${d.s}%`, height: `${d.s}%` }} />
      ))}
    </div>
  )
}

const box = (b: { x: number; y: number; w: number; h?: number }): CSSProperties => ({ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, ...(b.h != null ? { height: `${b.h}%` } : {}) })

function Heart() {
  return (
    <svg viewBox="0 0 24 24" className="ap-heart" aria-hidden>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    </svg>
  )
}

function Hills() {
  return (
    <svg viewBox="0 0 794 230" className="ap-hills" preserveAspectRatio="none" aria-hidden>
      <path d="M130 230C230 172 340 150 440 176c90 22 170-16 280 14v40z" className="ap-hills__back" />
      <path d="M310 230c80-102 170-134 260-96 80 34 160-20 224 6v90z" className="ap-hills__front" />
    </svg>
  )
}

function SlotView({
  slot,
  photo,
  file,
  focal,
  caption,
  mode,
  onImg,
  onClick,
  index,
}: {
  slot: Slot
  photo: PoolPhoto
  file: FileMeta | undefined
  focal?: { fx?: number; fy?: number }
  caption?: string
  mode: 'preview' | 'print'
  onImg?: (ok: boolean) => void
  onClick?: () => void
  index: number
}) {
  const inner = innerBox(slot)
  const low = mode === 'preview' && file?.width && file.height ? isLowRes({ w: file.width, h: file.height }, inner) : false
  const style: CSSProperties = { ...box(slot), height: `${slot.h}%`, transform: slot.rot ? `rotate(${slot.rot}deg)` : undefined }
  const content = (
    <>
      <span className="ap-slot__photo">
        <AlbumImg file={file} full={mode === 'print'} focal={focal} onDone={onImg} />
        {low && <span className="ap-lowres">Puede verse borrosa</span>}
      </span>
      {slot.caption && <span className="ap-slot__caption">{caption}</span>}
      {slot.tape && <span className="ap-tape" />}
    </>
  )
  const cls = `ap-slot ap-slot--${slot.frame}${slot.caption ? ' ap-slot--captioned' : ''}`
  void photo
  return onClick ? (
    <button type="button" className={`${cls} ap-edit`} style={style} onClick={onClick} aria-label={`Foto ${index + 1}${caption ? `: ${caption}` : ''}. Cambiar o recolocar`}>
      {content}
    </button>
  ) : (
    <div className={cls} style={style}>
      {content}
    </div>
  )
}

/** Foto del álbum: miniatura en la vista previa y a calidad de archivo al imprimir. */
export function AlbumImg({ file, full, focal, onDone }: { file: FileMeta | undefined; full: boolean; focal?: { fx?: number; fy?: number }; onDone?: (ok: boolean) => void }) {
  const url = useFileUrl(file, full)
  const done = useRef(false)
  const finish = (ok: boolean) => {
    if (done.current) return
    done.current = true
    onDone?.(ok)
  }
  useEffect(() => {
    if (!onDone) return
    if (!file) finish(false)
    // Un archivo que no carga no debe bloquear el PDF.
    const t = setTimeout(() => finish(false), 20000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez al montar: el plazo de 20 s para no bloquear el PDF empieza al abrir y no se reinicia
  }, [])
  if (!url) return null
  return <img src={url} alt="" draggable={false} style={{ objectPosition: `${focal?.fx ?? 50}% ${focal?.fy ?? 40}%` }} onLoad={() => finish(true)} onError={() => finish(false)} />
}

function Cover({ page, photo, textButton }: { page: AlbumPage; photo: ReactNode; textButton: (c: ReactNode, cls: string) => ReactNode }) {
  return (
    <>
      {photo ?? (
        <div className="ap-cover__art">
          <img src={ramita} alt="" className="ap-cover__ramita ap-cover__ramita--l" />
          <img src={conejo} alt="" className="ap-cover__bunny" />
          <img src={ramita} alt="" className="ap-cover__ramita" />
        </div>
      )}
      <svg viewBox="0 0 794 300" className="ap-wave" preserveAspectRatio="none" aria-hidden>
        <path d="M0 92C190 28 390 128 794 58v242H0z" />
      </svg>
      {textButton(
        <>
          <span className={`ap-cover__name${(page.title ?? '').length > 9 ? ' ap-cover__name--long' : ''}`}>{page.title}</span>
          {page.sub && <span className="ap-cover__sub">{page.sub}</span>}
        </>,
        'ap-cover__text',
      )}
      <img src={ramita} alt="" className="ap-cover__corner" />
    </>
  )
}

function Back({ page, photo, textButton }: { page: AlbumPage; photo: ReactNode; textButton: (c: ReactNode, cls: string) => ReactNode }) {
  return (
    <>
      {photo ?? <img src={ramita} alt="" className="ap-back__ramita" />}
      {textButton(
        <>
          <span className="ap-tape ap-tape--note" />
          <span className="ap-note__text">{page.text}</span>
          <Heart />
        </>,
        photo ? 'ap-note ap-note--back' : 'ap-back__text',
      )}
    </>
  )
}

function Letter({ page }: { page: AlbumPage }) {
  const l = page.letter!
  const text = l.data.text ?? ''
  const size = text.length > 1100 ? 'ap-letter--xs' : text.length > 600 ? 'ap-letter--s' : ''
  return (
    <div className={`ap-letter ${size}`}>
      <span className="ap-tape ap-tape--note" />
      {l.date && <span className="ap-letter__date">{formatLongDate(l.date)}</span>}
      {l.data.title && <span className="ap-letter__title">{l.data.title}</span>}
      <span className="ap-letter__text">{text}</span>
      {l.data.author && <span className="ap-letter__sign">{l.data.author}</span>}
    </div>
  )
}

const FIRST_ICONS: Record<string, IconName> = {
  'primera-sonrisa': 'sentiment_satisfied',
  'primera-carcajada': 'sentiment_satisfied',
  'sostiene-cabeza': 'child_care',
  'primer-giro': 'sync',
  'primer-diente': 'dentistry',
  'se-sienta': 'child_care',
  'primera-papilla': 'restaurant',
  gatea: 'footprint',
  'se-pone-de-pie': 'accessibility_new',
  'primera-palabra': 'sms',
  'primeros-pasos': 'footprint',
  'dice-mama-papa': 'sms',
  'primer-bano': 'bathtub',
  'primer-paseo': 'light_mode',
  'primera-noche-entera': 'bedtime',
  'primer-viaje': 'flight',
  'primera-playa': 'umbrella',
  'primer-corte-pelo': 'content_cut',
  'primer-dia-guarde': 'backpack',
  'primer-cumple': 'cake',
  aplaude: 'celebration',
  'dice-adios': 'waving_hand',
  'come-sola': 'restaurant',
  'primeros-zapatos': 'steps',
}
