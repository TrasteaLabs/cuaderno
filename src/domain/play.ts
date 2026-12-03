import play from '../content/play.json'
import type { IsoDate } from './types'

/**
 * Ideas de juego por edad (D97): las del tramo de su edad de ahora, de 0 a 36 meses, sacadas de guías oficiales
 * (`docs/investigacion/juego.*`, generado a `src/content/play.json`). Son guía general: no se apuntan, no valoran
 * y no piden nada. La edad es la de la app (meses cumplidos, sin edad corregida).
 */

export const PLAY_MAX_MONTHS = 36
export const PLAY_REVIEWED_AT = play.reviewedAt as IsoDate
export const PLAY_SOURCES = play.sources as { id: string; org: string; title: string; url: string; date: string | null }[]

export interface PlayIdea {
  id: string
  text: string
  sources: string[]
  strength: 'consenso' | 'recomendacion' | 'orientativo'
}
export interface PlayBand {
  from: number
  to: number
  ideas: PlayIdea[]
}
export const PLAY_BANDS = play.bands as PlayBand[]

/** El tramo de su edad en meses cumplidos (from <= months < to); null antes de nacer (months < 0) o desde PLAY_MAX_MONTHS. */
export function playBand(months: number): PlayBand | null {
  if (months < 0 || months >= PLAY_MAX_MONTHS) return null
  return PLAY_BANDS.find((b) => months >= b.from && months < b.to) ?? null
}

// Los años enteros desde los 2 («2 años», «3 años»); el resto, en meses, como la lista de los CDC.
const isYears = (n: number) => n >= 24 && n % 12 === 0

/** «de 0 a 2 meses», «de 15 a 18 meses», «de 18 meses a 2 años», «de 2 años a 30 meses», «de 30 meses a 3 años». */
export function bandLabel({ from, to }: Pick<PlayBand, 'from' | 'to'>): string {
  if (!isYears(from) && !isYears(to)) return `de ${from} a ${to} meses`
  const unit = (n: number) => (isYears(n) ? `${n / 12} años` : `${n} meses`)
  return `de ${unit(from)} a ${unit(to)}`
}

/** Las fuentes que usan las ideas de un tramo, sin repetir. */
export function bandSources(band: PlayBand): typeof PLAY_SOURCES {
  const ids = new Set(band.ideas.flatMap((i) => i.sources))
  return PLAY_SOURCES.filter((s) => ids.has(s.id))
}
