import type { Range } from '../../domain/sleepRhythm'
import { durRange } from './format'

const SCALE_MIN = 8
const SCALE_MAX = 20
const at = (h: number) => `${((Math.min(Math.max(h, SCALE_MIN), SCALE_MAX) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100}%`

/**
 * Horas de sueño al día: la franja de referencia para su edad y, encima, su rango de estos días
 * (si hay datos). Compara, no valora: la franja es una referencia de población.
 */
export function HoursRange({ min, max, her, name }: { min: number; max: number; her: Range | null; name: string }) {
  const lo = her ? her.lo / 60 : null
  const hi = her ? her.hi / 60 : null
  return (
    <div className="hours-range">
      <p className="hours-range__ref">
        <span className="hours-range__value">
          {min}–{max} h
        </span>
        <span>al día, siestas incluidas</span>
      </p>
      <div className="hours-range__bar" role="img" aria-label={`Referencia de ${min} a ${max} horas${her ? `; ${name}, estos días ${durRange(her)}` : ''}`}>
        <span className="hours-range__band" style={{ left: at(min), width: `calc(${at(max)} - ${at(min)})` }} />
        {lo != null && hi != null && <span className="hours-range__her-range" style={{ left: at(lo), width: `max(10px, calc(${at(hi)} - ${at(lo)}))` }} />}
      </div>
      <div className="hours-range__scale" aria-hidden>
        {[8, 11, 14, 17, 20].map((h) => (
          <span key={h} style={{ left: at(h) }}>
            {h} h
          </span>
        ))}
      </div>
      {her && (
        <p className="hours-range__her-label">
          <span className="hours-range__dot" aria-hidden /> {name}, estos días: {durRange(her)}
        </p>
      )}
    </div>
  )
}
