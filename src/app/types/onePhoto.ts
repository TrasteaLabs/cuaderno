import { entryDraft, type Draft } from '../../domain/draft'
import type { DataByType, Entry } from '../../domain/types'
import type { EditorCtx } from './registry'

type One = 'monthly' | 'daily'
const slotOf = (d: { type: string; data: unknown }) => (d.data as { month?: number; day?: number })[d.type === 'monthly' ? 'month' : 'day']

/**
 * El registro vivo de ese mes o de ese día, sin contar el que se edita. Si ya hubiera dos, el que enseñan sus pantallas:
 * uno con foto y, del mes, el primero (`monthCover`); del día, el último tocado (`dailyDays`).
 */
async function takenBy<K extends One>(d: Draft<K>, { store, child, existing }: EditorCtx): Promise<Entry<K> | null> {
  const list = (await store.list({ types: [d.type], childId: child.id, order: 'asc' })) as Entry<K>[]
  const same = list.filter((e) => e.id !== existing?.id && slotOf(e) === slotOf(d))
  if (d.type === 'daily') same.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return same.find((e) => e.data.files.length > 0) ?? same[0] ?? null
}

/**
 * Una sola foto por mes (y por día de su primer mes): apuntar la de uno que ya la tiene se une a ella, como hace la
 * cámara. Lo nuevo se añade, la foto nueva pasa a ser la portada y no se quita nada de lo que había.
 */
export async function joinTaken<K extends One>(d: Draft<K>, ctx: EditorCtx): Promise<{ existing: Entry<K>; draft: Draft<K> } | null> {
  const taken = await takenBy(d, ctx)
  if (!taken) return null
  const [was, now] = [taken.data, d.data]
  const fresh = now.files.filter((id) => !was.files.includes(id))
  const text = [was.text?.trim(), now.text?.trim()].filter((t, i, all) => t && all.indexOf(t) === i).join('\n\n')
  const cover = now.coverFileId && now.files.includes(now.coverFileId) ? now.coverFileId : fresh[0]
  const data = { ...was, files: [...was.files, ...fresh], text, ...(cover ? { coverFileId: cover } : {}), ...(now.private ? { private: true } : {}) }
  return { existing: taken, draft: { ...entryDraft(taken), data: data as DataByType[K] } }
}

/** Al editar, no se pasa a un mes o a un día que ya tiene la suya. */
export async function slotFree<K extends One>(d: Draft<K>, ctx: EditorCtx, message: string): Promise<string | null> {
  if (!ctx.existing || slotOf(ctx.existing) === slotOf(d)) return null
  return (await takenBy(d, ctx))?.data.files.length ? message : null
}
