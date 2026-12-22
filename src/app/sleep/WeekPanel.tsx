import type { CSSProperties } from 'react'
import { useChild } from '../child'
import { useNav } from '../router'
import { TurtlePerch } from '../assistant/TurtlePerch'
import { EmptyState, Section } from '../../ui/Screen'
import { GuideSource } from '../guides/Guide'
import { Figure } from '../../ui/Figure'
import { Icon } from '../../ui/icons/Icon'
import sleepContent from '../../content/sleep.json'
import { diffDays, formatFieldDate, parseDate, weekday } from '../../domain/dates'
import { to as paths } from '../../domain/paths'
import { average, dayStrip, isRecorded, MIN_DAYS, usual, weeksUntil, wholeDays, type DayStats, type StatId } from '../../domain/sleepTrends'
import type { Range } from '../../domain/sleep'
import type { Entry, IsoDate } from '../../domain/types'
import { guideForAge, sourcesOf } from './ageGuide'
import { arcClock } from './arcStatus'
import { useSleepSheet } from './SleepSheet'
import { GuideLink } from './DayPanel'
import { durRange, durShort, round5 } from './format'
import { HoursBar } from './HoursRange'

/** Menos diferencia que esta entre dos semanas no se cuenta: es ruido de apuntar. */
const SAME_MIN = 10

/** Una semana (D115): su media al día, cada día dibujado y lo habitual en rangos. Los siete días acaban en `to`; `span`, sus fechas. */
export function WeekPanel({ sessions, to, span, isNow, now, onDay }: { sessions: Entry<'sleep'>[]; to: IsoDate; span: string; isNow: boolean; now: Date; onDay: (d: IsoDate) => void }) {
  const child = useChild()
  const nav = useNav()
  const sheet = useSleepSheet()
  const weeks = weeksUntil(sessions, to, 2, child.data.birthDate, now)
  const week = weeks[weeks.length - 1]
  const strips = new Map((week?.days ?? []).map((d) => [d.date, dayStrip(sessions, d.date, now)]))
  const empty = ![...strips.values()].some((s) => s.length)
  const guide = <GuideLink onOpen={() => nav.push(paths.sleepGuide)} />

  if (!week || empty)
    return (
      <>
        <TurtlePerch screen="sueno">
          <EmptyState
            icon={<Icon name="bed" size="xl" />}
            title={`Nada apuntado, ${span}`}
            action={
              isNow && (
                <button className="btn btn--primary" onClick={() => sheet.open({ step: 'past' })}>
                  Apuntar un sueño pasado
                </button>
              )
            }
          />
        </TurtlePerch>
        {guide}
      </>
    )

  const { days } = week
  const total = average(days, 'total')
  return (
    <>
      <TurtlePerch screen="sueno">
        {total != null ? (
          <Average days={days} before={weeks.length > 1 ? weeks[0].days : []} total={total} months={diffDays(child.data.birthDate, to) / 30.4375} />
        ) : (
          <div className="sleep-card glass">
            <p className="sleep-card__title">Aún sin media</p>
            <p className="sleep-card__note">Saldrá con {MIN_DAYS} días enteros apuntados, siestas y noche.</p>
          </div>
        )}
      </TurtlePerch>

      <Section kicker="Sus días">
        <div className="glass sleep-week">
          <p className="sleep-legend" aria-hidden>
            <span>
              <span className="sleep-dot is-noche" /> Noche
            </span>
            <span>
              <span className="sleep-dot is-siesta" /> Siestas
            </span>
          </p>
          <div className="sleep-week__scale" aria-hidden>
            <span />
            <span className="sleep-week__hours">
              {['06', '12', '18', '00', '06'].map((h, i) => (
                <span key={i}>{h}</span>
              ))}
            </span>
            <span />
          </div>
          {days.map((d) => (
            <button key={d.date} className="sleep-week__day" onClick={() => onDay(d.date)} aria-label={dayLabel(d, now)}>
              <span className="sleep-week__name">
                {weekday(d.date).slice(0, 3)} {parseDate(d.date).getDate()}
              </span>
              <span className="sleep-week__strip">
                {strips.get(d.date)!.map((p) => (
                  <span key={p.from} className={`is-${p.kind}`} style={{ '--from': p.from, '--to': p.to } as CSSProperties} />
                ))}
              </span>
              <span className="sleep-week__total">{d.review ? <Icon name="error" size="sm" /> : d.totalSleep != null ? durShort(d.totalSleep) : '—'}</span>
            </button>
          ))}
          {days.some((d) => !d.review && d.totalSleep == null) && (
            <p className="sleep-week__key" aria-hidden>
              — Falta algo por apuntar
            </p>
          )}
          {days.some((d) => d.review) && (
            <p className="sleep-week__key" aria-hidden>
              <Icon name="error" size="sm" /> Hay un sueño que revisar
            </p>
          )}
        </div>
      </Section>

      <Usual days={days} />
      {guide}
    </>
  )
}

