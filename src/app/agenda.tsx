import { useState } from 'react'
import { useNav } from './router'
import type { Path } from '../domain/paths'
import type { IsoDate } from '../domain/types'
import { FoodReactionSheet } from './food/FoodReactionSheet'
import type { SwipeAction } from '../ui/SwipeRow'
import { AgendaRow } from '../ui/AgendaRow'

/** Una línea de agenda: el día en el margen, el título y el detalle. */
export interface AgendaItem {
  id: string
  date: string | null
  title: string
  detail?: string
  path: Path
  /** Su tipo (`food` abre «¿Qué tal le sentó?» en una hoja). */
  kind?: string
}

/**
 * Agenda: cada cosa con su día en el margen (`AgendaRow`, 015), en una lista agrupada. En «Pendiente» (`late`), la
 * fecha en que tocaba, en melocotón; lo que no tiene fecha, solo el punto.
 */
export function AgendaList({
  items,
  day,
  late = false,
  actions,
}: {
  items: AgendaItem[]
  day: string
  late?: boolean
  /** Lo que se hace deslizando cada fila (SU-09). */
  actions?: (u: AgendaItem) => { left?: SwipeAction; right?: SwipeAction }
}) {
  const nav = useNav()
  // «¿Qué tal le sentó?» se contesta en una hoja, aquí mismo (SU-09).
  const [food, setFood] = useState<string | null>(null)
  const isFood = (u: AgendaItem) => u.kind === 'food' && u.path.startsWith('/registro/')
  const open = (u: AgendaItem) => (isFood(u) ? setFood(u.id) : nav.push(u.path))
  return (
    <>
      <ul className={actions ? 'group group--swipe' : 'group'}>
        {items.map((u) => (
          <AgendaRow
            key={u.id}
            date={u.date as IsoDate | null}
            today={u.date === day}
            late={late || (!!u.date && u.date < day)}
            title={u.title}
            detail={u.detail}
            onOpen={() => open(u)}
            popup={isFood(u)}
            swipe={actions?.(u)}
          />
        ))}
      </ul>
      <FoodReactionSheet id={food} onClose={() => setFood(null)} />
    </>
  )
}
