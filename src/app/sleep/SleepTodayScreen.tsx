import { Icon } from '../../ui/icons/Icon'
import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import { useChild } from '../child'
import { useLiveOrFail } from '../services'
import { useNav, useParams } from '../router'
import { handleBack } from '../../ui/back'
import { addDays, diffDays, formatDuration, parseDate, today } from '../../domain/dates'
import { sleepToday } from '../../domain/sleep'
import { dayArc, nightArc, type Arc } from '../../domain/sleepArc'
import { currentSleepDay, wasFed } from '../../domain/sleepEdit'
import { napName, sleepDayDetail, usualNapCount, type DayRow, type SleepDayDetail } from '../../domain/sleepDay'
import { formatAgeOrExpected } from '../../domain/age'
import type { Entry } from '../../domain/types'
import sleepContent from '../../content/sleep.json'
import { SleepArc } from './SleepArc'
import { arcClock, arcStatus, type ArcStatus } from './arcStatus'
import { sleepActions, useSleepSheet } from './SleepSheet'
import { guideForAge, shortOrg } from './ageGuide'
import { plural } from '../../domain/plural'
import { to } from '../../domain/paths'
import { countSleepSwipe, sleepHintPending } from './hint'

const WD = ['D', 'L', 'M', 'X', 'J', 'V', 'S']
const WEEKDAY = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

type View = 'ahora' | 'arco' | 'lista' | 'resumen'
const VIEWS: { id: Exclude<View, 'ahora'>; label: string; icon: ReactNode }[] = [
  { id: 'arco', label: 'El arco del día', icon: <Icon name="progress_activity" size="lg" /> },
  { id: 'lista', label: 'Lo apuntado, en lista', icon: <Icon name="format_list_bulleted" size="lg" /> },
  { id: 'resumen', label: 'El resumen del día', icon: <Icon name="donut_large" size="lg" /> },
]

/**
 * Un gesto de deslizar: horizontal o vertical, con un mínimo para no confundirlo con un toque o con
 * hacer scroll. «Hacia abajo» solo cuenta si la pantalla estaba arriba del todo al empezar: si no,
 * es hacer scroll.
 */
function useSwipe(on: (dir: 'left' | 'right' | 'up' | 'down') => void) {
  const start = useRef<{ x: number; y: number; top: boolean } | null>(null)
  return {
    onTouchStart: (e: TouchEvent) => {
      const scroller = (e.currentTarget as HTMLElement).closest('.screen')
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, top: !scroller || scroller.scrollTop <= 2 }
    },
    onTouchEnd: (e: TouchEvent) => {
      const s = start.current
      start.current = null
      if (!s) return
      const dx = e.changedTouches[0].clientX - s.x
      const dy = e.changedTouches[0].clientY - s.y
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) on(dx > 0 ? 'right' : 'left')
      else if (Math.abs(dy) > 72 && Math.abs(dy) > Math.abs(dx) * 1.5 && (dy < 0 || s.top)) on(dy > 0 ? 'down' : 'up')
    },
  }
}

/**
 * Sueño de hoy (S9, D30, D52, D53), en dos niveles como Napper:
 * - **Ahora**: solo para apuntar. El arco de hoy, lo que lleva dormida o despierta y el botón.
 * - Deslizando hacia abajo (o con la flecha, «Ver el día»), **el día**; otra vez hacia abajo, vuelta a «Ahora»: la fecha, la semana y tres vistas que
 *   se cambian con la barra de abajo: el arco (con el día y la noche), la lista de lo apuntado con
 *   los ratos despierta entre medias y el resumen (todo el sueño frente a la guía de su edad, sus
 *   siestas frente a las de estos días y las cifras del día). Deslizar a los lados cambia de día.
 * Las Tendencias y la Guía siguen en /sueno.
 */
