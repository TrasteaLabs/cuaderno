import type { IsoDate } from '../../domain/types'
import { to } from '../../domain/paths'
import { Section } from '../../ui/Screen'
import { AgendaList } from '../agenda'
import { useNav } from '../router'
import type { UpcomingData } from './useUpcoming'

/** Pendiente: lo vencido o por hacer, con la fecha en que tocaba y sus acciones de deslizar (SU-09). */
export function PendingBlock({ upcoming, day }: { upcoming: UpcomingData; day: IsoDate }) {
  return (
    <Section kicker="Pendiente">
      <AgendaList items={upcoming.pending} day={day} late actions={upcoming.actions} />
    </Section>
  )
}

/**
 * Lo próximo, como una agenda: el día en el margen (`AgendaRow`), hoy en melocotón con su punto. Hasta seis cosas; el
 * resto, en el calendario. Cada fila abre su detalle; lo que no tiene fecha (los trámites antes de nacer), con el punto.
 */
export function UpcomingBlock({ upcoming, day }: { upcoming: UpcomingData; day: IsoDate }) {
  const nav = useNav()
  return (
    <Section
      kicker="Lo próximo"
      action={
        <button className="link-btn" onClick={() => nav.push(to.calendar())}>
          Ver el calendario
        </button>
      }
    >
      <AgendaList items={upcoming.next.slice(0, 6)} day={day} />
    </Section>
  )
}
