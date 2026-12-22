import { Icon } from '../../ui/icons/Icon'
import { useState } from 'react'
import { useChild } from '../child'
import { useNav } from '../router'
import { useLive } from '../services'
import { EmptyState, PageHead, Screen } from '../../ui/Screen'
import { AudioPlayer } from '../../ui/photos'
import { formatShortDate, today } from '../../domain/dates'
import { firstLine } from '../../domain/kinds'
import { birthdayLetterDue, isLetter, isMoment, isSealed, memoryFields, monthLabel, monthOf, monthRange, ofAge, type MemoryEntry } from '../../domain/memories'
import { ageAt } from '../../domain/age'
import { WORD_FROM_MONTHS } from '../../domain/types/word'
import { wordsLine } from '../../domain/words'
import { useVoiceRecordings } from './useVoiceRecordings'
import { ageShort, memoryTitle, Mosaic, useFileMap, useMemories } from './parts'
import { Row, ThumbRow } from '../../ui/rows'
import { to } from '../../domain/paths'

/** Cuántos meses se pintan de una vez en Momentos (con años de fotos, la lista crece mucho). */
const MONTHS_PER_PAGE = 6

/** Momentos: todo lo que no es carta ni hito, por meses, del más reciente al más antiguo. */
export function MomentsScreen() {
  const child = useChild()
  const nav = useNav()
  const birth = child.data.birthDate
  const { data: entries } = useMemories()
  const files = useFileMap(entries)
  const [shown, setShown] = useState(MONTHS_PER_PAGE)
  const moments = (entries ?? []).filter(isMoment)
  const groups = new Map<number, MemoryEntry[]>()
  for (const e of [...moments].reverse()) {
    const n = e.date ? monthOf(birth, e.date) : -1
    if (!groups.has(n)) groups.set(n, [])
    groups.get(n)!.push(e)
  }
  const list = [...groups.entries()]
  return (
    <Screen title="Momentos" actions={<button className="btn btn--primary topbar__save" onClick={() => nav.push(to.create('note'))}>Apuntar</button>}>
      <PageHead title="Momentos" />
      {entries && moments.length === 0 && (
        <EmptyState
          icon={<Icon name="photo_camera" size="xl" />}
          title="Aún no hay momentos"
          action={
            <button className="btn btn--primary" onClick={() => nav.push(to.create('note'))}>
              Apuntar un momento
            </button>
          }
        />
      )}
      {list.slice(0, shown).map(([n, items]) => (
        <section key={n} className="section" aria-label={monthLabel(n)}>
          <div className="section__head section__head--kicker">
            <button className="section__kicker link-plain" onClick={() => nav.push(n >= 0 ? to.month(n) : to.chapter(-1))}>
              {monthLabel(n)}
            </button>
            <span className="faint">{n >= 0 ? formatShortDate(monthRange(birth, n).from) : ''}</span>
          </div>
          <Mosaic entries={items} files={files} birth={birth} />
        </section>
      ))}
      {list.length > shown && (
        <button className="btn btn--secondary btn--block more-btn" onClick={() => setShown((s) => s + MONTHS_PER_PAGE)}>
          Ver meses anteriores
        </button>
      )}
    </Screen>
  )
}

