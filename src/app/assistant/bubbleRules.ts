import { TURTLE_SCREENS, type TurtleScreen } from './turtleRules'

/**
 * La burbuja de la tortuga (005, diseno.md › «La burbuja»; plan › «La burbuja (P5b)»): frases nuestras, elegidas
 * por reglas fijas con datos del propio móvil. Pura: sin modelo, sin red y sin leer nada (los datos los reúne
 * `useBubbleFacts`). Nada que prediga ni nada médico; las frases y sus preguntas son las de la tabla del diseño.
 */
export interface BubbleFacts {
  /** Hay un sueño en curso: la tortuga descansa y no habla. */
  resting: boolean
  /** Minutos desde que acabó el último sueño (`null` si no hay ninguno acabado). */
  sleepEndedMinAgo: number | null
  /** Hay algo de hoy en «Lo próximo» (una cita o un trámite con fecha de hoy). */
  upcomingToday: boolean
  /** Hoy cumple meses (o semanas, el primer mes). */
  monthsBirthdayToday: { n: number; unit: 'mes' | 'semana' } | null
  /** Apuntes de hoy en el Diario. */
  entriesToday: number
  /** Hay una foto suya de hoy hace un mes (o un año). */
  photoAnniversary: 'month' | 'year' | null
  /** Con `'year'`, hace cuántos años (1 si no se dice). */
  photoYearsAgo?: number
  /** Hay alguna medida apuntada. */
  hasMeasurements: boolean
  /** Su nombre, para la frase por defecto de Hoy (decidido por la coordinación: no estaba en el contrato). */
  name: string
}

export interface BubbleLine {
  id: string
  text: string
  /** La pregunta que deja escrita en la conversación (vacía en las de «por defecto»). */
  question: string
}

/** El aire de un sueño recién acabado: menos de 30 minutos. */
const JUST_WOKE_MIN = 30
/** Desde cuántos apuntes del día ofrece el resumen. */
const ENTRIES_FOR_SUMMARY = 3

const yearsText = (n = 1) => (n === 1 ? 'un año' : `${n} años`)

type Rule = (f: BubbleFacts) => BubbleLine | null

const plural = (n: number, unit: 'mes' | 'semana') => `${n} ${n === 1 ? unit : unit === 'mes' ? 'meses' : 'semanas'}`

/** Las reglas de cada pestaña, en el orden de la tabla: sale la primera que se cumple y no ha salido hoy. */
const RULES: Partial<Record<TurtleScreen, Rule[]>> = {
  hoy: [
    (f) =>
      f.sleepEndedMinAgo !== null && f.sleepEndedMinAgo >= 0 && f.sleepEndedMinAgo < JUST_WOKE_MIN
        ? { id: 'hoy-desperto', text: 'Ya se despertó. ¿Os cuento su sueño?', question: '¿Cómo ha dormido hoy?' }
        : null,
    (f) => (f.upcomingToday ? { id: 'hoy-proximo', text: '¿Os cuento lo que tenéis hoy?', question: '¿Qué tenemos hoy?' } : null),
    (f) =>
      f.monthsBirthdayToday
        ? { id: 'hoy-cumple', text: `Hoy cumple ${plural(f.monthsBirthdayToday.n, f.monthsBirthdayToday.unit)}. ¿Repasamos su ${f.monthsBirthdayToday.unit}?`, question: f.monthsBirthdayToday.unit === 'mes' ? '¿Qué hemos apuntado este mes?' : '¿Qué hemos apuntado esta semana?' }
        : null,
    (f) => ({ id: 'hoy', text: `¿Qué queréis saber de ${f.name}?`, question: '' }),
  ],
  diario: [
    (f) =>
      f.entriesToday >= ENTRIES_FOR_SUMMARY
        ? { id: 'diario-resumen', text: `Hoy lleváis ${f.entriesToday} apuntes. ¿Os hago el resumen?`, question: 'Resúmeme lo apuntado hoy' }
        : null,
    () => ({ id: 'diario', text: '¿Busco algo de lo apuntado?', question: '' }),
  ],
  recuerdos: [
    (f) =>
      f.photoAnniversary
        ? f.photoAnniversary === 'month'
          ? { id: 'recuerdos-foto', text: 'Hoy hace un mes de una foto suya. ¿La veis?', question: 'Enséñame la foto de hace un mes' }
          : { id: 'recuerdos-foto', text: `Hoy hace ${yearsText(f.photoYearsAgo)} de una foto suya. ¿La veis?`, question: `Enséñame la foto de hace ${yearsText(f.photoYearsAgo)}` }
        : null,
    () => ({ id: 'recuerdos', text: '¿Busco alguna foto suya?', question: '' }),
  ],
  expediente: [(f) => (f.hasMeasurements ? { id: 'expediente-medidas', text: '¿Os busco alguna de sus medidas?', question: '¿Cuáles son sus últimas medidas?' } : null)],
}

