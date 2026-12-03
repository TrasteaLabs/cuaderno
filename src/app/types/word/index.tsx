import type { FormProps } from '../../editor/forms'
import { useNav } from '../../router'
import { useLive } from '../../services'
import type { TypeModule, TypeView, ViewProps } from '../registry'
import { icon } from '../shared'
import { Text } from '../view'
import { today } from '../../../domain/dates'
import { entryDraft } from '../../../domain/draft'
import { to } from '../../../domain/paths'
import type { Entry } from '../../../domain/types'
import { wordSpec } from '../../../domain/types/word'
import { findMeaning, findWord, wordDay, wordShown, wordsOfDay } from '../../../domain/words'
import { DateField, TextField } from '../../../ui/fields'

/** «aba» ya está, del 14 mar. */
export const repeatedText = (w: Entry<'word'>) => `«${w.data.word.trim()}» ya está, del ${wordDay(w)}`

/** «agua» ya está como «aba», del 14 mar. */
export const meaningText = (w: Entry<'word'>) => `«${wordShown(w.data)}» ya está como «${w.data.word.trim()}», del ${wordDay(w)}`

/** Lo que se dice de la palabra escrita, si ya está: la misma (no se guarda otra vez) o la que quiere decir eso (se avisa). */
export function wordNotice(words: Entry<'word'>[], text: string, except?: string): { repeated: Entry<'word'> | null; text: string | null } {
  const repeated = findWord(words, text, except)
  if (repeated) return { repeated, text: repeatedText(repeated) }
  const same = findMeaning(words, text, except)
  return { repeated: null, text: same ? meaningText(same) : null }
}

/**
 * Una palabra, en el formulario de siempre (al editarla desde su hoja del Diario). Lo normal es apuntarla en su lista
 * (`WordsScreen`), que tiene su propia hoja con los mismos campos.
 */
function WordForm({ draft, setData, setDraft, child, existing }: FormProps<'word'>) {
  const { data: words } = useLive(({ store }) => store.list<'word'>({ types: ['word'], childId: child.id }), [child.id], ['word'])
  const notice = words ? wordNotice(words, draft.data.word ?? '', existing?.id).text : null
  return (
    <>
      <TextField label="La palabra, como la dice" value={draft.data.word ?? ''} onChange={(word) => setData({ word })} autoCapitalize="none" autoComplete="off" spellCheck={false} hint={notice ? <span role="status">{notice}</span> : undefined} />
      <TextField label="Qué quiere decir (opcional)" value={draft.data.means ?? ''} onChange={(means) => setData({ means })} placeholder="Si no se entiende: «aba», agua" autoComplete="off" />
      <DateField label="Qué día" value={draft.date} onChange={(date) => setDraft({ date })} max={today()} min={child.data.birthDate} />
      <TextField label="Cómo fue (opcional)" value={draft.data.context ?? ''} onChange={(context) => setData({ context })} placeholder="Señalando el vaso…" autoComplete="off" />
    </>
  )
}

/** Cómo la dice y cómo fue, y el paso a la lista. */
function WordBody({ subtitle }: ViewProps<'word'>) {
  const nav = useNav()
  return (
    <>
      <Text>{subtitle}</Text>
      <button className="link-btn" onClick={() => nav.push(to.words())}>
        Ver sus palabras
      </button>
    </>
  )
}

const wordView: TypeView<'word'> = { Body: WordBody }

export const wordModule: TypeModule<'word'> = {
  spec: wordSpec,
  icon,
  view: wordView,
  timeline: {
    // En el orden en que se apuntaron (el reloj lógico crece siempre, aunque sea el mismo minuto).
    // A la lista, en su mes (no por arriba).
    day: { title: (list) => wordsOfDay([...list].sort((a, b) => (a.hlc < b.hlc ? -1 : 1))), target: (list) => to.words({ dia: list[0].date ?? undefined }) },
  },
  capture: {
    word: { icon: 'chat', label: 'Palabra nueva', sub: 'En sus palabras', cat: 'memory', target: () => to.words({ nueva: true }) },
  },
  editor: {
    Form: WordForm,
    title: () => 'Una palabra nueva',
    // El día en que la dijo, sin hora.
    newDraft: (params) => ({ type: 'word', date: params.date ?? today(), time: '', data: { word: params.word ?? '' } }),
    draftFromEntry: (e) => ({ ...entryDraft(e), time: '' }),
    // La misma palabra no se apunta dos veces (D75).
    async check(d, { store, child, existing }) {
      const repeated = findWord(await store.list<'word'>({ types: ['word'], childId: child.id }), d.data.word ?? '', existing?.id)
      return repeated ? repeatedText(repeated) : null
    },
  },
}
