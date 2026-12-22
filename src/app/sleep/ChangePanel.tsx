import type { CSSProperties } from 'react'
import { useChild } from '../child'
import { TurtlePerch } from '../assistant/TurtlePerch'
import { EmptyState } from '../../ui/Screen'
import { Icon } from '../../ui/icons/Icon'
import { formatCompactDate } from '../../domain/dates'
import { average, isRecorded, weeksUntil, wholeDays, type StatId, type Week } from '../../domain/sleepTrends'
import type { Entry, IsoDate } from '../../domain/types'
import { durShort } from './format'

const WEEKS = 8

const count = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

interface Chart {
  title: string
  /** Lo que se apila en cada barra, de abajo arriba. */
  parts: { id: StatId; kind: 'noche' | 'siesta' | 'vela'; name?: string }[]
  text: (n: number) => string
}

const CHARTS: Chart[] = [
  { title: 'Duerme al día', parts: [{ id: 'night', kind: 'noche', name: 'de noche' }, { id: 'day', kind: 'siesta', name: 'de siestas' }], text: durShort },
  { title: 'Tramo más largo de noche', parts: [{ id: 'longest', kind: 'noche' }], text: durShort },
  { title: 'Despertares por noche', parts: [{ id: 'wakes', kind: 'noche' }], text: count },
  { title: 'Tomas por noche', parts: [{ id: 'feeds', kind: 'noche' }], text: count },
  { title: 'Siestas al día', parts: [{ id: 'naps', kind: 'siesta' }], text: count },
  { title: 'Aguanta sin dormir', parts: [{ id: 'awake', kind: 'vela' }], text: durShort },
]

/** La evolución (D115): las ocho semanas que acaban en `to`, una barra por semana con su media. */
export function ChangePanel({ sessions, to, isNow, now, onNow }: { sessions: Entry<'sleep'>[]; to: IsoDate; isNow: boolean; now: Date; onNow: () => void }) {
  const child = useChild()
  const weeks = weeksUntil(sessions, to, WEEKS, child.data.birthDate, now)
  const all = weeks.flatMap((w) => w.days)
  const charts = CHARTS.map((c) => ({ ...c, values: weeks.map((w) => weekValues(w, c)) })).filter((c) => {
    if (c.values.filter((v) => v != null).length < 2) return false
    const id = c.parts[0].id
    // Sin ninguno apuntado no se sabe si no hubo o si no se apuntan.
    return id === 'feeds' ? isRecorded(all, 'feeds') : id === 'wakes' || id === 'longest' ? isRecorded(all, 'wakes') : true
  })

  if (!charts.length)
    return (
      <TurtlePerch screen="sueno">
        {isNow ? (
          <EmptyState icon={<Icon name="bar_chart" size="xl" />} title="Aún no hay con qué comparar" text="Saldrá con dos semanas apuntadas, con tres días enteros o más en cada una." />
        ) : (
          <EmptyState
            icon={<Icon name="bar_chart" size="xl" />}
            title="Poco apuntado en estas fechas"
            action={
              <button className="btn btn--secondary" onClick={onNow}>
                Volver a las últimas
              </button>
            }
          />
        )}
      </TurtlePerch>
    )
  // Desde la primera semana con algo: las de antes de empezar a apuntar serían huecos.
  const start = Math.min(...charts.map((c) => c.values.findIndex((v) => v != null)))
  const [first, ...rest] = charts.map((c, i) => <BarCard key={c.title} note={i === 0 ? 'Cada barra es la media de una semana.' : undefined} chart={{ ...c, values: c.values.slice(start) }} weeks={weeks.slice(start)} />)
  return (
    <>
      <TurtlePerch screen="sueno">{first}</TurtlePerch>
      {rest}
    </>
  )
}

/** La media de esa semana de cada parte de la barra; null si falta alguna. Si se apilan, de los mismos días, como en Semana. */
function weekValues(w: Week, c: Chart): number[] | null {
  const days = c.parts.length > 1 ? wholeDays(w.days) : w.days
  const v = c.parts.map((p) => average(days, p.id))
  return v.every((x): x is number => x != null) ? v : null
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

function BarCard({ chart, weeks, note }: { chart: Chart & { values: (number[] | null)[] }; weeks: Week[]; note?: string }) {
  const { title, parts, text, values } = chart
  const totals = values.map((v) => (v ? sum(v) : null))
  const top = Math.max(...totals.map((t) => t ?? 0)) || 1
  const known = totals.flatMap((t, i) => (t == null ? [] : [i]))
  // La cifra, en la primera y en la última: es lo que se compara. Si están muy juntas no caben las dos, y queda la última.
  const [a, b] = [known[0], known[known.length - 1]]
  const marked = b - a > 2 || weeks.length < 4 ? [a, b] : [b]
  const said = (i: number) => {
    const v = values[i]
    if (!v) return 'sin datos'
    return parts.length > 1 ? `${text(sum(v))}, ${parts.map((p, j) => `${text(v[j])} ${p.name}`).join(' y ')}` : text(sum(v))
  }
  const label = `${title}, por semanas. ${weeks.map((w, i) => `${formatCompactDate(w.from)}, ${said(i)}`).join('; ')}`
  return (
    <section className="sleep-card glass sleep-bars">
      <h2 className="sleep-card__title">{title}</h2>
      {note && <p className="sleep-card__note">{note}</p>}
      {parts.length > 1 && (
        <p className="sleep-legend" aria-hidden>
          <span>
            <span className="sleep-dot is-noche" /> Noche
          </span>
          <span>
            <span className="sleep-dot is-siesta" /> Siestas
          </span>
        </p>
      )}
      <div className="sleep-bars__plot" style={{ '--n': weeks.length } as CSSProperties} role="img" aria-label={label}>
        {/* Las cifras, en su fila: son más anchas que una barra y con la letra grande pisaban la de al lado. */}
        {marked.map((i) => (
          <span key={`v${i}`} className="sleep-bars__value" style={{ gridColumn: i + 1 }}>
            {text(totals[i]!)}
          </span>
        ))}
        {values.map((v, i) =>
          v ? (
            <span key={weeks[i].to} className="sleep-bars__bar" style={{ '--h': totals[i]! / top, gridColumn: i + 1 } as CSSProperties}>
              {parts.map((p, j) => (
                <span key={p.id} className={`is-${p.kind}`} style={{ flexGrow: v[j] }} />
              ))}
            </span>
          ) : (
            <span key={weeks[i].to} className="sleep-bars__none" style={{ gridColumn: i + 1 }} />
          ),
        )}
      </div>
      <p className="sleep-bars__axis" style={{ '--n': weeks.length } as CSSProperties} aria-hidden>
        <span>{formatCompactDate(weeks[0].from)}</span>
        <span>{formatCompactDate(weeks[weeks.length - 1].to)}</span>
      </p>
    </section>
  )
}