/** Todos los `id` de frase, para `__demo.turtle(estado, { bubble })` y los tests. */
export const BUBBLE_IDS = ['hoy-desperto', 'hoy-proximo', 'hoy-cumple', 'hoy', 'diario-resumen', 'diario', 'recuerdos-foto', 'recuerdos', 'expediente-medidas'] as const

/**
 * La frase de la burbuja, o `null` si no toca: en las pantallas de consulta, con la tortuga descansando o si todas
 * las que se cumplen ya han salido hoy en este móvil (`shownToday`, los `id` mostrados hoy).
 * `now` queda en el contrato para reglas de hora; las de hoy llegan ya calculadas en `facts`.
 */
export function bubbleLine(screen: TurtleScreen, facts: BubbleFacts, _now: Date, shownToday: string[]): BubbleLine | null {
  if (!TURTLE_SCREENS[screen].bubble || facts.resting) return null
  for (const rule of RULES[screen] ?? []) {
    const line = rule(facts)
    if (line && !shownToday.includes(line.id)) return line
  }
  return null
}

/** La frase de un `id`, con los datos que la hacen salir (solo para `__demo`: la enseña aunque ya haya salido). */
export function bubbleById(id: string, name: string): { screen: TurtleScreen; line: BubbleLine } | null {
  const base: BubbleFacts = { resting: false, sleepEndedMinAgo: null, upcomingToday: false, monthsBirthdayToday: null, entriesToday: 0, photoAnniversary: null, hasMeasurements: false, name }
  const facts: Record<(typeof BUBBLE_IDS)[number], [TurtleScreen, Partial<BubbleFacts>]> = {
    'hoy-desperto': ['hoy', { sleepEndedMinAgo: 5 }],
    'hoy-proximo': ['hoy', { upcomingToday: true }],
    'hoy-cumple': ['hoy', { monthsBirthdayToday: { n: 2, unit: 'mes' } }],
    hoy: ['hoy', {}],
    'diario-resumen': ['diario', { entriesToday: 6 }],
    diario: ['diario', {}],
    'recuerdos-foto': ['recuerdos', { photoAnniversary: 'month' }],
    recuerdos: ['recuerdos', {}],
    'expediente-medidas': ['expediente', { hasMeasurements: true }],
  }
  const hit = facts[id as (typeof BUBBLE_IDS)[number]]
  if (!hit) return null
  const line = bubbleLine(hit[0], { ...base, ...hit[1] }, new Date(), [])
  return line && line.id === id ? { screen: hit[0], line } : null
}

/** Una vez al día en este móvil: los `id` mostrados hoy, en local (no viaja). `localStorage` puede lanzar. */
export const BUBBLE_STORAGE = 'cuaderno.turtle-bubble'

export function shownToday(day: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(BUBBLE_STORAGE) ?? 'null') as { day?: unknown; ids?: unknown } | null
    return raw && raw.day === day && Array.isArray(raw.ids) ? raw.ids.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function markShown(day: string, id: string): void {
  try {
    const ids = shownToday(day)
    if (!ids.includes(id)) ids.push(id)
    localStorage.setItem(BUBBLE_STORAGE, JSON.stringify({ day, ids }))
  } catch {
    // Sin almacenamiento (navegación privada): sale una vez por visita y no se recuerda; la app sigue.
  }
}
