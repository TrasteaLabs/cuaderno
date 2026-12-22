import { addDays, diffDays, formatDuration } from '../../domain/dates'
import { asleepMinutes } from '../../domain/sleep'
import { sleepDayDetail } from '../../domain/sleepDay'
import { mean, statsRange, type DayStats } from '../../domain/sleepTrends'
import type { Tool } from '.'
import { ArgsError, EMPTY, isIsoDate, UNBORN } from './args'

/**
 * `sleep_day` y `sleep_period`: el sueño de un día (`sleepDayDetail`) y de un periodo (`statsRange`), con las
 * duraciones ya sumadas y escritas (H14). Un día va de que se despierta a que se despierta al día siguiente (D52);
 * lo que no está entero apuntado sale vacío, no como cero.
 */

const NOTEBOOK = { kind: 'notebook' } as const
const STATUS = 'Mirando su sueño'
const MAX_DAYS = 62

const hhmm = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
/** Minutos desde la medianoche (o desde el mediodía, si `noon`) → «20:15». */
const clock = (min: number, noon = false) => {
  const m = (Math.round(min) + (noon ? 720 : 0)) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
const dur = (min: number | null) => (min == null ? null : formatDuration(min))

function checkDate(v: unknown, name: string): string {
  if (!isIsoDate(v)) throw new ArgsError(`${name}: tiene que ser una fecha AAAA-MM-DD que exista`)
  return v
}

export const sleepDayTool: Tool = {
  def: {
    name: 'sleep_day',
    description: 'Su sueño de un día (de que se despierta a que se despierta al día siguiente): a qué hora se levantó y se acostó, las siestas, la noche y los totales, ya sumados.',
    parameters: { type: 'object', properties: { date: { type: 'string', description: 'El día, AAAA-MM-DD' } }, required: ['date'] },
  },
  async run(raw, { store, child, now }) {
    const date = checkDate((raw as { date: unknown }).date, 'date')
    if (child.data.born === false) return { content: UNBORN, origin: NOTEBOOK, status: STATUS }
    const sessions = await store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: addDays(date, -1), to: addDays(date, 1), order: 'asc' })
    const d = sleepDayDetail(sessions, date, diffDays(child.data.birthDate, date), now)
    if (d.wokeAt == null && !d.naps.length && !d.night) return { content: EMPTY, origin: null, status: STATUS }
    const t = d.totals
    return {
      content: {
        date,
        wokeAt: d.wokeAt != null ? hhmm(d.wokeAt) : null,
        bedAt: d.bedAt != null ? hhmm(d.bedAt) : null,
        naps: d.naps.map((n) => {
          const from = new Date(n.data.start).getTime()
          const to = n.data.end ? new Date(n.data.end).getTime() : null
          return { from: hhmm(from), to: to != null ? hhmm(to) : 'sigue durmiendo', duration: to != null ? formatDuration(asleepMinutes([n.data])) : null }
        }),
        totals: {
          sleep: formatDuration(t.sleepMinutes),
          naps: formatDuration(t.napMinutes),
          napCount: t.napCount,
          night: dur(t.nightMinutes),
          nightWakes: t.nightWakes,
          nightFeeds: t.nightFeeds,
          awake: dur(t.awakeMinutes),
        },
        // Lo raro de lo apuntado (D100): la familia tiene que revisarlo; no es un dato de ella.
        ...(d.issues.size ? { toReview: [...d.issues.values()].map((i) => (i.kind === 'overlap' ? 'un sueño se solapa con otro' : 'un sueño apuntado de más horas de lo plausible')) } : {}),
      },
      origin: NOTEBOOK,
      status: STATUS,
    }
  },
}

const dayOut = (d: DayStats) => ({
  date: d.date,
  total: dur(d.totalSleep),
  day: dur(d.daySleep),
  night: dur(d.nightSleep),
  wokeAt: d.wokeAt != null ? clock(d.wokeAt) : null,
  bedAt: d.bedAt != null ? clock(d.bedAt, true) : null,
  napCount: d.napCount,
  nightWakes: d.nightWakes,
})

const hasData = (d: DayStats) =>
  [d.totalSleep, d.daySleep, d.nightSleep, d.wokeAt, d.bedAt, d.napCount, d.nightWakes].some((x) => x != null) || d.naps.length > 0

export const sleepPeriodTool: Tool = {
  def: {
    name: 'sleep_period',
    description: `Su sueño día a día entre dos fechas (como mucho ${MAX_DAYS} días) y las medias, ya calculadas. Un día que no está entero apuntado, o con un sueño que la familia tiene que revisar (daysToReview), sale vacío y no cuenta en las medias.`,
    parameters: {
      type: 'object',
      properties: { from: { type: 'string', description: 'Desde, AAAA-MM-DD' }, to: { type: 'string', description: 'Hasta, AAAA-MM-DD' } },
      required: ['from', 'to'],
    },
  },
  async run(raw, { store, child, now }) {
    const args = raw as { from: unknown; to: unknown }
    const from = checkDate(args.from, 'from')
    const to = checkDate(args.to, 'to')
    if (from > to) throw new ArgsError('from tiene que ser anterior a to')
    if (diffDays(from, to) + 1 > MAX_DAYS) throw new ArgsError(`Como mucho ${MAX_DAYS} días`)
    if (child.data.born === false) return { content: UNBORN, origin: NOTEBOOK, status: STATUS }
    const sessions = await store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: addDays(from, -1), to: addDays(to, 1), order: 'asc' })
    if (!sessions.length) return { content: EMPTY, origin: null, status: STATUS }
    const days = statsRange(sessions, from, to, child.data.birthDate, now)
    const avg = (xs: (number | null)[]) => dur(mean(xs))
    return {
      content: {
        from,
        to,
        // Solo los días con algo apuntado: 62 días vacíos no caben en el tope de un resultado.
        days: days.filter(hasData).map(dayOut),
        daysWithoutData: days.filter((d) => !hasData(d) && !d.review).length,
        // Días con un sueño que revisar (D100): fuera de las medias hasta que la familia lo corrija.
        daysToReview: days.filter((d) => d.review).length,
        average: {
          total: avg(days.map((d) => d.totalSleep)),
          day: avg(days.map((d) => d.daySleep)),
          night: avg(days.map((d) => d.nightSleep)),
          daysWithData: days.filter((d) => d.totalSleep != null).length,
        },
      },
      origin: NOTEBOOK,
      status: STATUS,
    }
  },
}
