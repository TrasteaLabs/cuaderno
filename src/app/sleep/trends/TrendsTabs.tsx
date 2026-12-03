import { useState } from 'react'
import { formatDuration, parseDate } from '../../../domain/dates'
import { typicalRange } from '../../../domain/sleep'
import { byNapCount, mean, napsByOrdinal, type DayStats } from '../../../domain/sleepTrends'
import { napName } from '../../../domain/sleepDay'
import { BarChart, DayRows, Donut, Legend, LineChart, ORDINAL_NAMES, ORDINAL_TONES, StackedBars, type Axis, type Tone } from './charts'

/**
 * Las pestañas de Tendencias (D54), como las de Napper Unlimited: Resumen de sueño, Siestas,
 * Tiempo despierto, Sueño nocturno y Tomas. Cada gráfica, con su promedio del periodo.
 * Con «Semanas», las líneas y barras son la media de cada semana; las filas por día y las barras
 * apiladas usan los días del periodo.
 */

export type TrendTab = 'resumen' | 'siestas' | 'despierta' | 'noche' | 'tomas'

export interface Period {
  mode: 'dias' | 'semanas'
  /** Días del periodo (en «Semanas», todos los de las semanas). */
  days: DayStats[]
  /** Grupos del eje: un día o una semana cada uno. */
  groups: { label: [string, string]; days: DayStats[] }[]
}

const WD = ['dom.', 'lun.', 'mar.', 'mié.', 'jue.', 'vie.', 'sáb.']
export const dayLabel = (date: string): [string, string] => {
  const d = parseDate(date)
  return [WD[d.getDay()], `${d.getDate()}/${d.getMonth() + 1}`]
}

const hm = (m: number) => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')}h`
const clock = (m: number) => {
  const v = ((Math.round(m) % 1440) + 1440) % 1440
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
}
const clockNoon = (m: number) => clock(m + 720)
const dur = (m: number | null) => (m == null ? '—' : formatDuration(Math.round(m)))

function series(p: Period, pick: (d: DayStats) => number | null) {
  return p.groups.map((g) => mean(g.days.map(pick)))
}

/**
 * A qué hora suele, como rango (lo que contaba «Su ritmo»): sin los días más raros y solo con 5 días
 * o más (D21). Solo al ver una semana: en ocho semanas cambia tanto que el rango confundiría.
 */
function usual(p: Period, pick: (d: DayStats) => number | null, fmt: (m: number) => string) {
  if (p.mode !== 'dias') return undefined
  const r = typicalRange(p.days.map(pick).filter((v): v is number => v != null))
  if (!r || r.n < 5 || fmt(r.lo) === fmt(r.hi)) return undefined
  return `de ${fmt(r.lo)} a ${fmt(r.hi)}`
}

function Chart({ title, avg, usual, children, note }: { title: string; avg?: string | null; usual?: string; children: React.ReactNode; note?: string }) {
  return (
    <section className="tcard">
      <h3 className="tcard__title">{title}</h3>
      <div className="tcard__box">
        {children}
        {avg !== undefined && <p className="tcard__avg">Promedio: {avg ?? '—'}</p>}
        {usual && <p className="tcard__note">Lo habitual: {usual}</p>}
        {note && <p className="tcard__note">{note}</p>}
      </div>
    </section>
  )
}

export function TrendPanel({ tab, period }: { tab: TrendTab; period: Period }) {
  const axis: Axis = { labels: period.groups.map((g) => g.label) }
  const avgOf = (pick: (d: DayStats) => number | null) => mean(period.days.map(pick))
  switch (tab) {
    case 'resumen':
      return <Summary period={period} axis={axis} avgOf={avgOf} />
    case 'siestas':
      return <Naps period={period} axis={axis} avgOf={avgOf} />
    case 'despierta':
      return <Awake period={period} axis={axis} avgOf={avgOf} />
    case 'noche':
      return <Night period={period} axis={axis} avgOf={avgOf} />
    case 'tomas':
      return <Feeds period={period} axis={axis} avgOf={avgOf} />
  }
}

type PanelProps = { period: Period; axis: Axis; avgOf: (pick: (d: DayStats) => number | null) => number | null }

