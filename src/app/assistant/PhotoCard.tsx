import { formatAge } from '../../domain/age'
import { formatLongDate } from '../../domain/dates'
import { summarize } from '../../domain/kinds'
import { to } from '../../domain/paths'
import type { AnyEntry } from '../../domain/types'
import type { Card } from '../../assistant/ask'
import { Photo, useFiles } from '../../ui/photos'
import { useChild } from '../child'
import { useNav } from '../router'
import { useLive } from '../services'

/**
 * Una foto en la respuesta (H15): la miniatura a 4:3 con el pie debajo (el día, la edad que tenía y el texto del
 * recuerdo); al tocarla abre el recuerdo. La foto se lee del móvil: al asistente solo le llegó su fecha.
 */
/** El texto del recuerdo entre comillas, o su titular si no lo tiene («Día 5»). */
function memoryText(e: AnyEntry): string {
  const d = e.data as { text?: string; title?: string }
  const own = d.text?.trim() || d.title?.trim()
  return own ? `«${own}»` : summarize(e).title
}

/** La edad en el pie: el día que nació se dice así; de antes, sin edad. */
function ageThen(birth: string, day: string): string | null {
  if (day < birth) return null
  return day === birth ? 'el día que nació' : `tenía ${formatAge(birth, day)}`
}

export function PhotoCard({ card }: { card: Extract<Card, { kind: 'photo' }> }) {
  const nav = useNav()
  const child = useChild()
  const { data: files } = useFiles([card.fileId])
  const { data: entry } = useLive(async ({ store }) => ((await store.get(card.recordId)) ?? null) as AnyEntry | null, [card.recordId], 'all')
  const file = files?.[0] ?? null
  const gone = entry === null || !!entry?.deletedAt
  const born = child.data.born !== false
  const caption = [`Recuerdo del ${formatLongDate(card.day)}`, born ? ageThen(child.data.birthDate, card.day) : null, entry && !gone ? memoryText(entry) : null]
    .filter(Boolean)
    .join(' · ')
  const body = (
    <>
      <span className="chat-photo__img">{file && <Photo file={file} alt="" />}</span>
      <span className="row__sub">
        {caption}
        {!card.exact && ' · el más cercano a ese día'}
      </span>
    </>
  )
  if (gone) return <div className="chat-photo">{body}</div>
  return (
    <button type="button" className="chat-photo" onClick={() => nav.push(to.entry(card.recordId))}>
      {body}
    </button>
  )
}
