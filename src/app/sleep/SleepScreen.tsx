import { Icon } from '../../ui/icons/Icon'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useChild } from '../child'
import { useLive } from '../services'
import { useNav } from '../router'
import { PageHead, Screen, Section, EmptyState } from '../../ui/Screen'
import { GuideBlock, GuideSource } from '../guides/Guide'
import { HoursRange } from './HoursRange'
import sleepContent from '../../content/sleep.json'
import { articleForAge, CONSULTAR_SUENO, DORMIR_SEGURO, RUTINAS, SLEEP_AGE_ARTICLES } from '../../content/guides'
import { readingMinutes } from '../../content/guides/model'
import { addDays, diffDays, parseDate, today } from '../../domain/dates'
import { sleepRhythm, type Range } from '../../domain/sleepRhythm'
import { guideForAge } from './ageGuide'
import { TrendPanel, dayLabel, type Period, type TrendTab } from './trends/TrendsTabs'
import { statsRange, weeksRange } from '../../domain/sleepTrends'
import { useSleepSheet } from './SleepSheet'
import { to } from '../../domain/paths'
import { TurtlePerch } from '../assistant/TurtlePerch'

export { guideForAge }

type Tab = TrendTab | 'guia'

const sourceMap = new Map(sleepContent.sources.map((s) => [s.id, s]))
const sourcesOf = (ids: string[]) => [...new Set(ids)].map((id) => sourceMap.get(id)).filter(Boolean).map((s) => ({ title: s!.title, org: s!.org, url: s!.url, date: s!.date }))

/**
 * Sueño (S4–S6, S11, D54): «Tendencias y estadísticas», como en Napper.
 * - Arriba, el periodo: una semana (días) u ocho semanas (semanas), con flechas o deslizando.
 * - Pestañas: Resumen de sueño, Siestas, Tiempo despierta, Sueño nocturno y Tomas (gráficas por
 *   día o por semana, con su promedio y lo habitual) y Guía (lo general para su edad).
 * - «Su ritmo» sale (23/10/2026): lo que contaba ya está en Sueño de hoy y en estas pestañas.
 * - «Cómo cambia» sale: «Semanas» ya enseña la evolución semana a semana.
 * Todo describe lo que ha pasado; nada dice lo que «toca».
 */
