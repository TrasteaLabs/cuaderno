import { Icon } from '../../ui/icons/Icon'
import { useChild } from '../child'
import { useNav, useParams } from '../router'
import { Screen } from '../../ui/Screen'
import { Photo } from '../../ui/photos'
import { ageAt } from '../../domain/age'
import { formatShortDate, today } from '../../domain/dates'
import { altText, chapterMonths, chaptersOf, chapterShort, monthCover, monthLabel, monthOfEntry, monthRange } from '../../domain/memories'
import { Mosaic, useFileMap, useMemories } from './parts'
import { to } from '../../domain/paths'
import { plural } from '../../domain/plural'

/** Mes a mes: un capítulo por año, con sus meses en una cuadrícula de tres columnas (D32). */
export function MonthsScreen() {
  const child = useChild()
  const nav = useNav()
  const params = useParams()
  const birth = child.data.birthDate
  const day = today()
  const { data: entries } = useMemories()
  const files = useFileMap(entries)
  const all = entries ?? []
  const current = ageAt(birth, day).months
  const chapters = chaptersOf(birth, day, all)
  const chapter = params.cap != null ? Number(params.cap) : Math.floor(current / 12)
  const months = chapter >= 0 ? chapterMonths(chapter, current) : []
  const byMonth = new Map<number, typeof all>()
  for (const e of all) {
    if (!e.date && e.type !== 'monthly') continue
    const n = monthOfEntry(birth, e)
    if (!byMonth.has(n)) byMonth.set(n, [])
    byMonth.get(n)!.push(e)
  }
  const withPhoto = months.filter((n) => all.some((e) => e.type === 'monthly' && e.data.month === n)).length
  // En el primer año, «Recién nacida» va como portada del capítulo, a todo el ancho.
  const cover = chapter === 0 ? 0 : null
  const grid = months.filter((n) => n !== cover)

  return (
    <Screen title="Mes a mes">
      <h1 className="page-title">Mes a mes</h1>
      {chapter >= 0 && <p className="page-subtitle">{withPhoto} de {months.length} {months.length === 1 ? 'mes' : 'meses'} con su foto</p>}

      {chapters.length > 1 && (
        <div className="chips chips--scroll months-chapters" role="group" aria-label="Capítulo">
          {chapters.map((c) => (
            <button key={c} className="chip" aria-pressed={c === chapter} onClick={() => nav.replace(to.chapter(c))}>
              {chapterShort(c)}
            </button>
          ))}
        </div>
      )}

      {chapter < 0 ? (
        <Mosaic entries={all.filter((e) => e.date && e.date < birth)} files={files} birth={birth} />
      ) : (
        <>
          {cover != null && <MonthCell n={cover} entries={byMonth.get(cover) ?? []} files={files} birth={birth} wide />}
          <div className="months-grid">
            {grid.map((n) => (
              <MonthCell key={n} n={n} entries={byMonth.get(n) ?? []} files={files} birth={birth} />
            ))}
          </div>
        </>
      )}
    </Screen>
  )
}

function MonthCell({ n, entries, files, birth, wide = false }: { n: number; entries: ReturnType<typeof useMemories>['data'] & object; files: ReturnType<typeof useFileMap>; birth: string; wide?: boolean }) {
  const nav = useNav()
  const cover = monthCover(n, entries)
  const file = cover ? files.get(cover.fileId) : null
  const coverEntry = cover ? entries.find((e) => e.id === cover.entryId) : null
  const range = monthRange(birth, n)
  const count = entries.length
  const label = monthLabel(n)
  const aria = cover?.isMonthly ? `${label}, foto del mes del ${formatShortDate(range.from)}. ${plural(count, 'recuerdo', 'recuerdos')}. Abrir su página` : `${label}, sin foto del mes, ${count} ${count === 1 ? 'recuerdo' : 'recuerdos'}. Abrir su página`
  return (
    <button className={wide ? 'month-cell month-cell--wide' : 'month-cell'} onClick={() => nav.push(to.month(n))} aria-label={aria}>
      {file ? (
        <span className="month-cell__media">
          <Photo file={file} className="month-cell__photo" alt={coverEntry ? altText(coverEntry, file.id, birth) : ''} />
          {!cover?.isMonthly && (
            <span className="month-cell__add" aria-hidden>
              <Icon name="add" size="sm" />
            </span>
          )}
        </span>
      ) : (
        <span className="month-cell__empty" aria-hidden>
          <Icon name="add" size="lg" />
          <span>Foto del mes</span>
          {count > 0 && <span>{count} {count === 1 ? 'recuerdo' : 'recuerdos'}</span>}
        </span>
      )}
      <span className="month-cell__label">{label}</span>
      <span className="month-cell__date">{formatShortDate(range.from)}</span>
    </button>
  )
}
