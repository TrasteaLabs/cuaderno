import { useChild } from '../child'
import { useNav } from '../router'
import { Icon } from '../../ui/icons/Icon'
import { Row } from '../../ui/rows'
import { Section } from '../../ui/Screen'
import { Stat } from '../../ui/Figure'
import { addDays, diffDays, today } from '../../domain/dates'
import { to } from '../../domain/paths'
import { plural } from '../../domain/plural'
import { asleepMinutes, minuteMs, sleepToday, wakeCount } from '../../domain/sleep'
import { dayArc, nightArc } from '../../domain/sleepArc'
import { napName, sleepDayDetail, wholeArc, type DayRow, type SleepDayDetail } from '../../domain/sleepDay'
import type { Entry, IsoDate } from '../../domain/types'
import { arcClock, dayStatus, nowStatus, type ArcStatus } from './arcStatus'
import { durShort } from './format'
import { SleepArc } from './SleepArc'
import { sleepActions, useSleepSheet } from './SleepSheet'

/** Un día (D115): el de ahora, con sus botones, o uno que ya ha terminado, entero. Debajo, sus dos cifras y lo apuntado. */
export function DayPanel({ sessions, date, isNow, now, onNow }: { sessions: Entry<'sleep'>[]; date: IsoDate; isNow: boolean; now: Date; onNow: () => void }) {
  const child = useChild()
  const nav = useNav()
  const sheet = useSleepSheet()
  const age = (d: IsoDate) => Math.max(0, diffDays(child.data.birthDate, d))
  const detail = sleepDayDetail(sessions, date, age(date), now)
  const running = isNow ? sleepToday(sessions, today(now), now).running : null
  const arc = !isNow ? wholeArc(detail, date, now) : running?.data.kind === 'noche' ? nightArc(sessions, date, age(date), now) : dayArc(sessions, date, age(date), now)
  const status = isNow ? nowStatus({ arc, running, awakeSince: sleepToday(sessions, today(now), now).awakeSince, now }) : dayStatus(detail)
  const acts = sleepActions(running)
  const open = (id: string) => sheet.open({ step: 'detail', id })
  // Lo que lleva sin dormir ahora ya lo dice el arco.
  const rows = detail.rows.filter((r) => !(r.type === 'awake' && r.open))

  return (
    <>
      <SleepArc arc={arc} now={now} label="Arco del día" onItem={open}>
        <ArcCenter status={status} onEdit={running ? () => open(running.id) : undefined} />
      </SleepArc>

      {isNow ? (
        <div className="sleep-acts">
          <button className="btn btn--primary btn--block" onClick={() => sheet.open(acts.main.req)}>
            {acts.main.icon} {acts.main.label}
          </button>
          {acts.second && (
            <button className="btn btn--secondary btn--block" onClick={() => sheet.open(acts.second!.req)}>
              {acts.second.label}
            </button>
          )}
        </div>
      ) : (
        <div className="sleep-acts">
          <button className="btn btn--secondary btn--block" onClick={onNow}>
            Volver a hoy
          </button>
        </div>
      )}

      <Sums detail={detail} before={isNow && !detail.night ? sleepDayDetail(sessions, addDays(date, -1), age(addDays(date, -1)), now) : null} running={running} />

      {/* Sin nada, ya lo dice el arco. */}
      {rows.length > 0 && (
        <Section kicker="Lo apuntado">
          <ol className="list group sleep-rows">
            {rows.map((r) => (
              <SleepRow key={rowKey(r)} r={r} now={now} open={open} />
            ))}
          </ol>
        </Section>
      )}

      <GuideLink onOpen={() => nav.push(to.sleepGuide)} />
    </>
  )
}

/** La fila de la guía, al final del Día y de la Semana. */
export function GuideLink({ onOpen }: { onOpen: () => void }) {
  return (
    <ul className="list group sleep-guide">
      <Row icon={<Icon name="auto_stories" size="md" />} title="Guía de sueño" sub="Lo general para su edad" onClick={onOpen} />
    </ul>
  )
}

