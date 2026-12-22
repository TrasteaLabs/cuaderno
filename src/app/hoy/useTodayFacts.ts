import { ageAt } from '../../domain/age'
import { addDays, diffDays } from '../../domain/dates'
import { developmentIdea, doneMap } from '../../domain/development'
import { ideaFor, type FoodIdea } from '../../domain/foodIdea'
import { TIMELINE_TYPES } from '../../domain/kinds'
import { isLetter, MEMORY_TYPES, memoryFiles, onThisDay, type MemoryEntry, type PastMemory } from '../../domain/memories'
import { lastSleeps } from '../../domain/sleep'
import { recordId } from '../../domain/sleepKinds'
import { lastDate, stageSuggestions, type Suggestion } from '../../domain/suggestions'
import { weekWindow, type TodayFacts } from '../../domain/today'
import type { Entry, FileMeta, IsoDate, RecordType } from '../../domain/types'
import { isVisual } from '../../store/media'
import { readDismissed } from '../food/foodReminders'
import { useActiveMedsLive, type MedNow } from '../health/MedicationNow'
import { useLive } from '../services'
import { useUpcoming, type UpcomingData } from './useUpcoming'

/** Lo que pintan los bloques de Hoy. Cada trozo, de su propia consulta (y la suscripción, solo a sus tipos). */
export interface TodayData {
  /** 16 días de sueño (el arco y su rango) y, si sigue en marcha uno más antiguo, también ese.  ← ['sleep'] */
  sleeps: Entry<'sleep'>[]
  running: Entry<'sleep'> | null
  /** Las medicinas en curso.  ← ['medication', 'dose'] */
  meds: MedNow[]
  /** Lo pendiente y lo próximo.  ← sus tipos (useUpcoming) */
  upcoming: UpcomingData
  /** Los recuerdos de la semana con alguna foto o vídeo, y los metadatos de esas fotos.  ← [...MEMORY_TYPES, 'file'] */
  week: { entries: MemoryEntry[]; files: Map<string, FileMeta> }
  /** «Tal día como hoy».  ← MEMORY_TYPES */
  past: PastMemory | null
  /** La idea de «Su desarrollo».  ← ['milestone'] */
  development: { id: string; title: string } | null
  /** Ideas para su etapa: medir, la guía antes de comer, el alimento para probar.  ← ['measurement'], ['food_try'] */
  ideas: { suggestions: Suggestion[]; food: FoodIdea | null }
  /** Lo que decide los avisos de alimentación: si cambia, se reprograman (HoyScreen).  ← ['food_try'] */
  foodRemindersKey: string
  /** Registros del cuaderno.  ← TOTAL_TYPES */
  total: number
}

/**
 * Lo que hace recontar los registros: los del Diario (el primer registro siempre es de uno de ellos) y los
 * contactos, que también se apuntan a mano. Al guardar, se avisa solo del tipo y de sus hijos.
 */
export const TOTAL_TYPES: RecordType[] = [...TIMELINE_TYPES, 'contact']

/**
 * Carga lo que Hoy necesita **una sola vez**, con varias `useLive` dentro, cada una suscrita a sus tipos
 * (03 §5), y devuelve los hechos que deciden los bloques y los datos que los bloques pintan. Los bloques
 * no consultan: reciben `data` por props. Así cada dato cruza el puente una vez y Hoy aparece de golpe,
 * no bloque a bloque. `null` hasta que todas tienen datos la primera vez; después, cada una se refresca por
 * su cuenta. `'error'` si alguna no ha podido leer.
 */