function Summary({ period, axis, avgOf }: PanelProps) {
  const total = avgOf((d) => d.totalSleep)
  const night = avgOf((d) => (d.totalSleep != null ? d.nightSleep : null))
  const day = avgOf((d) => (d.totalSleep != null ? d.daySleep : null))
  const both = (night ?? 0) + (day ?? 0)
  const woke = avgOf((d) => d.wokeAt)
  const bed = avgOf((d) => d.bedAt)
  return (
    <>
      <Chart title="Todo el sueño" avg={total == null ? null : dur(total)}>
        <LineChart axis={axis} series={[{ tone: 'night', values: series(period, (d) => d.totalSleep) }]} avg={total} fmt={hm} label="Todo el sueño de cada día" />
      </Chart>
      <Chart title="Distribución del sueño total">
        <Donut parts={[{ tone: 'night', value: night ?? 0 }, { tone: 'nap', value: day ?? 0 }]} center={total == null ? '—' : hm(total)} sub="al día" label="Sueño de noche y de día" />
        <Legend
          items={[
            { tone: 'night', text: `De noche: ${dur(night)}${both ? ` (${Math.round(((night ?? 0) / both) * 100)} %)` : ''}` },
            { tone: 'nap', text: `De día: ${dur(day)}${both ? ` (${Math.round(((day ?? 0) / both) * 100)} %)` : ''}` },
          ]}
        />
      </Chart>
      <Chart title="Se despertó" avg={woke == null ? null : clock(woke)} usual={usual(period, (d) => d.wokeAt, clock)}>
        <LineChart axis={axis} series={[{ tone: 'night', values: series(period, (d) => d.wokeAt) }]} avg={woke} fmt={clock} label="Hora a la que se despertó cada día" />
      </Chart>
      <Chart title="Se durmió por la noche" avg={bed == null ? null : clockNoon(bed)} usual={usual(period, (d) => d.bedAt, clockNoon)}>
        <LineChart axis={axis} series={[{ tone: 'night', values: series(period, (d) => d.bedAt) }]} avg={bed} fmt={clockNoon} label="Hora a la que se durmió cada noche" />
      </Chart>
    </>
  )
}

/** Filas del periodo: con «Con relación al despertar», cada fila empieza al levantarse. */
function useRelative() {
  return useState(false)
}

function RelToggle({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return (
    <button type="button" className="trel" role="switch" aria-checked={on} onClick={() => set(!on)}>
      <span>Con relación al despertar</span>
      <span className="trel__knob" aria-hidden />
    </button>
  )
}

function rowsAxis(rel: boolean, days: DayStats[]) {
  if (rel) {
    const span = Math.max(12 * 60, ...days.map((d) => (d.wokeAt != null && d.bedAt != null ? d.bedAt + 720 - d.wokeAt : 0)))
    const end = Math.ceil(span / 120) * 120
    return { from: 0, to: end, ticks: Array.from({ length: end / 120 + 1 }, (_, i) => i * 120).filter((_, i, a) => i % Math.ceil(a.length / 6) === 0), fmt: (v: number) => `${v / 60} h` }
  }
  const starts = days.map((d) => d.wokeAt).filter((v): v is number => v != null)
  const ends = days.map((d) => (d.bedAt != null ? d.bedAt + 720 : null)).filter((v): v is number => v != null)
  const from = Math.floor(Math.min(6 * 60, ...starts) / 60) * 60
  const to = Math.ceil(Math.max(20 * 60, ...ends) / 60) * 60
  const step = Math.ceil((to - from) / 5 / 60) * 60
  return { from, to, ticks: Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step), fmt: clock }
}

