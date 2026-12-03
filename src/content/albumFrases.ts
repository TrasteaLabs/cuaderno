/**
 * Frases que el álbum sugiere (D34). Escritas a mano, cortas y sin valorar nada: acompañan a las fotos,
 * nunca dicen lo que «debería» hacer. Todas se pueden cambiar en la vista previa.
 * Una frase con formas es [niña, niño, sin sexo] (016): sin la tercera, sin sexo va la de niño, que también vale
 * para «el bebé».
 */

export type Phrase = string | [string, string] | [string, string, string]

/** Una por cada mes del primer año (0 = el mes en que nace). */
export const MONTH_PHRASES: Phrase[] = [
  ['Recién llegada', 'Recién llegado', 'Acabas de llegar'],
  'Eres pura calma',
  'Primeras sonrisas',
  'Cada día más tú',
  'Todo te llama la atención',
  'Manos a todo',
  'Descubriendo el mundo',
  'Cada día, una aventura',
  'Nada se te escapa',
  ['Exploradora nata', 'Explorador nato', 'Con ganas de explorarlo todo'],
  'Siempre en movimiento',
  'Casi un año',
]

/** Para después del primer año: se van turnando. */
export const LATER_PHRASES: Phrase[] = [
  'Paso a paso',
  'Tu mundo crece',
  ['Siempre curiosa', 'Siempre curioso', 'Curiosidad sin fin'],
  'Risas de todos los días',
  'Cada día nos sorprendes',
  'Así eras a esta edad',
  'Nuestra alegría',
  ['Pequeña gran aventurera', 'Pequeño gran aventurero', 'Una gran aventura'],
  'Días que no queremos olvidar',
  'Creciendo a tu manera',
]

/** Para las páginas de un día o una semana (viajes, Navidad…). */
export const DAY_PHRASES: Phrase[] = ['Un día para recordar', 'Qué buen día', 'Pequeños grandes momentos', 'Así lo pasamos', 'Días de los buenos']

/** Frase de la apertura según el álbum. */
export const OPENING_PHRASES: Record<string, Phrase> = {
  year0: 'Un año de risas, descubrimientos y mucho amor.',
  year: 'Otro año lleno de primeras veces.',
  newborn: 'Los primeros días de tu vida.',
  summer: 'Días de sol, agua y siestas largas.',
  xmas: 'Luces, papel de regalo y mucha familia.',
  birthday: 'Un año más, y qué año.',
  may: 'Cruces, patios y feria.',
  people: 'Juntos es mejor.',
  trip: 'Un viaje para recordar.',
  custom: 'Pequeños momentos, grandes recuerdos.',
}

export const CLOSING_PHRASE = 'Y esto no ha hecho más que empezar'
export const BACK_PHRASE = 'Qué suerte tenerte'
export const FAVORITES_TITLE = 'Nuestros momentos favoritos'
export const MORE_TITLE = 'Más momentos'
export const FIRSTS_TITLE = 'Lo que fue aprendiendo'

export function phrase(p: Phrase, sex: 'f' | 'm' | null | undefined): string {
  if (typeof p === 'string') return p
  return sex === 'f' ? p[0] : sex === 'm' ? p[1] : (p[2] ?? p[1])
}
