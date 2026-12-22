import { Icon } from '../../ui/icons/Icon'
import { DAILY_DAYS, dailyCover, dailyDays } from '../../domain/daily'
import { useState } from 'react'
import { useChild } from '../child'
import { useNav } from '../router'
import { Sheet } from '../../ui/Sheet'
import { TabHeader } from '../../ui/TabHeader'
import { Photo, useFiles } from '../../ui/photos'
import { useLive } from '../services'
import { ageAt, formatAge } from '../../domain/age'
import { formatLongDate, formatShortDate, today } from '../../domain/dates'
import {
  altText,
  chapterLabel,
  highlightOf,
  INTERVIEW_FROM_AGE,
  isLetter,
  isMoment,
  isSealed,
  memoryFiles,
  monthCover,
  monthLabel,
  monthOfEntry,
  monthRange,
  ofAge,
  onThisDay,
  yearsAgoLabel,
  type Highlight,
} from '../../domain/memories'
import type { FileMeta } from '../../domain/types'
import { isAudio } from '../../store/media'
import { firstVisual, memoryTitle, useFileMap, useMemories } from '../memories/parts'
import { ThumbRow } from '../../ui/rows'
import { useToday } from '../../ui/clock'
import { to } from '../../domain/paths'
import { plural } from '../../domain/plural'
import { photoTitle } from '../memories/photoTitle'
import { TurtlePerch } from '../assistant/TurtlePerch'

/**
 * Recuerdos (D32): un índice. Arriba, un solo destacado (la foto del mes que falta, «Tal día como
 * hoy» o lo último guardado); debajo, cada apartado con su miniatura y una línea de estado.
 */
