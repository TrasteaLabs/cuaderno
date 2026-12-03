import { formatAge } from '../../domain/age'
import { diffDays, formatLongDate, today, toIsoDate } from '../../domain/dates'
import { summarize } from '../../domain/kinds'
import type { AnyEntry, IsoDate, RecordType } from '../../domain/types'
import type { Card } from '../ask'
import type { Tool } from '.'
import { ArgsError, DATE_OR_AGE, EMPTY, targetDay, UNBORN } from './args'
import { isHidden } from './records'

/**
 * `photos` (H15): las fotos de los recuerdos de un día, por fecha o por edad («cuando tenía 4 días»), o las del
 * día más cercano diciendo de cuál son. El día de una foto es el de la foto (`takenAt`) si se sabe y, si no, el del
 * recuerdo. De los ficheros, al modelo solo le llega la fecha: ni ids de fichero, ni nombres, ni rutas, ni bytes
 * (H15, H27; decidido por la coordinación). Le llegan el id y el título del recuerdo, y la app enseña cada foto como
 * tarjeta (`Card` de tipo `photo`, con su `fileId`) que abre el recuerdo.
 */

const NOTEBOOK = { kind: 'notebook' } as const
const STATUS = 'Buscando sus fotos'
const MAX_PHOTOS = 4
/** Su primer mes día a día y los recuerdos con fotos. Las entrevistas llevan audio, no fotos. */
const PHOTO_TYPES: RecordType[] = ['daily', 'note', 'milestone', 'monthly']

interface Candidate {
  entry: AnyEntry
  fileId: string
  day: IsoDate
}

export const photosTool: Tool = {
  def: {
    name: 'photos',
    description:
      'Las fotos de sus recuerdos de un día, por fecha o por edad («cuando tenía 4 días»: ageDays 4). Si ese día no hay, da las del día más cercano y dice de qué día son (exact: false). La app enseña las fotos: tú solo di de qué día son.',
    parameters: { type: 'object', properties: { ...DATE_OR_AGE } },
  },
  async run(raw, { store, child, now }) {
    const args = raw as Record<string, unknown>
    const byAge = args.date === undefined && (args.ageDays !== undefined || args.ageMonths !== undefined)
    if (byAge && child.data.born === false) return { content: UNBORN, origin: NOTEBOOK, status: STATUS }
    const birth = child.data.birthDate
    const target = targetDay(args, birth)
    if (!target) throw new ArgsError('Hace falta date, ageDays o ageMonths')

    const at = today(now)
    const entries = (await store.list({ types: PHOTO_TYPES, childId: child.id, order: 'asc' })).filter((e) => !isHidden(e, at))
    const ids = entries.flatMap((e) => (e.data as { files?: string[] }).files ?? [])
    const metas = new Map((await store.getFiles(ids)).map((f) => [f.id, f]))
    const candidates: Candidate[] = entries.flatMap((entry) =>
      ((entry.data as { files?: string[] }).files ?? []).flatMap((fileId) => {
        const meta = metas.get(fileId)
        if (meta && (meta.deletedAt || !meta.mime.startsWith('image/'))) return []
        const day = meta?.takenAt ? toIsoDate(new Date(meta.takenAt)) : entry.date
        return day ? [{ entry, fileId, day }] : []
      }),
    )
    if (!candidates.length) return { content: EMPTY, origin: null, status: STATUS }

    const best = Math.min(...candidates.map((c) => Math.abs(diffDays(target, c.day))))
    // Si hay dos días igual de cerca (antes y después), el de antes.
    const day = candidates.map((c) => c.day).filter((d) => Math.abs(diffDays(target, d)) === best).sort()[0]
    const exact = best === 0
    const chosen = candidates.filter((c) => c.day === day).slice(0, MAX_PHOTOS)
    const cards: Card[] = chosen.map((c) => ({ kind: 'photo', recordId: c.entry.id, fileId: c.fileId, day, exact }))
    return {
      content: {
        day,
        dayLabel: formatLongDate(day),
        exact,
        ...(child.data.born !== false && day >= birth ? { age: formatAge(birth, day) } : {}),
        ...(exact ? {} : { note: `No hay fotos de ese día: estas son las más cercanas, del ${formatLongDate(day)}` }),
        photos: chosen.map((c) => ({ recordId: c.entry.id, title: summarize(c.entry).title })),
      },
      cards,
      origin: NOTEBOOK,
      status: STATUS,
    }
  },
}
