import { useRef } from 'react'
import { addDays, formatCompactDate, toIsoDate } from '../../domain/dates'
import { floorMinute } from '../../domain/sleepEdit'
import { haptic } from '../../native/haptics'
import { Icon } from '../../ui/icons/Icon'
import { arcClock } from './arcStatus'

const MIN = 60_000
/** Píxeles de arrastre por paso al deslizar la hora a derecha o izquierda. */
const PX_PER_STEP = 10
/** Al deslizar, un toque al pasar por cada cuarto de hora (D64): se nota sin mirar. */
const QUARTER = 15 * MIN
/** Por encima de esta velocidad del dedo, la hora va de 5 en 5 minutos (003 P2, puerta 2: la B). */
export const FAST_PX_PER_S = 600
/** La velocidad del dedo se mide en este tramo de tiempo, no entre dos eventos: uno suelto muy corto no la cambia. */
const WINDOW_MS = 80

/** Cuántos minutos vale cada paso de 10 px a esta velocidad: deprisa, 5 (una hora en una pasada); despacio, 1. */
export function nudgeStep(pxPerS: number): 1 | 5 {
  return Math.abs(pxPerS) > FAST_PX_PER_S ? 5 : 1
}

/**
 * La hora de la hoja del sueño (encargo 001, sustituye a TimeDial): la hora grande, «−1 min» y «+1 min» de 64 px, y
 * deslizarla a los lados la mueve minuto a minuto; deprisa (más de FAST_PX_PER_S), de 5 en 5 y encajada en múltiplos
 * de 5 (003 P2). Sin rueda ni reloj del sistema (nada de iOS en Android). Para el lector de pantalla es un control de
 * valor que sube y baja con las flechas. `label` dice qué hora es.
 */
export function TimeNudge({ label, value, onChange, min, max }: { label?: string; value: Date; onChange: (d: Date) => void; min?: Date | null; max?: Date | null }) {
  // Donde iba el dedo, la hora que se ha puesto, lo deslizado que aún no ha movido la hora (en minutos), a qué paso
  // (1 o 5) y los últimos tramos del dedo (cuándo y cuántos px) para su velocidad.
  const drag = useRef<{ x: number; last: number; acc: number; scale: 1 | 5; trail: { t: number; px: number }[] } | null>(null)
  const clamp = (t: number) => {
    let v = t
    if (max) v = Math.min(v, floorMinute(max).getTime())
    if (min) v = Math.max(v, Math.ceil(min.getTime() / MIN) * MIN)
    return v
  }
  const step = (n: number) => onChange(new Date(clamp(value.getTime() + n * MIN)))
  const canBack = !min || clamp(value.getTime() - MIN) < value.getTime()
  const canForward = clamp(value.getTime() + MIN) > value.getTime()
  const ref = max ?? new Date()
  const day = toIsoDate(value)
  const refDay = toIsoDate(ref)
  const dayText = day === refDay ? null : day === addDays(refDay, -1) ? 'ayer' : day === addDays(refDay, 1) ? 'mañana' : formatCompactDate(day, ref)

  return (
    <div className="nudge">
      {label && <p className="nudge__label">{label}</p>}
      <div className="nudge__row">
        <button type="button" className="nudge__step" onClick={() => step(-1)} aria-label="Un minuto antes" disabled={!canBack}>
          <Icon name="remove" size="lg" />
          <span>1 min</span>
        </button>
        <div
          className="nudge__time"
          // Su arrastre lateral es suyo: la hoja no lo toma para bajarse (encargo 002, C5).
          data-gesture=""
          role="spinbutton"
          tabIndex={0}
          aria-label={label ?? 'Hora'}
          aria-valuemin={0}
          aria-valuemax={1439}
          aria-valuenow={value.getHours() * 60 + value.getMinutes()}
          aria-valuetext={`${arcClock(value)}${dayText ? `, ${dayText}` : ''}`}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowRight') step(1)
            else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') step(-1)
            else return
            e.preventDefault()
          }}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, last: value.getTime(), acc: 0, scale: 1, trail: [{ t: Date.now(), px: 0 }] }
            e.currentTarget.setPointerCapture?.(e.pointerId)
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d) return
            const now = Date.now()
            const dx = e.clientX - d.x
            d.x = e.clientX
            // La velocidad, la de los últimos 80 ms (con el tramo de antes como ancla) y por el camino recorrido, que
            // cuenta también la vuelta atrás. Decide el paso: cada 10 px, 1 minuto despacio o 5 deprisa.
            d.trail.push({ t: now, px: Math.abs(dx) })
            while (d.trail.length > 2 && now - d.trail[1].t > WINDOW_MS) d.trail.shift()
            const px = d.trail.slice(1).reduce((sum, p) => sum + p.px, 0)
            const stepMin = nudgeStep((px / Math.max(1, now - d.trail[0].t)) * 1000)
            // Al cambiar de paso, lo que quedaba a medias era de la otra escala: se empieza de cero.
            if (stepMin !== d.scale) {
              d.scale = stepMin
              d.acc = 0
            }
            d.acc += (dx / PX_PER_STEP) * stepMin
            // Lo deslizado se guarda entero hasta que la hora cambia de verdad: deprisa, a pasos de 4 px, «+2 min»
            // vuelve al mismo múltiplo de 5 y, si se descontara, la hora se quedaría quieta.
            const base = Math.round(d.last / MIN)
            const target = base + d.acc
            const mins = stepMin === 5 ? Math.round(target / 5) * 5 : base + Math.trunc(d.acc)
            const next = clamp(mins * MIN)
            // Contra un límite no se gasta recorrido: al volver, la hora se mueve con el primer paso.
            if (next !== mins * MIN) d.acc = 0
            if (next === d.last) return
            if (next === mins * MIN) d.acc = target - mins
            if (Math.floor(next / QUARTER) !== Math.floor(d.last / QUARTER)) haptic()
            d.last = next
            onChange(new Date(next))
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <span className="nudge__clock">{arcClock(value)}</span>
          <span className="nudge__day">{dayText ?? 'deslizad para cambiar'}</span>
        </div>
        <button type="button" className="nudge__step" onClick={() => step(1)} aria-label="Un minuto después" disabled={!canForward}>
          <Icon name="add" size="lg" />
          <span>1 min</span>
        </button>
      </div>
    </div>
  )
}