export function SleepScreen() {
  const child = useChild()
  const sheet = useSleepSheet()
  const day = today()
  const born = child.data.born !== false
  const ageDays = born ? diffDays(child.data.birthDate, day) : -1
  const months = born ? ageDays / 30.4375 : 0
  const guide = guideForAge(months)
  const [tab, setTab] = useState<Tab>(born ? 'resumen' : 'guia')
  const [mode, setMode] = useState<'dias' | 'semanas'>('dias')
  // El domingo de la semana que se ve (la de hoy al entrar).
  const thisSunday = addDays(day, (7 - parseDate(day).getDay()) % 7)
  const [sunday, setSunday] = useState(thisSunday)
  const monday = addDays(sunday, -6)
  const firstShown = mode === 'dias' ? monday : addDays(monday, -7 * 7)

  // Las últimas 9 semanas como mínimo (su total habitual, en la Guía) y lo que haga falta para el periodo que se ve.
  const from = [addDays(day, -63), addDays(firstShown, -8)].sort()[0]
  const { data } = useLive(({ store }) => store.list<'sleep'>({ types: ['sleep'], childId: child.id, from }), [child.id, from], ['sleep'])
  const sessions = data ?? []
  const empty = data != null && sessions.length === 0

  const rhythm = born ? sleepRhythm(sessions, day, ageDays) : null
  const herTotal = rhythm?.ok ? rhythm.rhythm.total : null

  const period = useMemo<Period | null>(() => {
    if (!born || !data) return null
    if (mode === 'dias') {
      const days = statsRange(data, monday, sunday, child.data.birthDate)
      return { mode, days, groups: days.map((d) => ({ label: dayLabel(d.date), days: [d] })) }
    }
    const weeks = weeksRange(data, sunday, 8, child.data.birthDate)
    return { mode, days: weeks.flatMap((w) => w.days), groups: weeks.map((w) => ({ label: ['sem.', dayLabel(w.monday)[1]] as [string, string], days: w.days })) }
  }, [born, data, mode, monday, sunday, child.data.birthDate])

  const canPrev = firstShown > child.data.birthDate
  const canNext = sunday < thisSunday
  const step = mode === 'dias' ? 7 : 56
  const go = (n: -1 | 1) => {
    if (n < 0 ? !canPrev : !canNext) return
    const next = addDays(sunday, n * step)
    setSunday(next > thisSunday ? thisSunday : next)
  }
  // Deslizar a los lados cambia de periodo, como en el resto del sueño.
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const trend = TRENDS.some(([id]) => id === tab)
  const range = mode === 'dias' ? `${shortDate(monday)} – ${shortDate(sunday)}` : `${shortDate(firstShown)} – ${shortDate(sunday)}`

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
      {/* La cabecera de la casa (015): el título a la izquierda, como en todas; antes iba centrado bajo el periodo. */}
      <PageHead title="Tendencias" />

      {born && trend && (
        <div className="tperiod night-glass">
          <button className="tperiod__step" onClick={() => go(-1)} disabled={!canPrev} aria-label={mode === 'dias' ? 'Semana anterior' : 'Ocho semanas antes'}>
            <Icon name="chevron_left" size="md" />
          </button>
          <span className="tperiod__range">
            <Icon name="calendar_today" size="md" /> {range}
          </span>
          <button className="tperiod__step" onClick={() => go(1)} disabled={!canNext} aria-label={mode === 'dias' ? 'Semana siguiente' : 'Ocho semanas después'}>
            <Icon name="chevron_right" size="md" />
          </button>
          <button className="tperiod__mode" onClick={() => setMode(mode === 'dias' ? 'semanas' : 'dias')} aria-label={`Ver por ${mode === 'dias' ? 'semanas' : 'días'}`}>
            {mode === 'dias' ? 'Días' : 'Semanas'}
          </button>
        </div>
      )}

      {born && (
        <div className="tchips" role="tablist" aria-label="Estadísticas de sueño">
          {[...TRENDS, ...OTHER].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {/* La tortuga (005) se apoya en la primera tarjeta de la pestaña, por debajo del periodo y los chips (o en el
          vacío, o en la primera sección de la guía). Fuera de la clave de la pestaña: al cambiar, se queda sin animarse. */}
      {tab !== 'guia' && empty && (
        <TurtlePerch screen="sueno">
          <EmptyState
            icon={<Icon name="bed" size="xl" />}
            title="Aún no hay sueños registrados"
            text="Tocad «Se ha dormido» en Hoy para empezar a contar."
          />
        </TurtlePerch>
      )}

      {trend && !empty && period && (
        <TurtlePerch screen="sueno">
        <div
          className="trends__body"
          key={`${tab}-${mode}-${sunday}`}
          onTouchStart={(e) => (swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            const st = swipe.current
            swipe.current = null
            if (!st) return
            const dx = e.changedTouches[0].clientX - st.x
            const dy = e.changedTouches[0].clientY - st.y
            if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) go(dx > 0 ? -1 : 1)
          }}
        >
          <TrendPanel tab={tab as TrendTab} period={period} />
        </div>
        </TurtlePerch>
      )}

      {tab === 'guia' && (
        <TurtlePerch screen="sueno">
          <GuideTab guide={guide} herTotal={herTotal} name={child.data.name} born={born} months={months} />
        </TurtlePerch>
      )}
    </Screen>
    </div>
  )
}

const TRENDS: [Tab, string][] = [
  ['resumen', 'Resumen de sueño'],
  ['siestas', 'Siestas'],
  ['despierta', 'Tiempo sin dormir'],
  ['noche', 'Sueño nocturno'],
  ['tomas', 'Tomas'],
]
const OTHER: [Tab, string][] = [['guia', 'Guía']]
const MONTHS = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.']
const shortDate = (date: string) => {
  const d = parseDate(date)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}

/* ── Guía ─────────────────────────────────────────────────────────────── */

const GUIDE_ICON: Record<string, ReactNode> = {
  'dormir-seguro': <Icon name="verified_user" size="lg" />,
  rutinas: <Icon name="wb_twilight" size="lg" />,
  'consultar-sueno': <Icon name="stethoscope" size="lg" />,
}

/**
 * Guía (D29): la referencia de horas para su edad con su rango encima y, debajo, las guías de sueño
 * como artículos: dormir seguro, cómo duerme a su edad, rutinas y cuándo consultar.
 */
function GuideTab({ guide, herTotal, name, born, months }: { guide: ReturnType<typeof guideForAge>; herTotal: Range | null; name: string; born: boolean; months: number }) {
  const nav = useNav()
  const age = articleForAge(SLEEP_AGE_ARTICLES, born ? months : -1)
  const rows = [DORMIR_SEGURO, age, RUTINAS, CONSULTAR_SUENO]
  return (
    <>
      {guide?.totalHours && (
        <Section kicker={`Para su edad · ${guide.label}`}>
          <GuideBlock footer={<GuideSource sources={sourcesOf(guide.totalHours.sources)} reviewedAt={sleepContent.reviewedAt} />}>
            <HoursRange min={guide.totalHours.min} max={guide.totalHours.max} her={born ? herTotal : null} name={name} />
          </GuideBlock>
        </Section>
      )}

      <Section kicker="Guías de sueño">
        <ul className="list">
          {rows.map((a) => (
            <li key={a.id}>
              <button className="row" onClick={() => nav.push(to.guide(a.id))}>
                <span className="guide-thumb guide-thumb--sleep" aria-hidden>
                  {GUIDE_ICON[a.id] ?? <Icon name="nights_stay" size="lg" />}
                </span>
                <span className="row__main">
                  <span className="row__title">{a.title}</span>
                  <span className="row__sub">
                    {a.summary} · {readingMinutes(a)} min
                  </span>
                </span>
                <Icon name="chevron_right" size="md" className="faint" />
              </button>
            </li>
          ))}
        </ul>
      </Section>

      <Section kicker="Otras edades">
        <div className="chips">
          {SLEEP_AGE_ARTICLES.filter((a) => a.id !== age.id).map((a) => (
            <button key={a.id} className="chip" onClick={() => nav.push(to.guide(a.id))}>
              {a.kicker.split(' · ').pop()}
            </button>
          ))}
        </div>
      </Section>
    </>
  )
}
