import { Icon } from '../../ui/icons/Icon'
import { useEffect, useRef, useState } from 'react'
import { useChild } from '../child'
import { useNav, useParams } from '../router'
import { useLive, useServices } from '../services'
import { wordNotice } from '../types/word'
import { recordingsByMonth, useVoiceRecordings } from './useVoiceRecordings'
import { EmptyState, Screen } from '../../ui/Screen'
import { Sheet } from '../../ui/Sheet'
import { Row } from '../../ui/rows'
import { DateField, TextField } from '../../ui/fields'
import { useFeedback } from '../../ui/feedback'
import { haptic } from '../../native/haptics'
import { today } from '../../domain/dates'
import { clean } from '../../domain/draft'
import { monthLabel, monthOf } from '../../domain/memories'
import { to } from '../../domain/paths'
import type { Entry, WordData } from '../../domain/types'
import { distinctWords, removeWord, wordCount, wordDay, wordShown } from '../../domain/words'
import './words.css'

/** Qué hoja está abierta: una palabra nueva (`entry` null) o una que se corrige. `seq` cambia cada vez que se abre; `focus`, con el foco en la palabra. */
type Open = { entry: Entry<'word'> | null; seq: number; focus?: boolean }

/**
 * Sus palabras (2.2.0, D75): las que dice, con su día, por meses y de la más reciente a la más antigua, y al lado de
 * cada mes su voz de ese mes. **Sin comparar**: ninguna referencia ni cifra que no sea la cuenta de las suyas; el texto
 * propio de esta pantalla es una lista cerrada (lo vigila `WordsScreen.test.tsx`).
 */
export function WordsScreen() {
  const child = useChild()
  const nav = useNav()
  const birth = child.data.birthDate
  const params = useParams()
  const { data: all, error } = useLive(({ store }) => store.list<'word'>({ types: ['word'], childId: child.id }), [child.id], ['word'])
  const failed = !!error && all === undefined
  const words = distinctWords(all ?? [])
  const { items } = useVoiceRecordings()
  const voices = recordingsByMonth(items, birth)
  // Desde «+», con la hoja de una nueva ya abierta.
  const [open, setOpen] = useState<Open | null>(() => (params.nueva ? { entry: null, seq: 1 } : null))
  // Solo crece: al cerrar, `open` vuelve a `null`, y la hoja que se abra después tiene que traer lo suyo, no lo de antes.
  const seq = useRef(1)
  const show = (entry: Entry<'word'> | null, focus = false) => {
    seq.current += 1
    setOpen({ entry, seq: seq.current, focus })
  }
  // Desde la fila de un día del Diario, en su mes: el foco a su título, que lo trae a la vista (como «Ir a un mes»).
  const month = params.dia ? monthOf(birth, params.dia) : null
  const shown = useRef(false)
  useEffect(() => {
    if (month == null || shown.current || !all) return
    shown.current = true
    document.getElementById(`palabras-${month}`)?.focus()
  }, [month, all])

  const months = new Map<number, Entry<'word'>[]>()
  for (const w of words) {
    const n = w.date ? monthOf(birth, w.date) : -1
    months.set(n, [...(months.get(n) ?? []), w])
  }

  return (
    <Screen title="Sus palabras" actions={<button className="btn btn--primary topbar__save" disabled={failed} onClick={() => show(null)}>Apuntar</button>}>
      <h1 className="page-title">Sus palabras</h1>
      {failed ? (
        <>
          <p className="page-subtitle">No se han podido leer sus palabras.</p>
          <p className="muted">Vuestros datos no se han tocado: volved a abrir la pantalla.</p>
        </>
      ) : (
        // Mientras carga, la línea en su sitio: la lista no salta al llegar los datos.
        (!all || words.length > 0) && <p className="words-count">{all ? wordCount(words.length) : ' '}</p>
      )}

      {all && words.length === 0 && (
        <EmptyState
          icon={<Icon name="chat" size="xl" />}
          title="Cuando diga una, apuntadla aquí."
          action={
            <button className="btn btn--primary" onClick={() => show(null)}>
              Apuntar la primera
            </button>
          }
        />
      )}

      {[...months].map(([n, list]) => {
        const voice = voices.get(n) ?? []
        return (
          <section key={n} className="section words-month" aria-labelledby={`palabras-${n}`}>
            <div className="section__head section__head--kicker">
              <h2 id={`palabras-${n}`} className="section__kicker" tabIndex={-1}>
                {monthLabel(n)}
              </h2>
              {voice.length > 0 && (
                <button
                  type="button"
                  className="words-voice"
                  aria-label={voice.length === 1 ? `Escuchar su voz, ${monthLabel(n)}` : `Escuchar su voz, ${monthLabel(n)}, en Su voz`}
                  onClick={() => nav.push(voice.length === 1 ? to.entry(voice[0].id) : to.voice)}
                >
                  <Icon name="play_arrow" size="md" filled />
                </button>
              )}
            </div>
            <ul className="group list words-list">
              {list.map((w) => (
                <Row key={w.id} title={wordShown(w.data)} sub={[wordDay(w), wordShown(w.data) !== w.data.word.trim() && `«${w.data.word.trim()}»`].filter(Boolean).join(' · ')} chevron={false} onClick={() => show(w)} />
              ))}
            </ul>
          </section>
        )
      })}

      <WordSheet open={open} words={all ?? []} onOpen={(e) => show(e, true)} onClose={() => setOpen(null)} />
    </Screen>
  )
}

