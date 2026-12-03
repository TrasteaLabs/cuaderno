import type { Article } from './model'
import { SLEEP_AGE_ARTICLES, SLEEP_ARTICLES } from './sleep'
import { FEEDING_ARTICLES, FEEDING_STAGE_ARTICLES, FEEDING_TOPIC_ARTICLES } from './feeding'

export const ARTICLES: Article[] = [...SLEEP_ARTICLES, ...FEEDING_ARTICLES]

export function articleById(id: string | undefined): Article | undefined {
  return ARTICLES.find((a) => a.id === id)
}

/** La guía de una serie que corresponde a una edad (en meses); antes de nacer, la primera. */
export function articleForAge(series: Article[], months: number): Article {
  return series.find((a) => a.months && months >= a.months[0] && months < a.months[1]) ?? (months < 0 ? series[0] : series[series.length - 1])
}

export { SLEEP_AGE_ARTICLES, FEEDING_STAGE_ARTICLES, FEEDING_TOPIC_ARTICLES }
export { DORMIR_SEGURO, RUTINAS, CONSULTAR_SUENO } from './sleep'
