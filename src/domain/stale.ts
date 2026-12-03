import { CONTENT_BLOCKS, nextReview, type ContentBlock } from '../content/revision'
import { diffDays, formatShortDate } from './dates'
import type { IsoDate } from './types'

/** Una guía revisada hace más de un año puede haber cambiado (`GuideSource`, los artículos y Ajustes). */
export function isStale(reviewedAt: IsoDate, day: IsoDate): boolean {
  return diffDays(reviewedAt, day) > 365
}

export interface RevisionSummary {
  /** La más antigua y la más reciente. */
  from: IsoDate
  to: IsoDate
  /** El mes de la próxima revisión, «2027-01». */
  next: string
  /** Ya pasó ese mes sin revisar. */
  pending: boolean
  /** Las que pasan de un año, por su nombre. */
  stale: string[]
}

/** «el 8 oct 2026», «entre el 8 y el 26 oct 2026», «entre el 8 oct y el 2 nov 2026» o, entre dos años, las dos enteras. */
export function reviewedRange(from: IsoDate, to: IsoDate): string {
  if (from === to) return `el ${formatShortDate(from)}`
  const [a, b] = [formatShortDate(from).split(' '), formatShortDate(to).split(' ')]
  const start = a[2] !== b[2] ? a.join(' ') : a[1] !== b[1] ? `${a[0]} ${a[1]}` : a[0]
  return `entre el ${start} y el ${b.join(' ')}`
}

/** Lo que dice Ajustes › Acerca de de las guías (C5). */
export function revisionSummary(day: IsoDate, blocks: Pick<ContentBlock, 'label' | 'reviewedAt' | 'every'>[] = CONTENT_BLOCKS): RevisionSummary {
  const dates = blocks.map((b) => b.reviewedAt).sort()
  const next = blocks.map(nextReview).sort()[0]
  return {
    from: dates[0],
    to: dates[dates.length - 1],
    next,
    pending: day.slice(0, 7) > next,
    stale: [...new Set(blocks.filter((b) => isStale(b.reviewedAt, day)).map((b) => b.label))],
  }
}