export function SleepTodayScreen() {
  const child = useChild()
  const nav = useNav()
  // «?dia=»: se abre en ese día (desde el Diario), directamente en el día.
  const asked = useParams().dia
  const day = today()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  const [view, setView] = useState<View>(asked ? 'arco' : 'ahora')
  const [picked, setDate] = useState<string | null>(asked && asked <= day ? asked : null)
  const from = addDays(picked && picked < day ? picked : day, -22)
  const { data } = useLiveOrFail(({ store }) => store.list<'sleep'>({ types: ['sleep'], childId: child.id, from }), [child.id, from], ['sleep'])
  const sessions = data ?? []
  const running = sleepToday(sessions, day, now).running
  // El día de ahora: con la noche en marcha, el día en que la acostaron (D52).
  const current = currentSleepDay(sessions, now)
  const date = picked ?? current
  const ageDays = diffDays(child.data.birthDate, day)

  const goNow = () => {
    setDate(null)
    setView('ahora')
  }

  return (
    <div className="sleep-today sleep-scope" data-night data-view={view}>
      {view === 'ahora' ? (
        <NowView key="ahora" sessions={sessions} current={current} ageDays={ageDays} now={now} running={running} onBack={() => handleBack() || nav.back()} onRhythm={() => nav.push(to.sleepTrends)} onOpenDay={() => setView('arco')} />
      ) : (
        <DayView key="dia" sessions={sessions} date={date} current={current} ageDays={ageDays} now={now} running={running} view={view} setView={setView} setDate={setDate} onNow={goNow} onRhythm={() => nav.push(to.sleepTrends)} />
      )}
    </div>
  )
}

/* ── Ahora ────────────────────────────────────────────────────────────── */

function NowView({ sessions: list, current, ageDays, now, running, onBack, onRhythm, onOpenDay }: { sessions: Entry<'sleep'>[]; current: string; ageDays: number; now: Date; running: ReturnType<typeof sleepToday>['running']; onBack: () => void; onRhythm: () => void; onOpenDay: () => void }) {
  const sheet = useSleepSheet()
  const nightRunning = running?.data.kind === 'noche'
  const arc = nightRunning ? nightArc(list, current, ageDays, now) : dayArc(list, current, ageDays, now)
  const status = arcStatus({ arc, running, awakeSince: sleepToday(list, today(now), now).awakeSince, isToday: true, now })
  const acts = sleepActions(running)
  const swipe = useSwipe((dir) => {
    if (dir !== 'down') return
    countSleepSwipe()
    onOpenDay()
  })
  // La flecha hace su gesto al entrar, hasta que ya se sabe deslizar (hint.ts).
  const [hint] = useState(sleepHintPending)
  return (
    <div className="sleep-now sleep-view-enter" {...swipe}>
      <header className="sleep-today__top">
        <button className="sleep-today__icon" onClick={onBack} aria-label="Volver">
          <Icon name="chevron_left" size="lg" />
        </button>
        <span className="sleep-now__title">Ahora</span>
        <button className="sleep-today__icon" onClick={onRhythm} aria-label="Tendencias y guía">
          <Icon name="bar_chart" size="lg" />
        </button>
      </header>

      <div className="sleep-now__week-space" aria-hidden />
      <div className="sleep-now__arc">
        <SleepArc arc={arc} now={now} label={`${status.label} ${status.big ?? ''}. ${status.small ?? ''}`} onItem={(id) => sheet.open({ step: 'detail', id })}>
          <ArcCenter status={status} onEdit={running ? () => sheet.open({ step: 'detail', id: running.id }) : undefined} />
        </SleepArc>
      </div>

      <div className="sleep-today__actions">
        <button className="sleep-today__main" onClick={() => sheet.open(acts.main.req)}>
          {acts.main.icon} {acts.main.label}
        </button>
        {acts.second && (
          <button className="sleep-today__past" onClick={() => sheet.open(acts.second!.req)}>
            {acts.second.label}
          </button>
        )}
      </div>

      <button className={`sleep-now__more${hint ? ' is-hinting' : ''}`} onClick={onOpenDay} aria-label="Ver el día">
        <Icon name="expand_more" size="lg" />
      </button>
    </div>
  )
}

function ArcCenter({ status, onEdit }: { status: ArcStatus; onEdit?: () => void }) {
  return (
    <>
      <p className="arc__label">{status.label}</p>
      <p className={`arc__big ${status.big && status.big.length > 9 ? 'is-long' : ''}`} aria-hidden={!status.big}>
        {status.big ?? ' '}
      </p>
      {onEdit ? (
        <button className="arc__small arc__small--edit" onClick={onEdit} aria-label={`${status.small ?? ''}. Ver y cambiar`}>
          {status.small} <Icon name="edit" size="sm" />
        </button>
      ) : (
        <p className="arc__small">{status.small}</p>
      )}
    </>
  )
}

/* ── El día ───────────────────────────────────────────────────────────── */

