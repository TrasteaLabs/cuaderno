import sleepContent from '../../content/sleep.json'

/** La franja de edad que le toca: la última que ya ha empezado (a los 3 meses, aún la de 0-3). */
export function guideForAge(months: number) {
  const last = sleepContent.byAge[sleepContent.byAge.length - 1]
  if (months < 0 || months > last.toMonths) return null
  return [...sleepContent.byAge].reverse().find((b) => months >= b.fromMonths) ?? null
}

const sourceMap = new Map(sleepContent.sources.map((s) => [s.id, s]))
/** Las fuentes de una referencia, para `GuideSource`. */
export const sourcesOf = (ids: string[]) => [...new Set(ids)].flatMap((id) => sourceMap.get(id) ?? []).map((s) => ({ title: s.title, org: s.org, url: s.url, date: s.date }))