/** Cartas para ella: la de su cumpleaños si toca, las cerradas y las abiertas. */
export function LettersScreen() {
  const child = useChild()
  const nav = useNav()
  const day = today()
  const { data: entries, error } = useMemories()
  // Si no se pueden leer, la pantalla lo dice (ErrorBoundary: la causa y la salida) en vez de salir vacía.
  if (error) throw error
  const letters = (entries ?? []).filter(isLetter).reverse()
  const sealed = letters.filter((l) => isSealed(l, day))
  const open = letters.filter((l) => !isSealed(l, day))
  const due = child.data.born !== false ? birthdayLetterDue(child.data.birthDate, day, letters) : null
  const byAuthor = new Map<string, number>()
  for (const l of letters) if (l.data.author) byAuthor.set(l.data.author, (byAuthor.get(l.data.author) ?? 0) + 1)
  return (
    <Screen title="" actions={<button className="btn btn--primary topbar__save" onClick={() => nav.push(to.create('note', { letter: true }))}>Escribir</button>}>
      <h1 className="page-title">Cartas para {child.data.name}</h1>
      <p className="page-subtitle">
        {letters.length ? `${letters.length} ${letters.length === 1 ? 'carta' : 'cartas'}${byAuthor.size ? ` · ${[...byAuthor].map(([a, k]) => `${k} de ${a.toLowerCase()}`).join(' y ')}` : ''}` : 'Aún no hay ninguna.'}
      </p>

      {due && (
        <button className="birthday-letter" onClick={() => nav.push(to.create('note', { letter: true, birthday: due.age }))}>
          <span className="birthday-letter__date">
            <span className="birthday-letter__day">{Number(due.date.slice(8))}</span>
            <span>{formatShortDate(due.date).split(' ')[1]}</span>
          </span>
          <span className="birthday-letter__main">
            <span className="birthday-letter__title">La carta {ofAge(due.age, 'de sus')}</span>
            <span className="birthday-letter__sub">Una carta por cumpleaños</span>
          </span>
          <span className="birthday-letter__go">Escribir</span>
        </button>
      )}

      {sealed.length > 0 && (
        <section className="section" aria-labelledby="cartas-cerradas">
          <h2 id="cartas-cerradas" className="section__kicker">
            Cerradas
          </h2>
          <ul className="group">
            {sealed.map((l) => (
              <ThumbRow key={l.id} icon={<Icon name="lock" size="lg" />} title={l.data.title || 'Carta'} sub={[l.data.author, `se abre el ${formatShortDate(l.data.openOn!)}`].filter(Boolean).join(' · ')} onClick={() => nav.push(to.entry(l.id))} />
            ))}
          </ul>
        </section>
      )}

      {open.length > 0 && (
        <section className="section" aria-labelledby="cartas-abiertas">
          {sealed.length > 0 && (
            <h2 id="cartas-abiertas" className="section__kicker">
              Abiertas
            </h2>
          )}
          <ul className="group">
            {open.map((l) => (
              <li key={l.id}>
                <button className="grow grow--letter" onClick={() => nav.push(to.entry(l.id))}>
                  <span className="grow__icon">
                    <Icon name="mail" size="lg" />
                  </span>
                  <span className="grow__main">
                    <span className="grow__title">{l.data.title || 'Carta'}</span>
                    {l.data.text && <span className="grow__quote">«{firstLine(l.data.text, 110)}»</span>}
                    <span className="grow__sub">{[l.data.author, l.date && formatShortDate(l.date)].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {entries && letters.length === 0 && (
        <button className="empty-inline" onClick={() => nav.push(to.create('note', { letter: true }))}>
          <Icon name="mail" size="lg" />
          <span>
            <strong>Escribidle algo para cuando sea mayor.</strong>
            <br />
            Se puede cerrar hasta un día: sus 18 años, su primer día de cole…
          </span>
        </button>
      )}
    </Screen>
  )
}

/** Su voz: todas las grabaciones, de la más reciente a la más antigua, para escucharlas desde la lista; arriba, Sus palabras. */
export function VoiceScreen() {
  const child = useChild()
  const nav = useNav()
  const birth = child.data.birthDate
  const { loaded, items, error } = useVoiceRecordings()
  if (error) throw error
  const { data: words } = useLive(({ store }) => store.list<'word'>({ types: ['word'], childId: child.id }), [child.id], ['word'])
  const ageMonths = child.data.born === false ? 0 : ageAt(birth, today()).months
  return (
    <Screen title="Su voz" actions={<button className="btn btn--primary topbar__save" onClick={() => nav.push(to.create('note', { audio: true }))}>Grabar</button>}>
      <PageHead title="Su voz" />
      {/* Sus palabras, desde los 9 meses (como en «+») o en cuanto haya una. */}
      {words && (ageMonths >= WORD_FROM_MONTHS || words.length > 0) && (
        <ul className="group list voice-words">
          <Row icon={<Icon name="chat" size="lg" />} title="Sus palabras" sub={wordsLine(words)} onClick={() => nav.push(to.words())} />
        </ul>
      )}
      {loaded && items.length === 0 ? (
        <EmptyState
          icon={<Icon name="mic" size="xl" />}
          title="Sus ruidos, su risa, su primera palabra"
          action={
            <button className="btn btn--primary" onClick={() => nav.push(to.create('note', { audio: true }))}>
              Grabar su voz
            </button>
          }
        />
      ) : (
        <ul className="group voice-list">
          {items.map(({ entry, file }) => (
            <li key={file.id} className="voice-row">
              <button className="voice-row__title" onClick={() => nav.push(to.entry(entry.id))}>
                {memoryTitle(entry) === 'Momento' ? 'Grabación' : memoryTitle(entry)}
              </button>
              <AudioPlayer file={file} label={memoryTitle(entry)} />
              <span className="voice-row__sub">{[entry.date && formatShortDate(entry.date), ageShort(birth, entry.date), memoryFields(entry).author].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  )
}