/** Apuntar una palabra en el sitio (cómo la dice, qué quiere decir, qué día y cómo fue), o corregirla y quitarla. */
function WordSheet({ open, words, onOpen, onClose }: { open: Open | null; words: Entry<'word'>[]; onOpen: (e: Entry<'word'>) => void; onClose: () => void }) {
  const child = useChild()
  const { store } = useServices()
  const { toast } = useFeedback()
  // Lo de la palabra al abrirla (o vacío, si es nueva). Solo al abrirla otra vez: si llega un cambio del otro móvil con la
  // hoja abierta, lo escrito no se pisa.
  const [form, setForm] = useState({ seq: 0, word: '', means: '', date: today(), context: '' })
  if (open && form.seq !== open.seq) {
    const d = open.entry?.data
    setForm({ seq: open.seq, word: d?.word ?? '', means: d?.means ?? '', date: open.entry?.date ?? today(), context: d?.context ?? '' })
  }
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const [busy, setBusy] = useState(false)
  const entry = open?.entry ?? null
  const notice = wordNotice(words, form.word, entry?.id)
  const repeated = notice.repeated
  // Al pasar a la que ya estaba, el foco en su palabra (si no, se queda en la nada).
  const wordRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open?.focus) wordRef.current?.querySelector('input')?.focus()
  }, [open?.seq, open?.focus])

  async function save() {
    if (!form.word.trim() || repeated || busy) return
    setBusy(true)
    try {
      const fields = clean({ word: form.word, means: form.means, context: form.context }) as WordData
      if (entry) {
        // Sobre lo que ya tenía: un campo de una versión más nueva no se pierde al corregir aquí.
        const { means: _m, context: _c, ...rest } = entry.data
        await store.update<'word'>(entry.id, { date: form.date, time: null, data: { ...rest, ...fields } })
        toast('Guardado')
      } else {
        await store.create({ type: 'word', childId: child.id, date: form.date, time: null, data: fields })
        toast(`Apuntada: «${fields.word}»`)
      }
      haptic()
      onClose()
    } catch (e) {
      console.error(e)
      toast('No se ha podido guardar. Probad otra vez.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!entry || busy) return
    setBusy(true)
    try {
      const undo = await removeWord(store, entry)
      toast(`Quitada: «${entry.data.word.trim()}»`, { label: 'Deshacer', run: () => void undo() })
      onClose()
    } catch (e) {
      console.error(e)
      toast('No se ha podido quitar. Probad otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={!!open}
      onClose={onClose}
      title={entry ? wordShown(entry.data) : 'Una palabra nueva'}
      footer={
        <>
          <button type="button" className="btn btn--primary btn--block" disabled={!form.word.trim() || !!repeated || !form.date || busy} onClick={() => void save()}>
            Guardar
          </button>
          {entry && (
            <button type="button" className="link-btn words-remove" onClick={() => void remove()}>
              Quitar
            </button>
          )}
        </>
      }
    >
      <div ref={wordRef}>
        <TextField
          label="La palabra, como la dice"
          value={form.word}
          onChange={(word) => set({ word })}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          hint={notice.text ? <span role="status">{notice.text}</span> : undefined}
        />
      </div>
      {repeated && (
        <button type="button" className="link-btn words-repeated" onClick={() => onOpen(repeated)}>
          Abrir la de entonces
        </button>
      )}
      <TextField label="Qué quiere decir (opcional)" value={form.means} onChange={(means) => set({ means })} placeholder="Si no se entiende: «aba», agua" autoComplete="off" />
      <DateField label="Qué día" value={form.date} onChange={(date) => set({ date })} max={today()} min={child.data.birthDate} />
      <TextField label="Cómo fue (opcional)" value={form.context} onChange={(context) => set({ context })} placeholder="Señalando el vaso…" autoComplete="off" />
    </Sheet>
  )
}