function Naps({ period, axis, avgOf }: PanelProps) {
  const [rel, setRel] = useRelative()
  const ords = napsByOrdinal(period.days)
  const daySleep = avgOf((d) => d.daySleep)
  const groups = byNapCount(period.days, 'naps')
  const shown = period.mode === 'dias' ? period.days : period.days.slice(-7)
  const ra = rowsAxis(rel, shown)
  const stackedAvg = mean(groups.flatMap((g) => Array(g.days).fill(g.parts.reduce((a, b) => a + b, 0))))
  return (
    <>
      <Chart title="Sueño de día" avg={daySleep == null ? null : dur(daySleep)}>
        <LineChart axis={axis} series={[{ tone: 'nap', values: series(period, (d) => d.daySleep) }]} avg={daySleep} fmt={hm} label="Sueño de día de cada día" />
      </Chart>
      <Chart title="Duración de cada siesta">
        <LineChart axis={axis} series={ords.map((o) => ({ tone: ORDINAL_TONES[(o.ordinal - 1) % ORDINAL_TONES.length], name: ORDINAL_NAMES[(o.ordinal - 1) % ORDINAL_NAMES.length], values: period.mode === 'dias' ? o.perDay : period.groups.map((g) => mean(g.days.map((d) => d.naps[o.ordinal - 1]?.minutes ?? null))) }))} fmt={hm} label="Duración de cada siesta por orden" />
        <Legend items={ords.map((o) => ({ tone: ORDINAL_TONES[(o.ordinal - 1) % ORDINAL_TONES.length], text: `${napName(o.ordinal)}: ${dur(o.mean)} (${Math.round(o.share * 100)} %)` }))} />
      </Chart>
      <Chart title="Patrón de sueño de día">
        <RelToggle on={rel} set={setRel} />
        <DayRows
          rows={shown.map((d) => {
            const base = rel && d.wokeAt != null ? d.wokeAt : 0
            return {
              label: dayLabel(d.date)[1],
              segs: rel && d.wokeAt == null ? [] : d.naps.map((n, i) => ({ from: n.from - base, to: n.to - base, tone: ORDINAL_TONES[i % ORDINAL_TONES.length] })),
              dots: [...(d.wokeAt != null ? [{ at: d.wokeAt - base, tone: 'night' as Tone }] : []), ...(d.bedAt != null && (!rel || d.wokeAt != null) ? [{ at: d.bedAt + 720 - base, tone: 'night' as Tone }] : [])],
            }
          })}
          from={ra.from}
          to={ra.to}
          ticks={ra.ticks}
          tickFmt={ra.fmt}
          label="Las siestas de cada día a lo largo del día"
        />
        <Legend items={[...ords.slice(0, 3).map((o) => ({ tone: ORDINAL_TONES[o.ordinal - 1], text: napName(o.ordinal) })), { tone: 'night', text: 'Despertar (izquierda) y dormirse (derecha)' }]} />
      </Chart>
      <Chart title="Duración media de las siestas" avg={stackedAvg == null ? null : dur(stackedAvg)} note="Según cuántas siestas hizo ese día.">
        <StackedBars groups={groups.map((g) => ({ label: [`${g.count} ${g.count === 1 ? 'siesta' : 'siestas'}`, `${g.days} ${g.days === 1 ? 'día' : 'días'}`], parts: g.parts }))} fmt={hm} label="Duración media de las siestas según cuántas hizo" />
        <Legend items={stackLegend(groups, napName)} />
      </Chart>
    </>
  )
}

