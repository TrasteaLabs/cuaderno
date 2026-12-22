import { ageAt } from '../../domain/age'
import { TIMELINE_TYPES } from '../../domain/kinds'
import { addMonths, today } from '../../domain/dates'
import { isLetter, isMemory, memoryFields, onThisDay } from '../../domain/memories'
import { effectiveDue, isRetired } from '../../domain/procedures'
import { lastSleeps } from '../../domain/sleep'
import type { AnyEntry, RecordType } from '../../domain/types'
import { useChild } from '../child'
import { useLive } from '../services'
import { useAssistant, useForcedTurtle } from './AssistantContext'
import type { BubbleFacts } from './bubbleRules'
import { TURTLE_SCREENS, turtleVisible, type TurtleScreen } from './turtleRules'

/**
 * Los datos del propio móvil que miran las reglas de la burbuja (005, plan › «La burbuja (P5b)»). Solo lee el
 * almacén de este aparato y no manda nada a ningún sitio. Cada pestaña pide solo lo suyo; en las de consulta y con
 * la tortuga descansando no lee nada. `null` mientras lee (la burbuja espera a tenerlos).
 */
const TYPES: Partial<Record<TurtleScreen, RecordType[]>> = {
  hoy: ['sleep', 'health', 'procedure'],
  diario: TIMELINE_TYPES,
  recuerdos: ['note', 'milestone', 'monthly', 'interview', 'daily'],
  expediente: ['measurement'],
}

/** Con alguna foto (no las respuestas grabadas, que son voz). */
const hasPhoto = (e: AnyEntry) => ((e.data as { files?: string[] }).files ?? []).length > 0

export function useBubbleFacts(screen: TurtleScreen): BubbleFacts | null {
  const child = useChild()
  const { settings, sleeping, childName } = useAssistant()
  const forced = useForcedTurtle()
  // Sin tortuga a la vista (el asistente apagado o escondida) no se lee nada: quien no lo usa no paga nada.
  const on = forced === 'hidden' || forced === 'off' ? false : forced !== null || turtleVisible(settings)
  const asks = on && TURTLE_SCREENS[screen].bubble && !sleeping
  const day = today()
  const { data } = useLive(
    async ({ store }) => {
      if (!asks) return null
      const facts: Omit<BubbleFacts, 'resting' | 'name'> = { sleepEndedMinAgo: null, upcomingToday: false, monthsBirthdayToday: null, entriesToday: 0, photoAnniversary: null, hasMeasurements: false }
      const born = child.data.born !== false
      if (screen === 'hoy') {
        const last = (await lastSleeps(store, child.id)).find((s) => s.data.end)
        if (last?.data.end) facts.sleepEndedMinAgo = Math.floor((Date.now() - new Date(last.data.end).getTime()) / 60_000)
        // «Lo próximo» de hoy: una cita o un trámite con fecha de hoy (el cumplemés va en su regla).
        const [visits, procs] = await Promise.all([
          store.list<'health'>({ types: ['health'], childId: child.id, from: day, to: day, topLevel: true }),
          store.list<'procedure'>({ types: ['procedure'], childId: child.id }),
        ])
        facts.upcomingToday =
          visits.length > 0 || procs.some((p) => !isRetired(p) && (p.data.status === 'pendiente' || p.data.status === 'en_curso') && effectiveDue(p.data, child.data) === day)
        if (born) {
          const age = ageAt(child.data.birthDate, day)
          if (age.months >= 1 && age.months < 24 && age.daysIntoMonth === 0) facts.monthsBirthdayToday = { n: age.months, unit: 'mes' }
          else if (age.months === 0 && age.days > 0 && age.days % 7 === 0) facts.monthsBirthdayToday = { n: age.days / 7, unit: 'semana' }
        }
      }
      if (screen === 'diario') facts.entriesToday = await store.count({ types: TIMELINE_TYPES, childId: child.id, from: day, to: day, topLevel: true })
      if (screen === 'recuerdos') {
        const entries = await store.list({ types: TYPES.recuerdos, childId: child.id, from: addMonths(day, -12 * 20), to: day })
        const shown = entries.filter((e) => hasPhoto(e) && (e.type === 'daily' || (isMemory(e) && !isLetter(e) && !memoryFields(e).hideFromPast)))
        const monthAgo = addMonths(day, -1)
        if (shown.some((e) => e.date === monthAgo)) facts.photoAnniversary = 'month'
        else {
          // Los años de la más reciente de ese día.
          const years = [
            ...onThisDay(shown, day).map((p) => p.yearsAgo),
            ...shown.flatMap((e) => (e.type === 'daily' && e.date && e.date < day && e.date.slice(5) === day.slice(5) ? [Number(day.slice(0, 4)) - Number(e.date.slice(0, 4))] : [])),
          ].filter((n) => n > 0)
          if (years.length) {
            facts.photoAnniversary = 'year'
            facts.photoYearsAgo = Math.min(...years)
          }
        }
      }
      if (screen === 'expediente') facts.hasMeasurements = (await store.count({ types: ['measurement'], childId: child.id })) > 0
      return facts
    },
    [asks, screen, child.id, day],
    TYPES[screen] ?? [],
  )
  if (!on || !TURTLE_SCREENS[screen].bubble) return null
  if (sleeping) return { resting: true, sleepEndedMinAgo: null, upcomingToday: false, monthsBirthdayToday: null, entriesToday: 0, photoAnniversary: null, hasMeasurements: false, name: childName }
  return data ? { ...data, resting: false, name: childName } : null
}
