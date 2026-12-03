import { useEffect, useRef, type RefObject } from 'react'
import { formatAgeShort } from '../../domain/age'
import { addMonths, formatMonthYear, parseDate } from '../../domain/dates'
import type { TimelineMonth } from './buildTimeline'
import { TimelineItemView } from './TimelineItemView'
import './timeline.css'

function monthAge(birth: string, date: string) {
  const short = formatAgeShort(birth, date)
  return /^\d+ d$/.test(short) ? 'primeros días' : short
}

const WEEKDAY_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

/**
 * Meses con cabecera fija y días con raíl de fecha a la izquierda. Cada mes lleva `data-month` (`YYYY-MM`)
 * para «Ir a un mes» del Diario; sin `id`, porque Consultas y Buscar pintan el mismo componente.
 */
export function TimelineMonths({ months, birth }: { months: TimelineMonth[]; birth: string }) {
  const probe = useRef<HTMLSpanElement>(null)
  // Se vuelve a enganchar solo si cambian los meses que hay, no en cada pintado (la lista se rehace en cada uno).
  useStuckHeads(probe, months.map((m) => m.key).join())
  return (
    <>
      <span ref={probe} hidden />
      {months.map((m) => {
        const monthEnd = addMonths(`${m.key}-01`, 1)
        return (
          <section key={m.key} className="tl-month" data-month={m.key} aria-label={formatMonthYear(`${m.key}-01`)}>
            <h2 className="tl-month__head" tabIndex={-1}>
              <span className="tl-month__name">{formatMonthYear(`${m.key}-01`)}</span>
              {monthEnd > birth && m.days[0].date >= birth && <span className="tl-month__age">{monthAge(birth, m.days[0].date)}</span>}
            </h2>
            {m.days.map((d) => {
              const date = parseDate(d.date)
              return (
                <div key={d.date} className={`tl-day ${d.items.every((it) => it.kind === 'sleep-day') ? 'tl-day--quiet' : ''}`}>
                  <div className="tl-day__rail" aria-hidden>
                    <span className="tl-day__num">{date.getDate()}</span>
                    <span className="tl-day__wd">{WEEKDAY_SHORT[date.getDay()]}</span>
                  </div>
                  <div className="tl-day__items">
                    {d.items.map((it) => (
                      <TimelineItemView key={it.key} item={it} />
                    ))}
                  </div>
                </div>
              )
            })}
          </section>
        )
      })}
    </>
  )
}

/**
 * La cabecera de un mes solo pinta su fondo cuando se queda pegada arriba (`data-stuck`): mientras va con la lista,
 * deja ver la escena (tras la entrega del 002: en el Diario, con la luz de su foto, salía una franja lisa).
 * Escucha el desplazamiento de su `.screen`, pasivo y una vez por fotograma; solo escribe lo que cambia.
 */
export function useStuckHeads(probe: RefObject<HTMLElement | null>, deps: unknown) {
  useEffect(() => {
    const scroller = probe.current?.closest('.screen')
    if (!scroller) return
    let frame = 0
    const update = () => {
      frame = 0
      const heads = scroller.querySelectorAll<HTMLElement>('.tl-month__head')
      if (!heads.length) return
      // Pegada, queda donde dice su `top`, que se cuenta desde dentro del relleno de la pantalla (la barra de estado):
      // en el Diario, arriba del todo; con barra superior, bajo ella (encargo 003). En la lista, siempre por debajo.
      const pad = parseFloat(getComputedStyle(scroller).paddingTop) || 0
      const top = Math.max(scroller.getBoundingClientRect().top, scroller.getBoundingClientRect().top + pad + (parseFloat(getComputedStyle(heads[0]).top) || 0))
      for (const h of heads) {
        const stuck = h.getBoundingClientRect().top <= top + 0.5
        if (stuck !== h.hasAttribute('data-stuck')) h.toggleAttribute('data-stuck', stuck)
      }
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [probe, deps])
}
