import { Icon } from '../../ui/icons/Icon'
import { ageAt } from '../../domain/age'
import { diffDays, formatCompactDate, parseDate } from '../../domain/dates'
import { foodHistories } from '../../domain/food'
import { FOOD_FROM_MONTHS } from '../../domain/capture'
import { to } from '../../domain/paths'
import { plural } from '../../domain/plural'
import { effectiveDue, isAidProcedure, isRetired } from '../../domain/procedures'
import { lastSleeps } from '../../domain/sleep'
import { SLEEP_ROW_MAX_AGE_DAYS, sleepFeatured } from '../../domain/today'
import type { Entry, IsoDate } from '../../domain/types'
import { HubRow } from '../../ui/rows'
import { keep } from '../../ui/text'
import { Section } from '../../ui/Screen'
import { useNav } from '../router'
import { useLive } from '../services'

export interface DailyData {
  /** Alimentos distintos que ha probado. */
  foods: number
  /** Trámites pendientes o en curso, sin las ayudas (como los cuenta Papeles). */
  openProcedures: number
  /** Ayudas que siguen, por pedir o pedidas. */
  openAids: number
  /** El plazo más cercano de esos trámites, de hoy en adelante (el suyo o el de su ayuda). */
  nextDue: IsoDate | null
  lastSleepDate: IsoDate | null
  sleepRunning: boolean
}

/** Lo que pintan las filas de «Su día a día». `null` mientras carga; `'error'` si no se ha podido leer. */
export function useDailyData(child: Entry<'child'>, day: IsoDate): DailyData | 'error' | null {
  const { data, error } = useLive(
    async ({ store }) => {
      const [tries, procs, sleeps] = await Promise.all([store.list<'food_try'>({ types: ['food_try'], childId: child.id }), store.list<'procedure'>({ types: ['procedure'], childId: child.id }), lastSleeps(store, child.id)])
      const pending = procs.filter((p) => !isRetired(p) && (p.data.status === 'pendiente' || p.data.status === 'en_curso'))
      const open = pending.filter((p) => !isAidProcedure(p))
      const dues = open.map((p) => effectiveDue(p.data, child.data)).filter((d): d is IsoDate => !!d && d >= day)
      return {
        foods: foodHistories(tries).size,
        openProcedures: open.length,
        openAids: pending.length - open.length,
        nextDue: dues.length ? dues.reduce((a, b) => (b < a ? b : a)) : null,
        lastSleepDate: sleeps[0]?.date ?? null,
        sleepRunning: sleeps.some((s) => !s.data.end),
      }
    },
    [child.id, child.data.birthDate, child.data.born, day],
    ['food_try', 'procedure', 'sleep'],
  )
  if (error && data === undefined) return 'error'
  return data ?? null
}

/**
 * «Su día a día» (N1): Alimentación, que antes de los 5 meses solo dice cuándo empieza (no 167 alimentos);
 * Papeles; y Sueño, solo desde los 3 años y si Hoy ya no lo destaca: antes se entra por Hoy (D62) y, a esa
 * edad, Hoy no tiene ni bloque ni fila del sueño, así que sin esta puerta Sueño de hoy, sus tendencias y la
 * guía quedarían inalcanzables.
 */
export function DailySection({ data, child, day }: { data: DailyData; child: Entry<'child'>; day: IsoDate }) {
  const nav = useNav()
  const born = child.data.born !== false
  const months = born ? ageAt(child.data.birthDate, day).months : -1
  const ageDays = diffDays(child.data.birthDate, day)
  const sleepRow = born && ageDays >= SLEEP_ROW_MAX_AGE_DAYS && !sleepFeatured({ ageDays, day, lastSleepDate: data.lastSleepDate, sleepRunning: data.sleepRunning })
  const n = data.openProcedures
  const papers = [
    n ? plural(n, 'trámite abierto', 'trámites abiertos') : null,
    data.nextDue ? `${n === 1 ? 'su plazo' : 'el plazo más cercano'}, el ${formatCompactDate(data.nextDue, parseDate(day))}` : null,
    data.openAids ? plural(data.openAids, 'ayuda en curso', 'ayudas en curso') : null,
  ].filter(Boolean).join(' · ')

  return (
    <Section kicker="Su día a día">
      <ul className="list group hub">
        {months < FOOD_FROM_MONTHS ? (
          <HubRow icon={<Icon name="restaurant" size="lg" />} cat="food" title="Alimentación" sub="Hacia los 6 meses · ver la guía" onClick={() => nav.push(to.guide('comer-0-6'))} />
        ) : (
          <HubRow icon={<Icon name="restaurant" size="lg" />} cat="food" title="Alimentación" sub={data.foods ? `${data.foods} ${data.foods === 1 ? 'alimento probado' : 'alimentos probados'}` : undefined} onClick={() => nav.push(to.feeding)} />
        )}
        <HubRow icon={<Icon name="folder" size="lg" />} cat="papers" title="Papeles" sub={papers ? keep(papers) : undefined} onClick={() => nav.push(to.papers)} />
        {sleepRow && <HubRow icon={<Icon name="bed" size="lg" />} cat="sleep" title="Sueño" onClick={() => nav.push(to.sleepToday())} />}
      </ul>
    </Section>
  )
}