export function useTodayFacts(child: Entry<'child'>, day: IsoDate): { facts: TodayFacts; data: TodayData } | 'error' | null {
  const born = child.data.born !== false
  const months = born ? ageAt(child.data.birthDate, day).months : -1

  const sleep = useLive(
    async ({ store }) => {
      const [sleeps, last] = await Promise.all([store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: addDays(day, -16) }), lastSleeps(store, child.id)])
      const running = last.find((s) => !s.data.end) ?? null
      // Un cronómetro olvidado hace más de 16 días también sale, con su aviso de «¿Se os olvidó…?».
      return { sleeps: running && !sleeps.some((s) => s.id === recordId(running.id)) ? [running, ...sleeps] : sleeps, running, lastDate: last[0]?.date ?? null }
    },
    [child.id, day],
    ['sleep'],
  )
  // Con su estado entero: si no se pueden leer las medicinas, Hoy lo dice en lugar de quedarse cargando.
  const medsLive = useActiveMedsLive(child.id)
  const meds = medsLive.data
  // Los alimentos probados los usan lo próximo («¿Qué tal le sentó?») y la idea de alimento: se leen una vez.
  const food = useLive(async ({ store }) => ({ tries: await store.list<'food_try'>({ types: ['food_try'], childId: child.id }), dismissed: await readDismissed(store, child.id) }), [child.id], ['food_try'])
  // De la casa (017): el aviso de copia mira el cuaderno entero, que es lo que se copia.
  const total = useLive(({ store }) => store.count(), [], TOTAL_TYPES)
  const upcoming = useUpcoming(child, day, food.data && total.data !== undefined ? { tries: food.data.tries, total: total.data } : undefined)
  const week = useLive(
    async ({ store }) => {
      if (!born) return { entries: [], files: new Map<string, FileMeta>() }
      const { from, to } = weekWindow(day)
      // Las cartas no: una cerrada no enseña su foto hasta el día en que se abre.
      const entries = (await store.list({ types: MEMORY_TYPES, childId: child.id, from, to })).filter((e) => !isLetter(e)) as MemoryEntry[]
      const metas = await store.getFiles(entries.flatMap(memoryFiles))
      const files = new Map(metas.filter((f) => isVisual(f) && !f.deletedAt).map((f) => [f.id, f]))
      return { entries: entries.filter((e) => memoryFiles(e).some((id) => files.has(id))), files }
    },
    [child.id, day, born],
    [...MEMORY_TYPES, 'file'],
  )
  // «Tal día como hoy» (D32): lo de hace un año o más, el mismo día; en Recuerdos, en grande.
  const past = useLive(async ({ store }) => (born ? (onThisDay(await store.list({ types: MEMORY_TYPES, childId: child.id, monthDay: day.slice(5) }), day)[0] ?? null) : null), [child.id, day, born], MEMORY_TYPES)
  const development = useLive(
    async ({ store }) => (born ? developmentIdea(months, child.data.sex, new Set(doneMap(await store.list<'milestone'>({ types: ['milestone'], childId: child.id })).keys())) : null),
    [child.id, months, child.data.sex, born],
    ['milestone'],
  )
  const measures = useLive(({ store }) => store.list<'measurement'>({ types: ['measurement'], childId: child.id, to: day, limit: 1 }), [child.id, day], ['measurement'])

  const all = [sleep, medsLive, food, total, week, past, development, measures]
  if (upcoming === 'error' || all.some((q) => q.error && q.data === undefined)) return 'error'
  if (!sleep.data || !meds || !food.data || total.data === undefined || !upcoming || !week.data || past.data === undefined || development.data === undefined || !measures.data) return null

  const suggestions = stageSuggestions({ months, day, birthDate: child.data.birthDate, lastMeasurement: lastDate(measures.data), triedFoodIds: new Set(food.data.tries.map((t) => t.data.foodId)) })
  // La idea de alimento (D26): la misma función que el aviso semanal, con los mismos datos.
  const foodIdea = born ? ideaFor({ months, day, tries: food.data.tries, dismissed: food.data.dismissed }) : null
  const data: TodayData = {
    sleeps: sleep.data.sleeps,
    running: sleep.data.running,
    meds,
    upcoming,
    week: week.data,
    past: past.data,
    development: development.data,
    ideas: { suggestions, food: foodIdea },
    foodRemindersKey: `${food.data.tries.length}|${food.data.tries.filter((t) => t.data.reaction == null).length}|${JSON.stringify(food.data.dismissed)}|${day}`,
    total: total.data,
  }
  const facts: TodayFacts = {
    born,
    ageDays: diffDays(child.data.birthDate, day),
    day,
    lastSleepDate: sleep.data.lastDate,
    sleepRunning: !!sleep.data.running,
    activeMeds: meds.length,
    pending: upcoming.pending.length,
    upcoming: upcoming.next.length,
    weekPhotos: week.data.entries.length,
    hasPast: !!past.data,
    developmentIdea: !!development.data,
    ideas: suggestions.length + (foodIdea ? 1 : 0),
    total: total.data,
  }
  return { facts, data }
}