function DayView({
  sessions,
  date,
  current,
  ageDays,
  now,
  running,
  view,
  setView,
  setDate,
  onNow,
  onRhythm,
}: {
  sessions: Entry<'sleep'>[]
  date: string
  current: string
  ageDays: number
  now: Date
  running: ReturnType<typeof sleepToday>['running']
  view: View
  setView: (v: View) => void
  setDate: (d: string) => void
  onNow: () => void
  onRhythm: () => void
}) {
  const child = useChild()
  const sheet = useSleepSheet()
  const day = today(now)
  const d = parseDate(date)
  const isToday = date === current
  // Semanas de lunes a domingo, con flechas o deslizando para ir a otra (sin pasar de la de hoy).
  const monday = addDays(date, -((d.getDay() + 6) % 7))
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const thisMonday = addDays(day, -((parseDate(day).getDay() + 6) % 7))
  const birthMonday = addDays(child.data.birthDate, -((parseDate(child.data.birthDate).getDay() + 6) % 7))
  const canPrev = monday > birthMonday
  const canNext = monday < thisMonday
  const goWeek = (n: -1 | 1) => {
    if (n < 0 ? !canPrev : !canNext) return
    const next = addDays(date, 7 * n)
    setDate(next > day ? day : next < child.data.birthDate ? child.data.birthDate : next)
  }
  const goDay = (n: -1 | 1) => {
    const next = addDays(date, n)
    if (next > day || next < child.data.birthDate) return
    setDate(next)
  }
  const weekSwipe = useSwipe((dir) => (dir === 'left' ? goWeek(1) : dir === 'right' ? goWeek(-1) : undefined))
  const daySwipe = useSwipe((dir) => (dir === 'left' ? goDay(1) : dir === 'right' ? goDay(-1) : undefined))
  // Como en Napper: deslizar hacia abajo va y viene entre «Ahora» y el día.
  const pageSwipe = useSwipe((dir) => dir === 'down' && onNow())
  const dayAge = diffDays(child.data.birthDate, date)
  const detail = sleepDayDetail(sessions, date, dayAge, now)

  return (
    <div className="sleep-day-view sleep-view-enter" {...pageSwipe}>
      <header className="sleep-today__top">
        <button className="sleep-today__icon" onClick={onNow} aria-label="Volver a ahora">
          <Icon name="chevron_left" size="lg" />
        </button>
        <div className="sleep-today__title">
          <h1 className="sleep-today__date">
            {isToday ? 'Hoy' : WEEKDAY[d.getDay()]} {d.getDate()} {MONTHS[d.getMonth()]}
          </h1>
          <p className="sleep-today__age">{formatAgeOrExpected(child.data, date)}</p>
        </div>
        {/* Las estadísticas, también desde el día (AN-03). */}
        <button className="sleep-today__icon" onClick={onRhythm} aria-label="Tendencias y guía">
          <Icon name="bar_chart" size="lg" />
        </button>
      </header>

      <div className="sleep-today__week" role="group" aria-label={`Semana del ${parseDate(week[0]).getDate()} ${MONTHS[parseDate(week[0]).getMonth()]} al ${parseDate(week[6]).getDate()} ${MONTHS[parseDate(week[6]).getMonth()]}`} {...weekSwipe}>
        <button className="sleep-today__step" onClick={() => goWeek(-1)} disabled={!canPrev} aria-label="Semana anterior">
          <Icon name="chevron_left" size="md" />
        </button>
        {week.map((w) => {
          const wd = parseDate(w)
          return (
            <button key={w} className="sleep-today__day" aria-pressed={w === date} aria-label={`${WEEKDAY[wd.getDay()]} ${wd.getDate()}`} disabled={w > day || w < child.data.birthDate} onClick={() => setDate(w)}>
              <span className="sleep-today__wd">{WD[wd.getDay()]}</span>
              <span className="sleep-today__dn">{wd.getDate()}</span>
            </button>
          )
        })}
        <button className="sleep-today__step" onClick={() => goWeek(1)} disabled={!canNext} aria-label="Semana siguiente">
          <Icon name="chevron_right" size="md" />
        </button>
      </div>

      <div className="sleep-day-view__body" {...daySwipe} key={`${view}-${date}`}>
        {view === 'arco' && (
          <>
            <ArcPanel sessions={sessions} date={date} isToday={isToday} ageDays={ageDays} now={now} running={running} />
            {/* Como en «Ahora»: el gesto para volver, a la vista (AN-03). Quieta: apunta a «Ahora», arriba, y el
                gesto es hacia abajo; se aprende en «Ahora». */}
            <button className="sleep-now__more" onClick={onNow} aria-label="Volver a ahora">
              <Icon name="expand_less" size="lg" />
            </button>
          </>
        )}
        {view === 'lista' && <ListPanel detail={detail} now={now} open={(id) => sheet.open({ step: 'detail', id })} />}
        {view === 'resumen' && <SummaryPanel detail={detail} sessions={sessions} date={date} dayAge={dayAge} isToday={isToday} now={now} />}
      </div>

      <nav className="sleep-tools night-glass" aria-label="Vistas del día">
        <button className="sleep-tools__round" onClick={onNow} aria-label="Volver a ahora">
          <Icon name="arrow_back" size="lg" />
        </button>
        <div className="sleep-tools__views" role="tablist">
          {VIEWS.map((v) => (
            <button key={v.id} role="tab" aria-selected={view === v.id} aria-label={v.label} onClick={() => setView(v.id)}>
              {v.icon}
            </button>
          ))}
        </div>
        <button className="sleep-tools__round" onClick={() => sheet.open({ step: 'past' })} aria-label="Apuntar un sueño pasado">
          <Icon name="add" size="lg" />
        </button>
      </nav>
    </div>
  )
}