function dayLabel(d: DayStats, now: Date): string {
  const parts = [d.nightSleep && `${durShort(d.nightSleep)} de noche`, d.daySleep && `${durShort(d.daySleep)} de siestas`].filter(Boolean).join(' y ')
  const what = d.review ? 'con un sueño que revisar' : d.totalSleep != null ? `${durShort(d.totalSleep)}${parts && `, ${parts}`}` : 'falta algo por apuntar'
  return `${formatFieldDate(d.date, now)}, ${what}. Ver el día`
}

/** La media al día, con la noche y las siestas, lo que cambia respecto a la semana anterior y la guía de su edad. */
function Average({ days, before, total, months }: { days: DayStats[]; before: DayStats[]; total: number; months: number }) {
  // De los mismos días que la media, para que la noche y las siestas la sumen.
  const night = average(wholeDays(days), 'night')
  const day = average(wholeDays(days), 'day')
  const prev = average(before, 'total')
  const diff = prev == null ? null : round5(total - prev)
  const hours = guideForAge(months)?.totalHours ?? null
  return (
    <div className="sleep-card glass">
      <p className="sleep-card__head">
        <Figure value={durShort(total)} /> <span>de sueño al día</span>
      </p>
      {diff != null && <p className="sleep-card__note">{Math.abs(diff) < SAME_MIN ? 'Como la semana anterior' : `${durShort(Math.abs(diff))} ${diff > 0 ? 'más' : 'menos'} que la semana anterior`}</p>}
      {night != null && day != null && (
        <p className="sleep-legend">
          <span>
            <span className="sleep-dot is-noche" /> {durShort(night)} de noche
          </span>
          <span>
            <span className="sleep-dot is-siesta" /> {durShort(day)} de siestas
          </span>
        </p>
      )}
      {hours && (
        <div className="sleep-card__guide">
          <HoursBar min={hours.min} max={hours.max} her={{ lo: total, hi: total }} label={`Su media, ${durShort(total)}. Guía general para su edad, de ${hours.min} a ${hours.max} horas`} />
          <p className="sleep-legend" aria-hidden>
            <span>
              <span className="sleep-dot is-suyo" /> Su media
            </span>
            <span>
              <span className="sleep-dot is-guia" /> Guía general para su edad, {hours.min}–{hours.max} h
            </span>
          </p>
          <GuideSource sources={sourcesOf(hours.sources)} reviewedAt={sleepContent.reviewedAt} />
        </div>
      )}
    </div>
  )
}

const clockAt = (minutes: number) => arcClock(new Date(2000, 0, 1, 0, round5(minutes)))
const clocks = (r: Range, shift = 0) => {
  const [lo, hi] = [clockAt(r.lo + shift), clockAt(r.hi + shift)]
  return lo === hi ? lo : `${lo}–${hi}`
}
const counts = (r: Range) => {
  const [lo, hi] = [Math.round(r.lo), Math.round(r.hi)]
  return lo === hi ? String(lo) : `${lo}–${hi}`
}

/** Lo habitual esos días, en rangos (D21): cada cosa, solo si hay bastante apuntado. */
function Usual({ days }: { days: DayStats[] }) {
  const rows: [string, StatId, (r: Range) => string][] = [
    ['Se levanta', 'wokeAt', (r) => clocks(r)],
    ['Aguanta sin dormir', 'awake', durRange],
    ['Siestas al día', 'naps', counts],
    ['Cada siesta', 'nap', durRange],
    ['Se acuesta', 'bedAt', (r) => clocks(r, 720)],
    ['Despertares por noche', 'wakes', counts],
    ['Tramo más largo de noche', 'longest', durRange],
    ['Tomas por noche', 'feeds', counts],
  ]
  const shown = rows.flatMap(([label, id, text]) => {
    // Sin ningún despertar apuntado no se sabe si duerme del tirón o si no se apuntan: ni esa cifra ni su tramo.
    if ((id === 'wakes' || id === 'longest') && !isRecorded(days, 'wakes')) return []
    if (id === 'feeds' && !isRecorded(days, 'feeds')) return []
    const r = usual(days, id)
    return r ? [[label, text(r)]] : []
  })
  if (!shown.length) return null
  return (
    <Section kicker="Lo habitual">
      <dl className="glass sleep-usual">
        {shown.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}