export function RecuerdosScreen() {
  const child = useChild()
  const nav = useNav()
  const day = useToday()
  const birth = child.data.birthDate
  const born = child.data.born !== false
  const { data: entries } = useMemories()
  const files = useFileMap(entries)
  const all = entries ?? []

  const age = ageAt(birth, day)
  const current = born ? age.months : -1
  const moments = all.filter(isMoment)
  const milestones = all.filter((e) => e.type === 'milestone')
  const letters = all.filter(isLetter)
  const sealed = letters.filter((l) => isSealed(l, day)).length
  const interviews = all.filter((e) => e.type === 'interview')
  const monthlies = all.filter((e) => e.type === 'monthly')
  const voices = all.flatMap((e) => memoryFiles(e).map((id) => files.get(id)).filter((f): f is FileMeta => !!f && isAudio(f)))
  const thisMonth = born ? all.filter((e) => monthOfEntry(birth, e) === current) : []
  const thisCover = born ? monthCover(current, thisMonth) : null
  const lastOf = <T,>(xs: T[]) => xs[xs.length - 1]
  const lastMomentWithPhoto = [...moments].reverse().find((e) => firstVisual(e, files))
  const lastMilestone = lastOf(milestones)
  const highlight = born && entries ? highlightOf(birth, day, all) : null
  const monthsWithPhoto = new Set(monthlies.map((m) => m.data.month)).size
  // Su primer mes, día a día (U3-05): mientras dura y después, si tiene fotos.
  const { data: dailies } = useLive(({ store }) => store.list<'daily'>({ types: ['daily'], childId: child.id }), [child.id], ['daily'])
  const firstMonth = dailyDays(dailies ?? [])
  const lastDaily = [...firstMonth.values()].sort((a, b) => b.data.day - a.data.day)[0]
  const { data: dailyCoverMeta } = useFiles(lastDaily ? [dailyCover(lastDaily)!] : [])
  const showDaily = born && (age.days < 60 || firstMonth.size > 0)

  return (
    <div>
      <TabHeader title="Recuerdos" sub={born && `${chapterLabel(Math.floor(current / 12))} · ${formatAge(birth, day)}`} />
      <div className="screen__body">
        {/* La tortuga (005) se apoya en el destacado; sus aletas pisan 4 px de la foto, que no es texto. */}
        {entries && <TurtlePerch screen="recuerdos">{born ? <HighlightBlock h={highlight} files={files} /> : <ExpectingBlock />}</TurtlePerch>}

        <section className="section" aria-labelledby="rec-libro">
          <h2 id="rec-libro" className="section__kicker">
            Su libro
          </h2>
          <ul className="group">
            {born && (
              <ThumbRow
                file={thisCover ? files.get(thisCover.fileId) : null}
                icon={<Icon name="calendar_month" size="lg" />}
                title={`Este mes: ${monthLabel(current).toLowerCase()}`}
                sub={thisMonth.length ? `${thisMonth.length} ${thisMonth.length === 1 ? 'recuerdo' : 'recuerdos'} desde el ${formatShortDate(monthRange(birth, current).from).replace(/ \d{4}$/, '')}` : undefined}
                onClick={() => nav.push(to.month(current))}
              />
            )}
            {showDaily && (
              <ThumbRow
                file={dailyCoverMeta?.[0] ?? null}
                icon={<Icon name="grid_view" size="lg" />}
                title="Su primer mes, día a día"
                sub={`${firstMonth.size} de ${DAILY_DAYS} días`}
                onClick={() => nav.push(to.firstMonth)}
              />
            )}
            {born && (
              <ThumbRow
                file={monthlies.length ? files.get(memoryFiles(lastOf(monthlies))[0]) : null}
                icon={<Icon name="photo_frame" size="lg" />}
                title="Mes a mes"
                sub={`${monthsWithPhoto} de ${current + 1} ${current === 0 ? 'mes' : 'meses'} con su foto`}
                onClick={() => nav.push(to.months)}
              />
            )}
            <ThumbRow
              file={lastMomentWithPhoto ? firstVisual(lastMomentWithPhoto, files) : null}
              icon={<Icon name="photo_library" size="lg" />}
              title="Momentos"
              sub={moments.length ? `${moments.length} · el último, ${formatShortDate(lastOf(moments).date!)}` : undefined}
              onClick={() => nav.push(to.moments)}
            />
            <ThumbRow
              file={lastMilestone ? firstVisual(lastMilestone, files) : null}
              icon={<Icon name="star" size="lg" />}
              title="Su desarrollo"
              sub={milestones.length ? `${milestones.length} ${milestones.length === 1 ? 'hito' : 'hitos'} · el último, ${memoryTitle(lastMilestone!).toLowerCase()}` : undefined}
              onClick={() => nav.push(to.milestones)}
            />
            <ThumbRow
              icon={<Icon name="mail" size="lg" />}
              title={`Cartas para ${child.data.name}`}
              sub={letters.length ? `${letters.length} ${letters.length === 1 ? 'carta' : 'cartas'}${sealed ? ` · ${sealed} ${sealed === 1 ? 'cerrada' : 'cerradas'}` : ''}` : undefined}
              onClick={() => nav.push(to.letters)}
            />
            <ThumbRow
              icon={<Icon name="mic" size="lg" />}
              title="Su voz"
              sub={voices.length ? `${voices.length} ${voices.length === 1 ? 'grabación' : 'grabaciones'}` : undefined}
              onClick={() => nav.push(to.voice)}
            />
            {(age.years >= INTERVIEW_FROM_AGE - 1 || interviews.length > 0) && born && (
              <ThumbRow icon={<Icon name="mic" size="lg" />} title="Entrevistas de cumpleaños" sub={interviews.length ? `${interviews.length} · la ${ofAge(lastOf(interviews).data.age, 'de los')}` : undefined} onClick={() => nav.push(to.interviews)} />
            )}
          </ul>
        </section>

        {born && (
          <section className="section" aria-labelledby="rec-mirar">
            <h2 id="rec-mirar" className="section__kicker">
              Para mirar y guardar
            </h2>
            <ul className="group">
              <ThumbRow icon={<Icon name="slideshow" size="lg" />} title="Mirar juntos" onClick={() => nav.push(to.together)} />
              <ThumbRow icon={<Icon name="photo_album" size="lg" />} title="Álbumes" onClick={() => nav.push(to.albums)} />
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}

/** Antes de nacer: lo único que tiene sentido es escribirle. */
function ExpectingBlock() {
  const nav = useNav()
  return (
    <section className="rec-hl rec-hl--empty">
      <p className="rec-hl__kicker">Mientras llega</p>
      <p className="rec-hl__title">Su libro empieza con vuestras palabras</p>
      <p className="muted">Cuando nazca, aquí estarán sus meses.</p>
      <div className="btn-row">
        <button className="btn btn--primary" onClick={() => nav.push(to.create('note', { letter: true }))}>
          Escribirle una carta
        </button>
        <button className="btn btn--secondary" onClick={() => nav.push(to.create('note'))}>
          Nuevo momento
        </button>
      </div>
    </section>
  )
}

function HighlightBlock({ h, files }: { h: Highlight | null; files: Map<string, FileMeta> }) {
  const nav = useNav()
  const child = useChild()
  const birth = child.data.birthDate
  const [moreOpen, setMoreOpen] = useState(false)
  const { data: entries } = useMemories()

  if (!h) {
    return (
      <section className="rec-hl rec-hl--empty">
        <p className="rec-hl__kicker">Su libro</p>
        <p className="rec-hl__title">Empieza con una foto</p>
        <button className="btn btn--primary" onClick={() => nav.push(to.create('note'))}>
          <Icon name="add" size="md" /> Nuevo momento
        </button>
      </section>
    )
  }

  if (h.kind === 'monthly') {
    const isToday = h.date === today()
    return (
      <section className="rec-hl rec-hl--monthly" aria-labelledby="rec-hl-t">
        <p className="rec-hl__kicker">{isToday ? `Hoy cumple ${plural(h.month, 'mes', 'meses')}` : `Cumplió ${monthLabel(h.month)} el ${formatShortDate(h.date).replace(/ \d{4}$/, '')}`}</p>
        <p id="rec-hl-t" className="rec-hl__title">
          {photoTitle(h.month, null)}
        </p>
        <div className="btn-row">
          <button className="btn btn--primary" onClick={() => nav.push(to.camera({ mes: h.month }))}>
            <Icon name="photo_camera" size="md" /> Hacerla
          </button>
          <button className="btn btn--secondary" onClick={() => nav.push(to.create('monthly', { month: h.month, date: h.date }))}>
            Elegir una
          </button>
        </div>
      </section>
    )
  }

  const entry = h.kind === 'past' ? h.memory.entry : h.entry
  const visual = firstVisual(entry, files)
  const kicker = h.kind === 'past' ? `Tal día como hoy · ${yearsAgoLabel(h.memory.yearsAgo).toLowerCase()}` : 'Lo último que guardasteis'
  const others = h.kind === 'past' && entries ? onThisDay(entries, today()).slice(1) : []
  return (
    <section className="rec-hl" aria-labelledby="rec-hl-t">
      <button className="rec-hl__open" onClick={() => nav.push(to.entry(entry.id))}>
        {visual && <Photo file={visual} full className="rec-hl__photo" alt={altText(entry, visual.id, birth)} />}
        <span className="rec-hl__text">
          <span className="rec-hl__kicker">{kicker}</span>
          <span id="rec-hl-t" className="rec-hl__title">
            {memoryTitle(entry)}
          </span>
          <span className="rec-hl__sub">
            {[entry.date && formatLongDate(entry.date), entry.date && entry.date >= birth ? formatAge(birth, entry.date) : null, (entry.data as { author?: string }).author ? `lo apuntó ${(entry.data as { author?: string }).author!.toLowerCase()}` : null].filter(Boolean).join(' · ')}
          </span>
        </span>
      </button>
      {others.length > 0 && (
        <button className="link-btn rec-hl__more" onClick={() => setMoreOpen(true)}>
          {others.length === 1 ? 'Otro recuerdo de este día' : `${others.length} recuerdos más de este día`}
        </button>
      )}
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Tal día como hoy">
        <ul className="group">
          {others.map((p) => (
            <ThumbRow
              key={p.entry.id}
              file={firstVisual(p.entry, files)}
              icon={<Icon name="star" size="lg" />}
              title={memoryTitle(p.entry)}
              sub={`${yearsAgoLabel(p.yearsAgo)} · ${formatShortDate(p.entry.date!)}`}
              onClick={() => {
                setMoreOpen(false)
                nav.push(to.entry(p.entry.id))
              }}
            />
          ))}
        </ul>
      </Sheet>
    </section>
  )
}