function ArcPanel({ sessions, date, isToday, ageDays, now, running }: { sessions: Entry<'sleep'>[]; date: string; isToday: boolean; ageDays: number; now: Date; running: ReturnType<typeof sleepToday>['running'] }) {
  const sheet = useSleepSheet()
  const [modePick, setMode] = useState<'dia' | 'noche' | null>(null)
  const mode = modePick ?? (isToday && running?.data.kind === 'noche' ? 'noche' : 'dia')
  const arc: Arc = mode === 'dia' ? dayArc(sessions, date, ageDays, now) : nightArc(sessions, date, ageDays, now)
  const status = arcStatus({ arc, running: isToday ? running : null, awakeSince: isToday ? sleepToday(sessions, today(now), now).awakeSince : null, isToday, now })
  const editable = isToday && running && (mode === 'dia' || arc.night?.id === running.id)
  return (
    <div className="sleep-day-view__arc">
      <SleepArc arc={arc} now={now} label={`${mode === 'dia' ? 'El día' : 'La noche'}. ${status.label} ${status.big ?? ''}. Deslizad a los lados para cambiar de día.`} onItem={(id) => sheet.open({ step: 'detail', id })}>
        <ArcCenter status={status} onEdit={editable ? () => sheet.open({ step: 'detail', id: running!.id }) : undefined} />
        <div className="arc__switch" role="group" aria-label="Ver el día o la noche">
          <button aria-pressed={mode === 'noche'} aria-label="Noche" onClick={() => setMode('noche')}>
            <Icon name="bedtime" size="md" />
          </button>
          <button aria-pressed={mode === 'dia'} aria-label="Día" onClick={() => setMode('dia')}>
            <Icon name="light_mode" size="md" />
          </button>
        </div>
      </SleepArc>
    </div>
  )
}

const span = (from: number, to: number) => formatDuration(Math.max(0, (to - from) / 60000))

/** Lo apuntado ese día, lo más reciente arriba, con los ratos despierta entre medias (como la lista de Napper). */
function ListPanel({ detail, now, open }: { detail: SleepDayDetail; now: Date; open: (id: string) => void }) {
  if (!detail.rows.length) return <p className="sleep-list__none">Nada apuntado este día.</p>
  return (
    <ol className="sleep-list">
      {detail.rows.map((r) => (
        <li key={rowKey(r)} className={`sleep-list__row is-${r.type}`}>
          <Row r={r} now={now} open={open} />
        </li>
      ))}
    </ol>
  )
}

const rowKey = (r: DayRow) => (r.type === 'woke' ? `w${r.at}` : r.type === 'awake' ? `a${r.from}` : r.entry.id)