function ArcCenter({ status, onEdit }: { status: ArcStatus; onEdit?: () => void }) {
  return (
    <>
      <p className="arc__label">{status.label}</p>
      {status.big && <p className="arc__big">{status.big}</p>}
      {status.small && onEdit ? (
        <button className="arc__small arc__small--edit" onClick={onEdit} aria-label={`${status.small}. Ver y cambiar`}>
          {status.small} <Icon name="edit" size="sm" />
        </button>
      ) : (
        status.small && <p className="arc__small">{status.small}</p>
      )}
      {status.wakes && <p className="arc__wakes">{status.wakes}</p>}
    </>
  )
}

/**
 * Las dos cifras del día, en el orden en que pasan: hoy, la noche que ya ha terminado y las siestas; si no, las siestas y
 * su noche. La de un solo sueño en marcha ya la dice el arco.
 */
function Sums({ detail, before, running }: { detail: SleepDayDetail; before: SleepDayDetail | null; running: Entry<'sleep'> | null }) {
  const night = before ?? detail
  const inArc = (list: Entry<'sleep'>[]) => list.length === 1 && list[0].id === running?.id
  const nights = night.totals.nightMinutes != null && !inArc(night.nights) && (
    <Stat key="n" value={durShort(night.totals.nightMinutes)} label={[before ? 'anoche' : running?.data.kind === 'noche' ? 'esta noche' : 'de noche', night.totals.nightWakes && plural(night.totals.nightWakes, 'despertar', 'despertares'), night.totals.nightFeeds && plural(night.totals.nightFeeds, 'toma', 'tomas')].filter(Boolean).join(' · ')} />
  )
  const naps = detail.naps.length > 0 && !inArc(detail.naps) && <Stat key="d" value={durShort(detail.totals.napMinutes)} label={`de día · ${plural(detail.totals.napCount, 'siesta', 'siestas')}`} />
  if (!nights && !naps) return null
  return <div className="stats glass sleep-sums">{before ? [nights, naps] : [naps, nights]}</div>
}

const rowKey = (r: DayRow) => (r.type === 'woke' ? 'woke' : r.type === 'awake' ? `a${r.from}` : r.entry.id)

/** Una línea de lo apuntado: un sueño, a qué hora se levantó o, en pequeño, un rato sin dormir. */
function SleepRow({ r, now, open }: { r: DayRow; now: Date; open: (id: string) => void }) {
  if (r.type === 'awake')
    return (
      <li className="sleep-rows__gap">
        {r.night ? 'Despertar' : 'Sin dormir'} {durShort((minuteMs(r.to) - minuteMs(r.from)) / 60000)}
      </li>
    )
  if (r.type === 'woke') return <Row icon={<Icon name="light_mode" size="md" />} title="Se levantó" aside={<span className="sleep-rows__time">{arcClock(r.at)}</span>} onClick={() => open(r.entry.id)} />
  const wakes = wakeCount(r.entry.data) ?? 0
  const feeds = r.type === 'night' ? r.feeds : 0
  // Lo raro de lo apuntado (D100): habla del registro, nunca de cómo duerme.
  const review = r.issue ? (r.issue.kind === 'overlap' ? 'se solapa con otro' : `${Math.round(r.issue.hours)} h apuntadas`) : null
  return (
    <Row
      icon={<Icon name={r.type === 'night' ? 'bedtime' : 'bed'} size="md" />}
      title={r.type === 'night' ? 'Noche' : napName(r.ordinal)}
      sub={
        <>
          {[durShort(asleepMinutes([r.entry.data], -Infinity, Infinity, now)), wakes && plural(wakes, 'despertar', 'despertares'), feeds && plural(feeds, 'toma', 'tomas')].filter(Boolean).join(' · ')}
          {review && (
            <span className="sleep-rows__review">
              <Icon name="error" size="sm" /> Revisad este sueño, {review}
            </span>
          )}
        </>
      }
      aside={
        <span className="sleep-rows__time">
          {arcClock(r.from)}–{r.to ? arcClock(r.to) : 'ahora'}
        </span>
      }
      onClick={() => open(r.entry.id)}
    />
  )
}
