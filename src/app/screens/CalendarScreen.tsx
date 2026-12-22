import { Icon } from '../../ui/icons/Icon'
import { useRef, useState } from 'react'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav, useParams } from '../router'
import { Screen } from '../../ui/Screen'
import { addDays, formatLongDate, monthName, parseDate, weekday } from '../../domain/dates'
import { useToday } from '../../ui/clock'
import { formatAge } from '../../domain/age'
import { monthGrid, plannedItems, shiftMonth, type PlannedItem } from '../../domain/calendar'
import { TIMELINE_TYPES, type Category } from '../../domain/kinds'
import { buildTimeline, categoryOfItem, type TimelineItem } from '../timeline/buildTimeline'
import { TimelineItemView } from '../timeline/TimelineItemView'
import { to } from '../../domain/paths'

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/**
 * Calendario (D44): el mes en cuadrícula con un punto por tipo de cosa en cada día. Debajo, el día
 * elegido: lo previsto (vacunas, plazos, cumplemeses) y lo apuntado, con las citas futuras.
 */
export function CalendarScreen() {
  const child = useChild()
  const nav = useNav()
  const params = useParams()
  const day = useToday()
  const [selected, setSelected] = useState(params.dia ?? day)
  const [month, setMonth] = useState(selected.slice(0, 7))
  // Abierto de un día para otro: si se miraba «hoy», se sigue mirando hoy.
  const [lastDay, setLastDay] = useState(day)
  if (lastDay !== day) {
    setLastDay(day)
    if (selected === lastDay) {
      setSelected(day)
      setMonth(day.slice(0, 7))
    }
  }
  const swipe = useRef<{ x: number; y: number } | null>(null)

  const weeks = monthGrid(month)
  const from = `${month}-01`
  const until = addDays(shiftMonth(month, 1) + '-01', -1)

  const { data, error } = useLive(
    async ({ store }) => {
      const top = await store.list({ types: TIMELINE_TYPES.filter((t) => t !== 'sleep'), childId: child.id, topLevel: true, from, to: until })
      const kids = top.length ? await store.list({ parentIn: top.map((e) => e.id) }) : []
      const sleep = await store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: addDays(from, -1), to: until })
      const [vaccines, procs] = await Promise.all([store.list<'vaccine'>({ types: ['vaccine'], childId: child.id }), store.list<'procedure'>({ types: ['procedure'], childId: child.id })])
      return { entries: [...top, ...kids], sleep, vaccines, procs }
    },
    [child.id, month],
    [...TIMELINE_TYPES, 'file'],
  )
  // Si no se puede leer, la pantalla lo dice (ErrorBoundary: la causa y la salida) en vez de un mes vacío.
  if (error) throw error

  // Lo apuntado, por día; el sueño cuenta en el día pero no lleva punto (estaría en todos).
  const byDay = new Map<string, TimelineItem[]>()
  if (data) {
    for (const m of buildTimeline(data.entries, data.sleep, child, null)) for (const d of m.days) if (d.date >= from && d.date <= until) byDay.set(d.date, d.items)
  }
  const planned = new Map<string, PlannedItem[]>()
  if (data) for (const p of plannedItems(child.data, from, until, day, data.vaccines, data.procs)) planned.set(p.date, [...(planned.get(p.date) ?? []), p])

  // Relleno, lo que ya pasó; solo el contorno, lo previsto (también una cita apuntada para otro día).
  const dotsOf = (d: string) => {
    const done = new Set<Category>((byDay.get(d) ?? []).filter((i) => i.kind !== 'sleep-day').map(categoryOfItem))
    const todo = new Set<Category>((planned.get(d) ?? []).map((p) => p.category).filter((c) => !done.has(c)))
    return [...[...done].map((c) => ({ c, planned: d > day })), ...[...todo].map((c) => ({ c, planned: true }))].slice(0, 3)
  }

  const go = (n: number) => {
    const m = shiftMonth(month, n)
    setMonth(m)
    setSelected(m === day.slice(0, 7) ? day : `${m}-01`)
  }
  const backToToday = () => {
    setMonth(day.slice(0, 7))
    setSelected(day)
  }

  const items = byDay.get(selected) ?? []
  const todo = planned.get(selected) ?? []
  const [y, m] = month.split('-').map(Number)
  const born = child.data.born !== false

  return (
    <Screen
      title="Calendario"
      actions={
        selected !== day ? (
          <button className="btn btn--ghost topbar__save" onClick={backToToday}>
            Hoy
          </button>
        ) : undefined
      }
    >
      <div className="cal">
        <div className="cal__nav">
          <button className="icon-btn" aria-label="Mes anterior" onClick={() => go(-1)}>
            <Icon name="chevron_left" size="lg" />
          </button>
          <h1 className="cal__month" aria-live="polite">
            {capitalize(monthName(m - 1))} {y}
          </h1>
          <button className="icon-btn" aria-label="Mes siguiente" onClick={() => go(1)}>
            <Icon name="chevron_right" size="lg" />
          </button>
        </div>

        <div
          className="cal__grid"
          role="group"
          aria-label={`${capitalize(monthName(m - 1))} de ${y}`}
          onTouchStart={(e) => (swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            const s = swipe.current
            swipe.current = null
            if (!s) return
            const dx = e.changedTouches[0].clientX - s.x
            const dy = e.changedTouches[0].clientY - s.y
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? -1 : 1)
          }}
        >
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal__wd" aria-hidden>
              {w}
            </span>
          ))}
          {weeks.flat().map((d, i) => {
            if (!d) return <span key={`e${i}`} aria-hidden />
            const dots = dotsOf(d)
            const count = (byDay.get(d) ?? []).length + (planned.get(d) ?? []).length
            return (
              <button
                key={d}
                type="button"
                className={`cal__day ${d === day ? 'is-today' : ''}`}
                aria-pressed={d === selected}
                aria-current={d === day ? 'date' : undefined}
                aria-label={`${weekday(d)} ${parseDate(d).getDate()}${d === day ? ', hoy' : ''}${count ? `, ${count} ${count === 1 ? 'cosa' : 'cosas'}` : ''}`}
                onClick={() => setSelected(d)}
              >
                <span className="cal__num">{parseDate(d).getDate()}</span>
                <span className="cal__dots" aria-hidden>
                  {dots.map(({ c, planned: p }) => (
                    <span key={c} className={`cal__dot cat-${c} ${p ? 'cal__dot--planned' : ''}`} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        <p className="cal__legend">
          <span className="cal__dot cal__dot--legend" aria-hidden /> Apuntado
          <span className="cal__dot cal__dot--legend cal__dot--planned" aria-hidden /> Previsto
        </p>
      </div>

      <section className="section cal-day" aria-live="polite">
        <h2 className="section__kicker">
          {selected === day ? 'Hoy, ' : `${capitalize(weekday(selected))}, `}
          {formatLongDate(selected).replace(/ de \d{4}$/, '')}
          {born && selected >= child.data.birthDate && <span className="cal-day__age"> · {formatAge(child.data.birthDate, selected).replace('Primeros días', 'primeros días')}</span>}
        </h2>

        {todo.length > 0 && (
          <ul className="list cal-day__planned">
            {todo.map((p) => (
              <li key={p.id}>
                <button className={`row cat-${p.category}`} onClick={() => nav.push(p.path)}>
                  <span className="cat-icon">{p.category === 'health' ? <Icon name="syringe" size="md" /> : p.category === 'papers' ? <Icon name="folder" size="md" /> : <Icon name="cake" size="md" />}</span>
                  <span className="row__main">
                    <span className="row__title">{p.title}</span>
                    {p.detail && <span className="row__sub">{p.detail}</span>}
                  </span>
                  <Icon name="chevron_right" size="md" className="faint" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 && (
          <div className="cal-day__items">
            {items.map((it) => (
              <TimelineItemView key={it.key} item={it} />
            ))}
          </div>
        )}

        {data && !items.length && !todo.length && <p className="muted cal-day__empty">Nada apuntado este día.</p>}

        {selected >= day && (
          <button className="btn btn--secondary btn--block cal-day__add" onClick={() => nav.push(to.create('health', { kind: 'revision', cita: true, date: selected }))}>
            <Icon name="calendar_add_on" size="md" /> Apuntar una cita {selected === day ? 'hoy' : 'este día'}
          </button>
        )}
      </section>
    </Screen>
  )
}