function Row({ r, now, open }: { r: DayRow; now: Date; open: (id: string) => void }) {
  if (r.type === 'awake')
    return (
      <p className="sleep-list__awake">
        <Icon name="wb_twilight" size="sm" /> {r.open ? `Sin dormir desde hace ${span(r.from, r.to)}` : `Sin dormir ${span(r.from, r.to)}`}
      </p>
    )
  if (r.type === 'woke')
    return (
      <div className="sleep-list__card is-woke">
        <span className="sleep-list__name">
          <Icon name="light_mode" size="md" /> Se despertó
        </span>
        <span className="sleep-list__time">{arcClock(r.at)}</span>
      </div>
    )
  const nowMs = now.getTime()
  const to = r.to ?? nowMs
  const name = r.type === 'night' ? 'Noche' : napName(r.ordinal)
  const wakes = r.entry.data.wakes ?? []
  // Lo raro de lo apuntado (D100): habla del registro, no de ella.
  const review = r.issue ? (r.issue.kind === 'overlap' ? 'se solapa con otro' : `${Math.round(r.issue.hours)} h apuntadas`) : null
  const extra = r.type === 'night' ? [r.wakes ? `${r.wakes} ${r.wakes === 1 ? 'despertar' : 'despertares'}` : null, r.feeds ? `${r.feeds} ${r.feeds === 1 ? 'toma' : 'tomas'}` : null].filter(Boolean).join(' · ') : wakes.length ? `${wakes.length} ${wakes.length === 1 ? 'despertar' : 'despertares'}` : ''
  return (
    <button className={`sleep-list__card is-${r.type}`} onClick={() => open(r.entry.id)} aria-label={`${name}, de ${arcClock(r.from)} a ${r.to ? arcClock(r.to) : 'ahora'}, ${span(r.from, to)}${extra ? `, ${extra}` : ''}${review ? `. Revisad este sueño: ${review}` : ''}. Ver y cambiar`}>
      <span className="sleep-list__name">
        {r.type === 'night' ? <Icon name="bedtime" size="md" /> : <Icon name="wb_twilight" size="md" />} {name}
      </span>
      <span className="sleep-list__time">
        {arcClock(r.from)}–{r.to ? arcClock(r.to) : 'ahora'}
      </span>
      <span className="sleep-list__sub">
        {span(r.from, to)}
        {extra && ` · ${extra}`}
      </span>
      {review && (
        <span className="sleep-list__review">
          <Icon name="error" size="sm" /> Revisad este sueño · {review}
        </span>
      )}
      {r.type === 'night' && wakes.length > 0 && (
        <span className="sleep-list__wakes">
          {wakes.map((w) => (
            <span key={w.start}>
              {arcClock(w.start)}–{w.end ? arcClock(w.end) : 'ahora'}
              {wasFed(w) ? ' · ha tomado' : ''}
            </span>
          ))}
        </span>
      )}
    </button>
  )
}

