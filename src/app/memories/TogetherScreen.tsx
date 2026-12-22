import { Icon } from '../../ui/icons/Icon'
import { useEffect, useRef, useState } from 'react'
import { useChild } from '../child'
import { useNav, useParams } from '../router'
import { useBackHandler } from '../../ui/back'
import { useLayer } from '../../ui/layers'
import { reducedMotion } from '../../ui/presence'
import { useFileUrl } from '../../ui/photos'
import { ageAt } from '../../domain/age'
import { altText, isLetter, memoryFields, monthOf, TOGETHER_COUNT, togetherPicks, type MemoryEntry } from '../../domain/memories'
import { diffDays, today } from '../../domain/dates'
import { dailyDays } from '../../domain/daily'
import type { Entry, FileMeta } from '../../domain/types'
import { useLive } from '../services'
import { isVideo } from '../../store/media'
import { firstVisual, memoryTitle, useFileMap, useMemories } from './parts'

/** «Tenías 3 meses»: la edad dicha a ella, sin días (D32, Mirar juntas). */
function youWere(birth: string, date: string): string {
  const a = ageAt(birth, date)
  if (a.days <= 0) return 'Acababas de nacer'
  if (a.days < 14) return `Tenías ${a.days} ${a.days === 1 ? 'día' : 'días'}`
  if (a.days < 56) return `Tenías ${a.weeks} semanas`
  if (a.months < 24) return `Tenías ${a.months} ${a.months === 1 ? 'mes' : 'meses'}`
  return `Tenías ${a.years} años`
}

/**
 * Mirar juntas (D32): sus recuerdos en grande para verlos con ella. Sin menús ni nada que se pueda
 * borrar o editar; botones grandes; no entra lo marcado «Solo para nosotros» ni las cartas.
 * Desde Recuerdos, una selección de 10 del día y «Otros 10» al final (U2-08); desde un mes, todo el mes.
 */
export function TogetherScreen() {
  const child = useChild()
  const nav = useNav()
  const params = useParams()
  const birth = child.data.birthDate
  const { data: entries, error: failed } = useMemories()
  const { data: dailyEntries, error } = useLive(({ store }) => store.list<'daily'>({ types: ['daily'], childId: child.id }), [child.id], ['daily', 'file'])
  if (failed || error) throw failed || error
  const files = useFileMap(entries && dailyEntries ? [...entries, ...dailyEntries] : entries)
  const memories = (entries ?? []).filter((e) => !isLetter(e) && !memoryFields(e).private && e.date && e.date >= birth && firstVisual(e, files))
  // Su primer mes, día a día (P-04): desde un mes, todos sus días; en los 10 del día, solo uno, que
  // cambia cada día, para que 30 caras casi iguales no llenen la selección.
  const days = [...dailyDays(dailyEntries ?? []).values()].filter((e) => !memoryFields(e).private && e.date && firstVisual(e, files))
  const startMonth = params.mes != null ? Number(params.mes) : null
  const [round, setRound] = useState(0)
  const daily = startMonth == null
  const oneDay = days.length ? [days[(diffDays('2000-01-01', today()) + 7 * round) % days.length]] : []
  const all: Slideable[] = [...memories, ...(daily ? oneDay : days)].sort((a, b) => a.date!.localeCompare(b.date!) || (a.time ?? '').localeCompare(b.time ?? ''))
  const slides = daily ? togetherPicks(all.map((e) => ({ id: e.id, date: e.date!, favorite: !!memoryFields(e).favorite, entry: e })), today(), round).map((p) => p.entry) : all
  const more = daily && all.length > TOGETHER_COUNT
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const placed = useRef(false)

  useBackHandler(true, () => nav.back())
  const root = useRef<HTMLDivElement>(null)
  useLayer(true, [root], () => nav.back())

  // Al abrir, se coloca en el mes pedido (o al principio) una sola vez, cuando ya hay fotos.
  useEffect(() => {
    if (placed.current || !slides.length || !track.current) return
    const i = startMonth != null ? Math.max(0, slides.findIndex((s) => monthOf(birth, s.date!) >= startMonth)) : 0
    track.current.scrollLeft = i * track.current.clientWidth
    setIndex(i)
    placed.current = true
  }, [slides, startMonth, birth])

  const goTo = (i: number) => {
    const el = track.current
    if (!el) return
    // Con «menos animaciones» del sistema o de la app (011), sin desplazamiento suave.
    el.scrollTo({ left: i * el.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <div ref={root} className="together" data-night="" role="dialog" aria-modal="true" aria-label="Mirar juntos">
      <button className="together__close" onClick={() => nav.back()} aria-label="Salir de Mirar juntos">
        <Icon name="close" size="xl" />
      </button>
      {entries && slides.length === 0 && <p className="together__empty">Aquí saldrán sus fotos.</p>}
      <div
        className="together__track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget
          setIndex(Math.round(el.scrollLeft / el.clientWidth))
        }}
      >
        {slides.map((e, i) => (
          <Slide key={e.id} entry={e} file={firstVisual(e, files)!} birth={birth} near={Math.abs(i - index) <= 1} />
        ))}
        {more && slides.length > 0 && (
          <section className="together__slide together__end" aria-label="Habéis visto los de hoy">
            <p className="together__age">Habéis visto los de hoy</p>
            <p className="together__text">Mañana habrá otros {TOGETHER_COUNT}.</p>
            <button
              className="together__more"
              onClick={() => {
                setRound((r) => r + 1)
                setIndex(0)
                track.current?.scrollTo({ left: 0 })
              }}
            >
              Ver otros {TOGETHER_COUNT}
            </button>
            <button className="link-btn together__exit" onClick={() => nav.back()}>
              Salir
            </button>
          </section>
        )}
      </div>
      {slides.length > 1 && (
        <div className="together__nav">
          <button className="together__btn" aria-label="Anterior" disabled={index <= 0} onClick={() => goTo(index - 1)}>
            <Icon name="chevron_left" size="xl" />
          </button>
          <span className="together__count" aria-live="polite">
            {index < slides.length ? `${index + 1} de ${slides.length}` : ''}
          </span>
          <button className="together__btn together__btn--next" aria-label="Siguiente" disabled={index >= slides.length - (more ? 0 : 1)} onClick={() => goTo(index + 1)}>
            <Icon name="chevron_right" size="xl" />
          </button>
        </div>
      )}
    </div>
  )
}

type Slideable = MemoryEntry | Entry<'daily'>

function Slide({ entry, file, birth, near }: { entry: Slideable; file: FileMeta; birth: string; near: boolean }) {
  // Solo se cargan la foto visible y sus vecinas: con cientos de fotos, la memoria no da para todas.
  const url = useFileUrl(near ? file : null, true)
  const poster = useFileUrl(near && isVideo(file) ? file : null)
  const text = entry.type === 'interview' ? '' : entry.data.text
  const title = entry.type === 'daily' ? `Su primer mes, día ${entry.data.day}` : (entry.type === 'note' && !entry.data.title) || entry.type === 'monthly' ? '' : memoryTitle(entry)
  return (
    <section className="together__slide" aria-label={youWere(birth, entry.date!)}>
      <div className="together__media">
        {isVideo(file) ? (url ? <video src={url} poster={poster ?? undefined} controls playsInline preload="metadata" /> : poster && <img src={poster} alt={altText(entry, file.id, birth)} />) : url && <img src={url} alt={altText(entry, file.id, birth)} />}
      </div>
      <p className="together__age">{youWere(birth, entry.date!)}</p>
      {title && <p className="together__title">{title}</p>}
      {text && <p className="together__text">{text}</p>}
    </section>
  )
}