function Awake({ period, axis, avgOf }: PanelProps) {
  const [rel, setRel] = useRelative()
  const total = avgOf((d) => d.awakeTotal)
  const groups = byNapCount(period.days, 'windows')
  const shown = period.mode === 'dias' ? period.days : period.days.slice(-7)
  const ra = rowsAxis(rel, shown)
  const maxW = Math.min(4, Math.max(0, ...shown.map((d) => d.wakeWindows.length)))
  const winAvg = mean(groups.flatMap((g) => Array(g.days).fill(g.parts.reduce((a, b) => a + b, 0))))
  const ordWin = (i: number) => ['Primer rato', 'Segundo rato', 'Tercer rato', 'Cuarto rato'][i] ?? `Rato ${i + 1}`
  return (
    <>
      <Chart title="Tiempo total sin dormir" avg={total == null ? null : dur(total)}>
        <LineChart axis={axis} series={[{ tone: 'nap', values: series(period, (d) => d.awakeTotal) }]} avg={total} fmt={hm} label="Tiempo sin dormir de cada día" />
      </Chart>
      <Chart title="Ratos sin dormir">
        <RelToggle on={rel} set={setRel} />
        <DayRows
          rows={shown.map((d) => {
            const base = rel && d.wokeAt != null ? d.wokeAt : 0
            return { label: dayLabel(d.date)[1], segs: rel && d.wokeAt == null ? [] : d.wakeWindows.map((w, i) => ({ from: w.from - base, to: w.to - base, tone: ORDINAL_TONES[i % ORDINAL_TONES.length] })), dots: [] }
          })}
          from={ra.from}
          to={ra.to}
          ticks={ra.ticks}
          tickFmt={ra.fmt}
          label="Los ratos sin dormir de cada día"
        />
        <Legend items={Array.from({ length: maxW }, (_, i) => ({ tone: ORDINAL_TONES[i], text: ordWin(i) }))} />
      </Chart>
      <Chart title="Ratos sin dormir de media" avg={winAvg == null ? null : dur(winAvg)} note="Según cuántas siestas hizo ese día.">
        <StackedBars groups={groups.map((g) => ({ label: [`${g.count} ${g.count === 1 ? 'siesta' : 'siestas'}`, `${g.days} ${g.days === 1 ? 'día' : 'días'}`], parts: g.parts }))} fmt={hm} label="Ratos sin dormir de media según cuántas siestas hizo" />
        <Legend items={stackLegend(groups, (n) => ordWin(n - 1))} />
      </Chart>
    </>
  )
}

function Night({ period, axis, avgOf }: PanelProps) {
  const night = avgOf((d) => d.nightSleep)
  const awake = avgOf((d) => d.nightAwake)
  const wakes = avgOf((d) => d.nightWakes)
  return (
    <>
      <Chart title="Sueño nocturno" avg={night == null ? null : dur(night)}>
        <LineChart axis={axis} series={[{ tone: 'night', values: series(period, (d) => d.nightSleep) }]} avg={night} fmt={hm} label="Sueño de cada noche" />
      </Chart>
      <Chart title="Sin dormir por la noche" avg={awake == null ? null : dur(awake)} note="Solo los despertares apuntados con hora.">
        <LineChart axis={axis} series={[{ tone: 'night', values: series(period, (d) => d.nightAwake) }]} avg={awake} fmt={hm} zero label="Tiempo sin dormir cada noche" />
      </Chart>
      <Chart title="Despertares por la noche" avg={wakes == null ? null : wakes.toFixed(1).replace('.', ',')}>
        <BarChart axis={axis} values={series(period, (d) => d.nightWakes)} tone="night" avg={wakes} fmt={(v) => String(v)} label="Despertares de cada noche" />
      </Chart>
    </>
  )
}

function Feeds({ period, axis, avgOf }: PanelProps) {
  const feeds = avgOf((d) => d.nightFeeds)
  const shown = period.mode === 'dias' ? period.days : period.days.slice(-7)
  return (
    <>
      <Chart title="Tomas por la noche" avg={feeds == null ? null : feeds.toFixed(1).replace('.', ',')} note="Despertares apuntados con «Ha tomado».">
        <BarChart axis={axis} values={series(period, (d) => d.nightFeeds)} tone="night" avg={feeds} fmt={(v) => String(v)} label="Tomas de cada noche" />
      </Chart>
      <Chart title="Hora de las tomas">
        <DayRows
          rows={shown.map((d) => ({ label: dayLabel(d.date)[1], segs: [], dots: d.feedTimes.map((t) => ({ at: t, tone: 'night' as Tone })) }))}
          from={6 * 60}
          to={20 * 60}
          ticks={[6 * 60, 9 * 60, 12 * 60, 15 * 60, 18 * 60]}
          tickFmt={clockNoon}
          label="A qué hora tomó cada noche"
        />
      </Chart>
    </>
  )
}

/** La leyenda de las barras apiladas: un tono por trozo, en orden (1.ª, 2.ª…), hasta los que haya (011). */
function stackLegend(groups: { parts: number[] }[], name: (ordinal: number) => string) {
  const n = Math.min(ORDINAL_TONES.length, Math.max(0, ...groups.map((g) => g.parts.length)))
  return Array.from({ length: n }, (_, i) => ({ tone: ORDINAL_TONES[i], text: name(i + 1) }))
}
