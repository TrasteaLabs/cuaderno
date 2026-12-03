import { articleForAge, FEEDING_STAGE_ARTICLES } from '../../content/guides'
import { ageAt } from '../../domain/age'
import { addMonths, formatCompactDate, today } from '../../domain/dates'
import { AVAILABILITY_LABEL, COMPLEMENTARY_START, FOOD_STATUS_LABEL, foodAvailability, foodHistories, historyLine, likedLine, type FoodStatus } from '../../domain/food'
import { ideaCandidates, type IdeaReason } from '../../domain/foodIdea'
import type { Tool } from '.'
import { guideOrigin } from '../origin'
import { EMPTY } from './args'

/**
 * `foods`: lo que ha probado y cómo lo toleró, con `foodHistories` (D23): un resumen de lo apuntado, no un juicio.
 * Con el total y cuántos de cada estado, contados como en Alimentación › Probados, para que el modelo no los cuente
 * (H14; en H31 dijo 37 donde la app decía 30).
 * `suggest_food` (H18): ideas de alimento para su edad con `ideaCandidates`, la misma regla que la idea de Hoy (D26):
 * nunca lo ya probado, ni lo que comparte alérgeno con algo en lo que notasteis algo, ni lo que aún no puede tomar.
 * Antes de los 6 meses, «aún no» y ninguna; antes de nacer, sin edades (H21). La marca es la guía de comer de su edad.
 */

const NOTEBOOK = { kind: 'notebook' } as const
const STATUS = 'Mirando lo que ha probado'
const STATUSES: Exclude<FoodStatus, 'sin_probar'>[] = ['en_observacion', 'tolerado', 'reaccion', 'diagnosticada']

export const foodsTool: Tool = {
  def: {
    name: 'foods',
    description:
      'Los alimentos que ha probado y cómo le sentaron, según lo apuntado: tolerado (sin reacción), reaccion (notasteis algo), diagnosticada o en_observacion (falta anotar cómo fue). Trae total (cuántos alimentos distintos) y byStatus (cuántos de cada estado), ya contados: no los cuentes tú. Es lo apuntado, no una valoración.',
    parameters: { type: 'object', properties: { status: { type: 'string', enum: STATUSES, description: 'Solo los de este estado' } } },
  },
  async run(raw, { store, child, now }) {
    const { status } = raw as { status?: FoodStatus }
    const tries = await store.list<'food_try'>({ types: ['food_try'], childId: child.id, order: 'asc' })
    if (!tries.length) return { content: EMPTY, origin: null, status: STATUS }
    const fmt = (d: string) => formatCompactDate(d, now)
    const foods = [...foodHistories(tries).values()]
      .filter((h) => !status || h.status === status)
      .sort((a, b) => a.foodName.localeCompare(b.foodName, 'es'))
      .map((h) => {
        const liked = likedLine(h)
        const notes = h.tries.map((t) => t.data.text?.trim()).filter((x): x is string => !!x)
        return {
          name: h.foodName,
          status: h.status,
          statusLabel: FOOD_STATUS_LABEL[h.status],
          history: historyLine(h, fmt),
          ...(liked ? { liked } : {}),
          times: h.tries.length,
          first: h.first,
          last: h.last,
          ...(notes.length ? { notes } : {}),
        }
      })
    if (!foods.length) return { content: { total: 0, foods: [], note: 'Ninguno con ese estado' }, origin: null, status: STATUS }
    const byStatus: Record<string, number> = {}
    for (const f of foods) byStatus[f.statusLabel] = (byStatus[f.statusLabel] ?? 0) + 1
    const note = `En total, ${foods.length} ${foods.length === 1 ? 'alimento distinto' : 'alimentos distintos'}${status ? ' con ese estado' : ''}, como cuenta la app: di esa cifra, no los cuentes.`
    return { content: { total: foods.length, byStatus, foods, note }, origin: NOTEBOOK, status: STATUS }
  },
}

const REASON: Record<IdeaReason, string> = {
  alergeno: 'Alérgeno que aún no ha probado (las guías piden no retrasarlos, de uno en uno)',
  hierro: 'Rico en hierro',
  nuevo: 'Aún no lo ha probado',
}

export const suggestFoodTool: Tool = {
  def: {
    name: 'suggest_food',
    description:
      'Ideas de alimento para hoy según su edad, lo que ya ha probado y cómo le sentó, con la guía de alimentación de su edad. Úsala cuando pregunten qué le pueden dar. Son ideas, no tareas ni una valoración.',
    parameters: { type: 'object', properties: {} },
  },
  async run(_raw, { store, child, now }) {
    const status = 'Buscando una idea de alimento'
    const { born, birthDate } = child.data
    if (born === false) return { content: { notBorn: true, ideas: [], note: 'Aún no ha nacido: todavía no hay sugerencias de alimentos.' }, origin: NOTEBOOK, status }
    const day = today(now)
    const months = ageAt(birthDate, day).months
    const article = articleForAge(FEEDING_STAGE_ARTICLES, months)
    const origin = guideOrigin(article)
    const source = { title: origin.kind === 'guide' ? `${article.title} · ${origin.sourceTitle}` : article.title, url: origin.kind === 'guide' ? origin.url : '' }
    if (months < COMPLEMENTARY_START) {
      return {
        content: {
          tooEarly: true,
          ideas: [],
          startsAt: addMonths(birthDate, COMPLEMENTARY_START),
          note: `Aún no: según la guía, los alimentos se empiezan hacia los ${COMPLEMENTARY_START} meses. Hasta entonces, ninguna idea.`,
          source,
        },
        origin,
        status,
      }
    }
    const tries = await store.list<'food_try'>({ types: ['food_try'], childId: child.id, order: 'asc' })
    const ideas = ideaCandidates({ months, day, tries, dismissed: {} })
      .slice(0, 5)
      .map((i) => ({
        name: i.food.name,
        reason: i.allergen ? `${REASON.alergeno}: ${i.allergen.label}` : REASON[i.reason],
        availability: AVAILABILITY_LABEL[foodAvailability(i.food, months).status],
        ...(i.food.caution ? { caution: i.food.caution } : {}),
      }))
    const notOffered = [...foodHistories(tries).values()]
      .filter((h) => h.status === 'reaccion' || h.status === 'diagnosticada')
      .map((h) => ({ name: h.foodName, statusLabel: FOOD_STATUS_LABEL[h.status] }))
    return {
      content: {
        ideas,
        notOffered,
        note: 'Ideas de la guía para su edad, sin lo ya probado ni lo que se parece a algo en lo que notasteis algo. Ante una reacción, su pediatra.',
        source,
      },
      origin,
      status,
    }
  },
}
