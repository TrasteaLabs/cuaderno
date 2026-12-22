import { Icon } from '../../ui/icons/Icon'
import { birthPhotoOf } from '../screens/birth'
import { filesOf, measurementSummary, summarize, TYPE_CATEGORY } from '../../domain/kinds'
import { specOf } from '../../domain/types/registry'
import { formatDuration } from '../../domain/dates'
import { iconFor } from '../../ui/icons'
import { durShort } from '../sleep/format'
import { Photo, useFiles } from '../../ui/photos'
import { useNav } from '../router'
import { moduleOf, type TypeTimeline } from '../types/registry'
import type { TimelineItem } from './buildTimeline'
import type { AnyEntry } from '../../domain/types'
import { to } from '../../domain/paths'
import { plural } from '../../domain/plural'
import { isAudio, isImage, isVideo } from '../../store/media'
import { keep } from '../../ui/text'
import './timeline.css'

/** Un elemento del Diario: icono de categoría, título, detalle y fotos. Sin tarjetas. */
export function TimelineItemView({ item, showTime = true }: { item: TimelineItem; showTime?: boolean }) {
  const nav = useNav()

  // El sueño, en una línea fina (P-03, D50): está casi todos los días y no debe tapar lo demás.
  if (item.kind === 'sleep-day') {
    return (
      <button
        className="tl-item tl-item--quiet cat-sleep"
        onClick={() => nav.push(to.sleep({ dia: item.date }))}
        aria-label={`Sueño: ${formatDuration(item.totalMinutes)} en total, ${item.naps > 0 ? `${item.naps} siesta${item.naps === 1 ? '' : 's'}` : 'sin siestas'}${item.nightMinutes > 0 ? `, noche ${formatDuration(item.nightMinutes)}` : ''}`}
      >
        <span className="tl-item__icon">
          <Icon name="bed" size="sm" />
        </span>
        <span className="tl-item__line" aria-hidden>
          <span className="tl-item__strong">Sueño {durShort(item.totalMinutes)}</span>
          {' · '}
          {item.naps > 0 ? `${item.naps} siesta${item.naps === 1 ? '' : 's'}` : 'sin siestas'}
          {item.nightMinutes > 0 ? ` · noche ${durShort(item.nightMinutes)}` : ''}
        </span>
      </button>
    )
  }

  if (item.kind === 'birth') {
    return <BirthItem item={item} />
  }

  const e = item.entry
  const day = moduleOf(e.type).timeline?.day
  if (item.same && day) return <DayItem item={item} same={item.same} day={day} showTime={showTime} />
  const { title, subtitle } = summarize(e)
  const icon = iconFor(e)
  const cat = TYPE_CATEGORY[e.type]
  const row = moduleOf(e.type).timeline
  const childLine = item.children.length ? keep(childrenSummary(e, item.children)) : null
  const fileIds = filesOf(e)
  const special = row?.special?.(e) ?? false
  const letter = row?.letter?.(e) ?? false

  return (
    <button className={`tl-item cat-${cat} ${special ? 'tl-item--special' : ''}`} onClick={() => nav.push(to.entry(e.id))}>
      <span className="tl-item__icon">
        <Icon name={icon} size="md" />
      </span>
      <span className="tl-item__main">
        <span className="tl-item__title">{title}</span>
        {letter ? <span className="tl-item__letter">{subtitle}</span> : subtitle && <span className="tl-item__sub">{subtitle}</span>}
        {childLine && <span className="tl-item__sub">{childLine}</span>}
        {fileIds.length > 0 && <ItemPhotos ids={fileIds} />}
      </span>
      {showTime && item.time && <span className="tl-item__time">{item.time}</span>}
    </button>
  )
}

/** Los de un mismo día en una fila (las palabras): abre su lista, no uno de ellos. */
function DayItem({ item, same, day, showTime }: { item: TimelineItem & { kind: 'entry' }; same: AnyEntry[]; day: NonNullable<TypeTimeline['day']>; showTime: boolean }) {
  const nav = useNav()
  const icon = iconFor(item.entry)
  return (
    <button className={`tl-item cat-${TYPE_CATEGORY[item.entry.type]}`} onClick={() => nav.push(day.target(same))}>
      <span className="tl-item__icon">
        <Icon name={icon} size="md" />
      </span>
      <span className="tl-item__main">
        <span className="tl-item__title">{day.title(same)}</span>
      </span>
      {showTime && item.time && <span className="tl-item__time">{item.time}</span>}
    </button>
  )
}

/** Lo que se apuntó con él (de una visita: sus medidas, sus vacunas y sus medicinas), en el orden de sus tipos. */
function childrenSummary(parent: AnyEntry, children: AnyEntry[]): string {
  const types = specOf(parent.type).childTypes ?? []
  return types.flatMap((t) => moduleOf(t).timeline?.inParent?.(children.filter((c) => c.type === t)) ?? []).join(' · ')
}

function ItemPhotos({ ids }: { ids: string[] }) {
  const { data } = useFiles(ids)
  if (!data?.length) return null
  const images = data.filter(isImage)
  const videos = data.filter(isVideo).length
  const audios = data.filter(isAudio).length
  const docs = data.length - images.length - videos - audios
  const others = [videos && plural(videos, 'vídeo', 'vídeos'), audios && plural(audios, 'grabación', 'grabaciones'), docs && plural(docs, 'documento', 'documentos')].filter(Boolean)
  return (
    <span className={`tl-photos tl-photos--${Math.min(images.length, 3)}`}>
      {images.slice(0, 3).map((f, i) => (
        <span key={f.id} className="tl-photos__cell">
          <Photo file={f} className="tl-photos__img" />
          {i === 2 && ids.length > 3 && <span className="tl-photos__more">+{ids.length - 3}</span>}
        </span>
      ))}
      {images.length === 0 && <span className="tag">{others.join(' · ')}</span>}
    </span>
  )
}

function BirthItem({ item }: { item: Extract<TimelineItem, { kind: 'birth' }> }) {
  const nav = useNav()
  const c = item.child.data
  const photo = birthPhotoOf(c)
  const { data } = useFiles(photo ? [photo] : [])
  const facts = measurementSummary({ weightKg: c.birthWeightKg, lengthCm: c.birthLengthCm, headCm: c.birthHeadCm })
  return (
    <button className="tl-item tl-item--special cat-memory" onClick={() => nav.push(to.profile)}>
      <span className="tl-item__icon">
        <Icon name="child_care" size="md" />
      </span>
      <span className="tl-item__main">
        <span className="tl-item__title">Nace {c.name}</span>
        {(facts || c.birthPlace) && <span className="tl-item__sub">{[facts, c.birthPlace].filter(Boolean).join(' · ')}</span>}
        {data?.[0] && (
          <span className="tl-photos tl-photos--1">
            <span className="tl-photos__cell">
              <Photo file={data[0]} className="tl-photos__img" />
            </span>
          </span>
        )}
      </span>
      {item.time && <span className="tl-item__time">{item.time}</span>}
    </button>
  )
}
