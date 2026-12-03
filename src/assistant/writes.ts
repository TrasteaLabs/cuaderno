import { readActiveChild } from '../domain/children'
import { today } from '../domain/dates'
import { clean } from '../domain/draft'
import type { ProposalRow, ProposalType } from '../domain/spoken'
import type { Entry, QuestionData } from '../domain/types'
import { specOf } from '../domain/types/registry'
import type { Store } from '../store/records'
import { normalizeText } from '../store/text'
import type { Answer } from './ask'
import { MODELS } from './models'
import type { ProviderId, Tier } from './provider'
import { FACT_MAX } from './tools/local'

/**
 * Las únicas escrituras del asistente en el cuaderno (plan del 005, H26; 006 P3, H6): guardar una duda al acabar una
 * respuesta que lo pide (H22), apuntar un hecho que la familia ha aceptado (H24) y apuntar lo que la familia ha marcado
 * en la tarjeta (`commitProposal`). Las tres solo crean; el único borrado es «Deshacer» de la tarjeta
 * (`undoCommitted`), lógico y solo de los ids que acaba de crear (lo vigila `onlyWrites.test.ts`). Son registros
 * normales: llevan autor, viajan cifrados y se fusionan (H25).
 */

/** Lo que necesita escribir: crear, y leer la niña, la firma del móvil y los hechos ya apuntados. */
export type WriteStore = Pick<Store, 'create' | 'list' | 'getMeta'>

/** La firma de quien usa este móvil (la misma clave de `meta` que los recuerdos, D32). */
const META_AUTHOR = 'author'

/** Lo más largo de un hecho: lo mismo que admite `propose_fact`. */
export const FACT_MAX_CHARS = FACT_MAX

export interface QuestionMeta {
  /** La pregunta tal como la escribió la familia. */
  question: string
  provider: ProviderId
  tier: Tier
  now: Date
}

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

async function common(store: WriteStore): Promise<{ childId: string | null; author: string | null }> {
  const child = await readActiveChild(store)
  const author = (await store.getMeta(META_AUTHOR))?.trim() || null
  return { childId: child?.id ?? null, author }
}

/**
 * Guarda la respuesta como duda si acabó bien y lo pide su marca de origen (`answer.saveAsQuestion`, de `origin.ts`).
 * Sin respuesta (cortada, con error o parada), con `saveAsQuestion: false` o sin texto, no guarda nada y da `null`.
 */
export async function saveQuestion(store: WriteStore, answer: Answer | null | undefined, meta: QuestionMeta): Promise<Entry<'question'> | null> {
  if (!answer?.saveAsQuestion) return null
  const question = meta.question.trim()
  const text = answer.text.trim()
  if (!question || !text) return null
  const { childId, author } = await common(store)
  const data: QuestionData = {
    question,
    answer: text,
    // La marca se copia como datos: una duda guardada no cambia si luego cambia la guía.
    origin: answer.origin.map((o) => ({ ...o })),
    forPediatrician: false,
    ...(author ? { author } : {}),
    provider: meta.provider,
    model: MODELS[meta.provider][meta.tier],
  }
  return store.create({ type: 'question', childId, date: today(meta.now), time: hhmm(meta.now), data })
}

/**
 * Apunta un hecho de «Lo que sabe de vosotros» que la familia ha aceptado (proponerlo no escribe: `propose_fact`). Vacío
 * o de más de `FACT_MAX_CHARS`, no se guarda; si ya está apuntado (sin contar tildes ni mayúsculas), da el que había.
 */
export async function acceptFact(store: WriteStore, text: string, now: Date = new Date()): Promise<Entry<'family_fact'> | null> {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean || clean.length > FACT_MAX_CHARS) return null
  const same = (await store.list<'family_fact'>({ types: ['family_fact'] })).find((e) => normalizeText(String(e.data.text ?? '')) === normalizeText(clean))
  if (same) return same
  const { childId, author } = await common(store)
  return store.create({ type: 'family_fact', childId, date: today(now), data: { text: clean, ...(author ? { author } : {}) } })
}

/** Lo que necesita apuntar lo de la tarjeta: crear dentro de un `batch`, borrar (lógico) y leer la firma del móvil. */
export type ProposalWriteStore = Pick<Store, 'create' | 'batch' | 'markDeleted' | 'list' | 'getMeta'>

/** Una fila de la tarjeta que no pasa la validación de su formulario: no se apunta ninguna (todo o nada). */
export class ProposalInvalidError extends Error {
  readonly key: string
  constructor(key: string, reason: string) {
    super(`No se puede apuntar «${key}»: ${reason}`)
    this.key = key
  }
}

/** Los tipos que firman quien los apunta (recuerdos, D32), como en sus formularios. */
const AUTHORED: ProposalType[] = ['milestone', 'note']
const PROPOSAL_TYPES: ProposalType[] = ['sleep', 'food_try', 'measurement', 'word', 'milestone', 'note']

/**
 * Apunta lo marcado en la tarjeta (H6): solo las filas `checked` y sin `problem`. Cada una pasa la misma validación y
 * el mismo `prepare` que su formulario (`saveDraft`), y el hito y la nota llevan la firma del móvil. Todas en **un**
 * `batch`: si una no pasa o el almacén falla, no se escribe ninguna. Devuelve los ids, en el orden de las filas. `now`
 * no cambia nada (las fechas ya las resolvió `buildProposal`); está en el contrato para los tests y por si un tipo
 * nuevo lo pide.
 */
export async function commitProposal(store: ProposalWriteStore, child: Entry<'child'>, rows: ProposalRow[], _now: Date = new Date()): Promise<string[]> {
  const chosen = rows.filter((r) => r.checked && !r.problem)
  if (!chosen.length) return []
  for (const r of chosen) {
    const reason = !/^\d{4}-\d{2}-\d{2}$/.test(r.draft.date) ? 'falta la fecha' : (specOf(r.type).validate?.(r.draft as never) ?? null)
    if (reason) throw new ProposalInvalidError(r.key, reason)
  }
  const author = (await store.getMeta(META_AUTHOR))?.trim() || null
  const types = [...new Set(chosen.map((r) => r.type))]
  return store.batch(async (tx) => {
    const ids: string[] = []
    for (const r of chosen) {
      const spec = specOf(r.type)
      const ready = spec.prepare ? spec.prepare(r.draft as never, { child, existing: null }) : { date: r.draft.date, time: r.draft.time || null, data: r.draft.data }
      const data = clean(ready.data) as Record<string, unknown>
      if (author && AUTHORED.includes(r.type) && !data.author) data.author = author
      const saved = await store.create({ type: r.type, childId: child.id, date: ready.date, time: ready.time, data: data as never }, tx)
      ids.push(saved.id)
    }
    return ids
  }, types)
}

/**
 * «Deshacer» de la tarjeta (H7): borra (lógico) justo esos ids, y ninguno más, en otro `batch`. Viaja como cualquier
 * borrado. Uno que ya no está o ya se borró se deja como está.
 */
export async function undoCommitted(store: ProposalWriteStore, ids: string[]): Promise<void> {
  if (!ids.length) return
  // Se avisa a quien escuche cualquiera de los tipos que puede apuntar la tarjeta: son pocos y así no hace falta leerlos.
  await store.batch(async (tx) => {
    for (const id of ids) await store.markDeleted(id, tx)
  }, PROPOSAL_TYPES)
}