const sourceMap = new Map(sleepContent.sources.map((s) => [s.id, s]))
const listY = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`)
/** «3:05», «12:45»: cabe en el anillo. */
const hhmm = (minutes: number) => `${Math.floor(minutes / 60)}:${String(Math.round(minutes % 60)).padStart(2, '0')}`

/** El resumen del día: todo el sueño frente a la guía de su edad, sus siestas frente a las de estos días y las cifras. */
function SummaryPanel({ detail, sessions, date, dayAge, isToday, now }: { detail: SleepDayDetail; sessions: Entry<'sleep'>[]; date: string; dayAge: number; isToday: boolean; now: Date }) {
  const t = detail.totals
  const guide = guideForAge(dayAge / 30.4375)
  const ref = guide?.totalHours ?? null
  const orgs = ref ? listY([...new Set(ref.sources.map((id) => shortOrg(sourceMap.get(id)?.org ?? '')).filter(Boolean))]) : ''
  const usual = usualNapCount(sessions, date, dayAge, now)
  const napDurations = detail.naps.map((n) => Math.max(1, ((n.data.end ? new Date(n.data.end).getTime() : now.getTime()) - new Date(n.data.start).getTime()) / 60000))
  const dash = '—'
  const cells: [string, string][] = [
    ['Se despertó', detail.wokeAt ? arcClock(detail.wokeAt) : dash],
    ['Se acostó', detail.bedAt ? arcClock(detail.bedAt) : dash],
    ['De noche', t.nightMinutes != null ? formatDuration(t.nightMinutes) : dash],
    ['De día', t.napCount ? formatDuration(t.napMinutes) : dash],
    ['Despertares de noche', detail.night ? String(t.nightWakes) : dash],
    ['Tomas de noche', detail.night ? String(t.nightFeeds) : dash],
    ['Siestas', String(t.napCount)],
    ['Sin dormir en total', t.awakeMinutes != null ? formatDuration(t.awakeMinutes) : dash],
  ]
  const head = (
    <div className="sleep-sum__head">
      <h2 className="sleep-sum__title">Su día</h2>
      <p className="sleep-sum__sub">Del despertar al siguiente{isToday ? ', hasta ahora' : ''}</p>
    </div>
  )
  // Un día pasado sin nada: se dice, en vez de una ficha llena de ceros.
  if (!isToday && !detail.rows.length)
    return (
      <div className="sleep-sum">
        {head}
        <p className="sleep-list__none">Nada apuntado</p>
      </div>
    )
  return (
    <div className="sleep-sum">
      {head}
      <div className="sleep-sum__card">
        <div className="sleep-sum__ring-row">
          <Ring kind="total" value={t.sleepMinutes} band={ref ? [ref.min * 60, ref.max * 60] : null} label={hhmm(t.sleepMinutes)} />
          <div>
            <p className="sleep-sum__name">
              Todo el sueño
              {/* Un día de D52 que no dura 24 h lo dice junto a la cifra (D100). */}
              {t.dayMinutes != null && Math.abs(t.dayMinutes - 1440) >= 30 && ` · en un día de ${Math.round(t.dayMinutes / 60)} h`}
            </p>
            <p className="sleep-sum__text">{ref ? `Guía general: ${ref.min}–${ref.max} h al día (${orgs}).` : 'Siestas y noche de ese día.'}</p>
          </div>
        </div>
        <div className="sleep-sum__ring-row">
          <Ring kind="naps" parts={napDurations} label={String(t.napCount)} />
          <div>
            <p className="sleep-sum__name">
              {t.napCount === 1 ? '1 siesta' : `${t.napCount} siestas`}
              {t.napCount > 0 && ` · ${formatDuration(t.napMinutes)}`}
            </p>
            <p className="sleep-sum__text">{usual ? `En los días anteriores, ${usual.lo === usual.hi ? plural(usual.lo, 'siesta', 'siestas') : `${usual.lo}–${usual.hi} siestas`}.` : 'Cada tramo es una siesta.'}</p>
          </div>
        </div>
        <dl className="sleep-sum__grid">
          {cells.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}

const R = 34
const C = 2 * Math.PI * R

/**
 * Los anillos del resumen, al estilo de Napper:
 * - todo el sueño: la parte de las 24 horas que ha dormido, con la franja de la guía de su edad por fuera;
 * - siestas: un trozo por siesta, según lo que duró.
 */
function Ring({ kind, value = 0, band = null, parts = [], label }: { kind: 'total' | 'naps'; value?: number; band?: [number, number] | null; parts?: number[]; label: string }) {
  const arcLen = (minutes: number) => (Math.min(minutes, 1440) / 1440) * C
  let segs: { off: number; len: number }[] = []
  if (kind === 'naps' && parts.length) {
    const total = parts.reduce((a, b) => a + b, 0)
    const gap = parts.length > 1 ? 9 : 0
    let off = 0
    segs = parts.map((p) => {
      const len = Math.max(2, (p / total) * C - gap)
      const s = { off, len }
      off += len + gap
      return s
    })
  }
  const BR = R + 9
  const BC = 2 * Math.PI * BR
  return (
    <svg className={`ring ring--${kind}`} viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r={R} className="ring__track" />
      {kind === 'total' && band && (
        <circle cx="50" cy="50" r={BR} className="ring__band" strokeDasharray={`${(band[1] - band[0]) / 1440 * BC} ${BC}`} strokeDashoffset={-(band[0] / 1440) * BC} transform="rotate(-90 50 50)" />
      )}
      {kind === 'total' && value > 0 && <circle cx="50" cy="50" r={R} className="ring__value" strokeDasharray={`${arcLen(value)} ${C}`} transform="rotate(-90 50 50)" />}
      {segs.map((s) => (
        <circle key={s.off} cx="50" cy="50" r={R} className="ring__value is-nap" strokeDasharray={`${s.len} ${C}`} strokeDashoffset={-s.off} transform="rotate(-90 50 50)" />
      ))}
      <text x="50" y="50" className="ring__label">
        {label}
      </text>
    </svg>
  )
}
