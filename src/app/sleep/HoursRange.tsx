import { addDays, formatCompactDate } from '../../domain/dates'
import type { RhythmResult } from '../../domain/sleepRhythm'
import type { IsoDate } from '../../domain/types'
import { keep } from '../../ui/text'
import { durRange } from './format'
import './sleep.css'

const SCALE_MIN = 8
const SCALE_MAX = 20
const at = (minutes: number) => `${((Math.min(Math.max(minutes / 60, SCALE_MIN), SCALE_MAX) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100}%`

/**
 * Horas de sueño al día: la franja de referencia para su edad y, encima, lo suyo (una media o un rango, en minutos). Compara,
 * no valora: la franja es una referencia de población. Lo que dice cada cosa lo pone quien la usa.
 */
export function HoursBar({ min, max, her, label }: { min: number; max: number; her: { lo: number; hi: number } | null; label: string }) {
  return (
    <div className="hours-range" role="img" aria-label={label}>
      <div className="hours-range__bar">
        <span className="hours-range__band" style={{ left: at(min * 60), width: `calc(${at(max * 60)} - ${at(min * 60)})` }} />
        {her && <span className="hours-range__her" style={{ left: at(her.lo), width: `max(10px, calc(${at(her.hi)} - ${at(her.lo)}))` }} />}
      </div>
      <div className="hours-range__scale" aria-hidden>
        {[8, 11, 14, 17, 20].map((h) => (
          <span key={h} style={{ left: at(h * 60) }}>
            {h} h
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * La referencia de horas para una edad, con su cifra encima y, si hay datos, su rango y de qué días es (la guía de sueño y
 * sus artículos).
 */
export function HoursRange({ min, max, rhythm, name, day }: { min: number; max: number; rhythm: RhythmResult | null; name: string; day: IsoDate }) {
  const her = rhythm?.ok ? rhythm.rhythm.total : null
  return (
    <>
      <p className="hours-ref">
        <span className="hours-ref__value">
          {min}–{max} h
        </span>{' '}
        al día, siestas incluidas
      </p>
      <HoursBar min={min} max={max} her={her} label={`Referencia, de ${min} a ${max} horas${her ? `; ${name}, ${durRange(her)}` : ''}`} />
      {her && (
        <p className="hours-ref__her">
          <span className="sleep-dot is-suyo" aria-hidden /> {name}, {keep(durRange(her))}
        </p>
      )}
      {her && rhythm?.ok && (
        <p className="hours-ref__when">
          Del {formatCompactDate(addDays(day, 1 - rhythm.rhythm.period))} al {formatCompactDate(day)}
        </p>
      )}
    </>
  )
}
