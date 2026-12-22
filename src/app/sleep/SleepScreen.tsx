import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from 'react'
import { useChild } from '../child'
import { useParams } from '../router'
import { useLiveOrFail } from '../services'
import { Icon } from '../../ui/icons/Icon'
import { PageHead, Screen } from '../../ui/Screen'
import { addDays, diffDays, formatCompactDate, formatFieldDate, parseDate, today } from '../../domain/dates'
import { currentSleepDay } from '../../domain/sleepEdit'
import { lastWholeDay, WEEK } from '../../domain/sleepTrends'
import type { IsoDate } from '../../domain/types'
import { useSleepSheet } from './SleepSheet'
import { SleepGuideScreen } from './SleepGuideScreen'
import { DayPanel } from './DayPanel'
import { WeekPanel } from './WeekPanel'
import { ChangePanel } from './ChangePanel'
import './sleep.css'

type View = 'dia' | 'semana' | 'evolucion'
const VIEWS: { id: View; label: string; step: number; prev: string; next: string }[] = [
  { id: 'dia', label: 'Día', step: 1, prev: 'Día anterior', next: 'Día siguiente' },
  { id: 'semana', label: 'Semana', step: WEEK, prev: 'Semana anterior', next: 'Semana siguiente' },
  { id: 'evolucion', label: 'Evolución', step: 8 * WEEK, prev: 'Ocho semanas antes', next: 'Ocho semanas después' },
]

/** Lo que se lee de más por detrás de lo que se ve: la semana de antes, para comparar, y las dos que mira lo que viene. */
const MARGIN_DAYS = 24

/** «15–21 dic», «29 nov – 5 dic». */
function spanText(from: IsoDate, to: IsoDate, now: Date): string {
  if (from >= to) return formatCompactDate(to, now)
  const sameMonth = from.slice(0, 7) === to.slice(0, 7)
  return sameMonth ? `${parseDate(from).getDate()}–${formatCompactDate(to, now)}` : `${formatCompactDate(from, now)} – ${formatCompactDate(to, now)}`
}

/**
 * Sueño (D115), una sola pantalla con lo apuntado a tres distancias y el mismo control de fechas en las tres:
 * - **Día**: lo de ahora, los botones para apuntar y lo apuntado ese día.
 * - **Semana**: sus siete últimos días enteros, con su media y lo habitual.
 * - **Evolución**: las ocho últimas semanas, una al lado de otra.
 * Lo general para su edad va aparte, en la guía. Todo describe lo que ha pasado; nada dice lo que «toca» (D19).
 */
export function SleepScreen() {
  const born = useChild().data.born !== false
  return born ? <Sleep /> : <SleepGuideScreen />
}

