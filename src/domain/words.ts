import { formatCompactDate } from './dates'
import type { Entry, WordData } from './types'
import type { Store } from '../store/records'

/**
 * Sus palabras (2.2.0, D75): la lista de las que dice, con su día. Sin referencias ni comparaciones: ni cuántas
 * «suelen» decirse a una edad ni ninguna otra cifra que no sea la cuenta de las suyas.
 */

/** Cuándo es la misma palabra: sin mayúsculas ni espacios de más; las tildes cuentan («papá» no es «papa»). */
export const wordKey = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es-ES')

/** Lo que se enseña: lo que quiere decir, si se dijo; si no, la palabra como la dice. */
export const wordShown = (d: Pick<WordData, 'word' | 'means'>) => d.means?.trim() || d.word.trim()

/** Una fecha que no se parte entre líneas («14 mar»). */
const unbroken = (s: string) => s.replace(/ /g, '\u00a0')

/** El día corto, sin partir: «14 mar». */
export const wordDay = (e: Entry<'word'>, now?: Date) => (e.date ? unbroken(formatCompactDate(e.date, now)) : '')

/**
 * Una por palabra y sin las quitadas, de la más reciente a la más antigua. Si se apuntó dos veces (en los dos móviles
 * antes de sincronizar), se queda la del primer día: es cuando la dijo.
 */
export function distinctWords(words: Entry<'word'>[]): Entry<'word'>[] {
  const first = new Map<string, Entry<'word'>>()
  for (const w of words) {
    if (w.deletedAt) continue
    const k = wordKey(w.data.word)
    const seen = first.get(k)
    if (!seen || (w.date ?? '') < (seen.date ?? '') || ((w.date ?? '') === (seen.date ?? '') && w.updatedAt > seen.updatedAt)) first.set(k, w)
  }
  return [...first.values()].sort((a, b) => ((b.date ?? '') !== (a.date ?? '') ? ((b.date ?? '') < (a.date ?? '') ? -1 : 1) : b.createdAt < a.createdAt ? -1 : 1))
}

/**
 * Las demás, sin `except` (la que se corrige) ni sus copias: apuntada en los dos móviles, la otra copia es la misma
 * palabra, no una repetida, y si contara no se podría corregir ninguna.
 */
function others(words: Entry<'word'>[], except?: string): Entry<'word'>[] {
  const self = except ? words.find((w) => w.id === except) : undefined
  return words.filter((w) => w.id !== except && !(self && wordKey(w.data.word) === wordKey(self.data.word)))
}

/** Todas las copias vivas de una palabra (la de este móvil y, si se apuntó también en el otro, la de allí). */
export const copiesOf = (words: Entry<'word'>[], e: Entry<'word'>) => words.filter((w) => !w.deletedAt && wordKey(w.data.word) === wordKey(e.data.word))

/**
 * Quita una palabra (borrado lógico) con todas sus copias vivas, en un solo guardado: si no, al quitar la de la lista
 * aparecería la del otro móvil en su lugar. Devuelve cómo deshacerlo.
 */
export async function removeWord(store: Store, e: Entry<'word'>): Promise<() => Promise<void>> {
  const ids = await store.batch(async (tx) => {
    const copies = copiesOf(await store.list<'word'>({ types: ['word'], childId: e.childId ?? undefined }, tx), e)
    for (const w of copies) await store.markDeleted(w.id, tx)
    return copies.map((w) => w.id)
  }, ['word'])
  return async () => {
    for (const id of ids) await store.restore(id)
  }
}

/** La que ya está con esa palabra (sin contar `except`, la que se corrige, ni sus copias), o `null`. */
export function findWord(words: Entry<'word'>[], text: string, except?: string): Entry<'word'> | null {
  const k = wordKey(text)
  if (!k) return null
  return distinctWords(others(words, except)).find((w) => wordKey(w.data.word) === k) ?? null
}

/**
 * La que ya está y quiere decir eso, aunque se dijera de otra forma («agua» cuando ya está «aba», agua): no impide
 * apuntarla (que ahora la diga bien es otra palabra, D75), pero se avisa para no repetirla sin querer.
 */
export function findMeaning(words: Entry<'word'>[], text: string, except?: string): Entry<'word'> | null {
  const k = wordKey(text)
  if (!k) return null
  return distinctWords(others(words, except)).find((w) => !!w.data.means && wordKey(w.data.means) === k && wordKey(w.data.word) !== k) ?? null
}

/** «12 palabras», «1 palabra». */
export const wordCount = (n: number) => (n === 1 ? '1 palabra' : `${n} palabras`)

/** La fila de Su voz: «12 palabras · la última, «agua»». */
export function wordsLine(words: Entry<'word'>[]): string {
  const list = distinctWords(words)
  if (!list.length) return 'Ninguna apuntada'
  const last = `«${wordShown(list[0].data)}»`
  return list.length === 1 ? `${wordCount(1)} · ${last}` : `${wordCount(list.length)} · la última, ${last}`
}

/**
 * La fila de Su desarrollo: «la última, «agua», el 11 oct», sin la cuenta (va junto a las referencias de su edad y se
 * leería como una comparación; la cuenta está en Sus palabras). Con una, ««agua», el 11 oct»; sin ninguna, nada.
 */
export function lastWordLine(words: Entry<'word'>[], now?: Date): string | undefined {
  const list = distinctWords(words)
  if (!list.length) return undefined
  const day = wordDay(list[0], now)
  const last = `«${wordShown(list[0].data)}»${day ? `, el ${day}` : ''}`
  return list.length === 1 ? last : `la última, ${last}`
}

/** Las de un día en una fila del Diario: «3 palabras nuevas: agua, pan, mamá». */
export function wordsOfDay(words: Entry<'word'>[]): string {
  return `${words.length} palabras nuevas: ${words.map((w) => wordShown(w.data)).join(', ')}`
}