function Sleep() {
  const child = useChild()
  const sheet = useSleepSheet()
  const params = useParams()
  const birth = child.data.birthDate
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  const day = today(now)

  const [view, setView] = useState<View>(() => VIEWS.find((v) => v.id === params.vista)?.id ?? 'dia')
  // El último día que se ve en cada vista; null, el de ahora.
  const [ends, setEnds] = useState<Record<View, IsoDate | null>>(() => ({ dia: params.dia && params.dia <= day ? params.dia : null, semana: null, evolucion: null }))
  const { step, prev, next } = VIEWS.find((v) => v.id === view)!

  // De ocho en ocho semanas, para no leer otra vez con cada flecha.
  const asked = ends[view] && ends[view] < day ? diffDays(ends[view], day) : 0
  const from = addDays(day, -(Math.ceil((asked + 1) / (8 * WEEK)) * 8 * WEEK + 8 * WEEK + MARGIN_DAYS))
  const { data } = useLiveOrFail(({ store }) => store.list<'sleep'>({ types: ['sleep'], childId: child.id, from }), [child.id, from], ['sleep'])

  const latest = data ? (view === 'dia' ? currentSleepDay(data, now) : lastWholeDay(data, now)) : day
  // El día que nace, ni la víspera ni la semana de antes.
  const last = latest < birth ? birth : latest
  const end = ends[view] && ends[view] < last ? ends[view] : last
  const start = addDays(end, 1 - step)
  const canPrev = start > birth
  const canNext = end < last
  const setEnd = (v: View, d: IsoDate | null) => setEnds((e) => ({ ...e, [v]: d }))
  // Cuando lo que se ha tocado desaparece o se apaga (un día de la semana, «Volver a hoy», la última flecha), el foco va a
  // las fechas y no se pierde.
  const heading = useRef<HTMLParagraphElement>(null)
  const refocus = () => setTimeout(() => (!document.activeElement || document.activeElement === document.body || (document.activeElement as HTMLButtonElement).disabled) && heading.current?.focus({ preventScroll: true }), 0)
  const go = (n: -1 | 1) => {
    if (n < 0 ? !canPrev : !canNext) return
    const to = addDays(end, n * step)
    setEnd(view, to >= last ? null : view === 'dia' && to < birth ? birth : to)
    refocus()
  }
  const toNow = () => {
    setEnd(view, null)
    refocus()
  }
  // Deslizar a los lados hace lo mismo que las flechas.
  const swipe = useSideSwipe(go)

  // De madrugada, con la noche en marcha, el día de ahora aún es el de ayer (D52).
  const span = spanText(start < birth ? birth : start, end, now)
  const label = !data ? null : view !== 'dia' ? span : end === last && last !== day ? `Noche del ${formatCompactDate(end, now)}` : formatFieldDate(end, now)
  // Las flechas del teclado pasan de una pestaña a otra.
  const tabKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by) return
    const i = (VIEWS.findIndex((v) => v.id === view) + by + VIEWS.length) % VIEWS.length
    setView(VIEWS[i].id)
    e.currentTarget.querySelectorAll('button')[i].focus()
  }

  return (
    <div className="sleep-scope" data-night>
      <Screen
        title="Sueño"
        actions={
          <button className="icon-btn" aria-label="Apuntar un sueño pasado" onClick={() => sheet.open({ step: 'past' })}>
            <Icon name="add" size="lg" />
          </button>
        }
      >
        <PageHead title="Sueño" />
        <div className="segmented" role="tablist" aria-label="Ver el sueño por" onKeyDown={tabKeys}>
          {VIEWS.map((v) => (
            <button key={v.id} id={`sueno-${v.id}`} role="tab" aria-selected={view === v.id} aria-controls="sueno-vista" tabIndex={view === v.id ? 0 : -1} onClick={() => setView(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
        <div className="sleep-period">
          <button className="icon-btn" onClick={() => go(-1)} disabled={!canPrev} aria-label={prev}>
            <Icon name="chevron_left" size="lg" />
          </button>
          <p className="sleep-period__label" aria-live="polite" ref={heading} tabIndex={-1}>
            {label}
          </p>
          <button className="icon-btn" onClick={() => go(1)} disabled={!canNext} aria-label={next}>
            <Icon name="chevron_right" size="lg" />
          </button>
        </div>

        {!data && <div className="skeleton sleep-loading" role="status" aria-busy="true" aria-label="Abriendo" />}
        {data && (
          <div className="sleep-panel" id="sueno-vista" role="tabpanel" aria-labelledby={`sueno-${view}`} key={`${view}-${end}`} {...swipe}>
            {view === 'dia' && <DayPanel sessions={data} date={end} isNow={end === last} now={now} onNow={toNow} />}
            {view === 'semana' && (
              <WeekPanel
                sessions={data}
                to={end}
                span={span}
                isNow={end === last}
                now={now}
                onDay={(d) => {
                  setEnd('dia', d)
                  setView('dia')
                  refocus()
                }}
              />
            )}
            {view === 'evolucion' && <ChangePanel sessions={data} to={end} isNow={end === last} now={now} onNow={toNow} />}
          </div>
        )}
      </Screen>
    </div>
  )
}

/** Deslizar a los lados: hacia la derecha, lo de antes; hacia la izquierda, lo de después. */
function useSideSwipe(go: (n: -1 | 1) => void) {
  const from = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart: (e: TouchEvent) => {
      from.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    },
    onTouchEnd: (e: TouchEvent) => {
      const s = from.current
      from.current = null
      if (!s) return
      const dx = e.changedTouches[0].clientX - s.x
      const dy = e.changedTouches[0].clientY - s.y
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) go(dx > 0 ? -1 : 1)
    },
  }
}
