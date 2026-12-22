import { Icon } from '../../ui/icons/Icon'
import { useState, type CSSProperties } from 'react'
import { formatDuration } from '../../domain/dates'
import { sleepMinutes, sleepToday } from '../../domain/sleep'
import { dayArc, nightArc } from '../../domain/sleepArc'
import { currentSleepDay } from '../../domain/sleepEdit'
import type { Entry } from '../../domain/types'
import { to } from '../../domain/paths'
import { keep } from '../../ui/text'
import { useNav } from '../router'
import { SleepArc } from '../sleep/SleepArc'
import { arcStatus } from '../sleep/arcStatus'
import { useSleepSheet, sleepActions } from '../sleep/SleepSheet'
import { looksForgotten } from '../sleep/reminders'
import { useSleepReminderPrefs } from '../sleep/useSleepReminderPrefs'

/** Las estrellas que se encienden al dormirse, una cada `--star-step` (90 ms). */
const STARS = 8

/**
 * Sueño de hoy en Hoy (S9, D30): el arco pequeño del día (o de la noche en marcha), la próxima
 * siesta como rango y los dos botones, que abren la hoja del sueño con la hora para corregir
 * (D52). Al tocarlo se abre «Sueño de hoy».
 *
 * Es siempre de noche (`[data-night]`, encargo 001): con el sueño en marcha lleva `data-asleep` y dentro se encienden
 * sus ocho estrellas y su resplandor; al despertar, amanece dentro del bloque. Nada de esto sale del bloque: ni la
 * escena ni el resto de Hoy cambian al dormirse.
 */
export function SleepBlock({ sessions, day, ageDays }: { sessions: Entry<'sleep'>[]; day: string; ageDays: number }) {
  // La hora real en cada pintado (la pantalla se repinta cada 30 s y con cada cambio de datos).
  const now = new Date()
  const nav = useNav()
  const sheet = useSleepSheet()
  const t = sleepToday(sessions, day, now)
  const running = t.running
  const nightRunning = running?.data.kind === 'noche'
  const arc = nightRunning ? nightArc(sessions, currentSleepDay(sessions, now), ageDays, now) : dayArc(sessions, day, ageDays, now)
  const acts = sleepActions(running)
  const status = arcStatus({ arc, running, awakeSince: t.awakeSince, isToday: true, now })
  const [dismissed, setDismissed] = useState<string | null>(null)
  // Con «Cronómetro olvidado» apagado en Ajustes › Notificaciones, tampoco sale aquí (013); se entera al momento.
  const prefs = useSleepReminderPrefs()
  const forgotten = running && prefs?.forgotten === true && looksForgotten(running, now) && dismissed !== running.id
  const asleep = !!running
  // Al pasar de dormida a despierta, amanece una vez en el bloque (luz arena desde abajo).
  const [wasAsleep, setWasAsleep] = useState(asleep)
  const [dawn, setDawn] = useState(false)
  if (wasAsleep !== asleep) {
    setWasAsleep(asleep)
    setDawn(!asleep)
  }
  const naps = arc.items.filter((i) => i.kind === 'siesta').length

  return (
    <section className="sleep-day" data-night data-asleep={asleep ? '' : undefined} aria-label="Sueño de hoy">
      <div className="sleep-day__sky" aria-hidden="true">
        {asleep && (
          <>
            <span className="sleep-day__glow" />
            {Array.from({ length: STARS }, (_, i) => (
              <span key={i} className="sleep-day__star" style={{ '--i': i } as CSSProperties} />
            ))}
          </>
        )}
        {dawn && !asleep && <span className="sleep-day__dawn" onAnimationEnd={() => setDawn(false)} />}
      </div>
      <button className="sleep-day__open" onClick={() => nav.push(to.sleepToday())}>
        <SleepArc arc={arc} now={now} size="mini" label={nightRunning ? 'La noche en curso' : `Hoy, ${naps} ${naps === 1 ? 'siesta apuntada' : 'siestas apuntadas'}${arc.proposal ? (arc.proposal.kind === 'siesta' ? ' y la próxima sombreada' : ' y la noche sombreada') : ''}`} />
        <span className="sleep-day__status">
          <span className="sleep-day__label">{status.label}</span>
          {status.big && <span className={`sleep-day__big ${status.big.includes('–') ? 'is-long' : ''}`}>{keep(status.big)}</span>}
          {!status.big && status.small && <span className="sleep-day__small">{status.small}</span>}
        </span>
        <Icon name="chevron_right" size="md" className="sleep-day__go" />
      </button>

      {forgotten && (
        <div className="sleep-day__forgot" role="alert">
          <p className="sleep-day__forgot-title">¿Se os olvidó parar el cronómetro?</p>
          <p className="sleep-day__forgot-text">Lleva {formatDuration(sleepMinutes(running.data, now))} en marcha</p>
          <div className="sleep-day__forgot-actions">
            <button className="btn btn--primary" onClick={() => sheet.open({ step: 'end', id: running.id })}>
              Poner la hora
            </button>
            <button className="btn btn--secondary" onClick={() => setDismissed(running.id)}>
              Sigue durmiendo
            </button>
          </div>
        </div>
      )}

      {/* Con el aviso a la vista, un solo destacado: sus dos salidas. «Sigue durmiendo» devuelve los botones de siempre. */}
      {!forgotten && (
        <div className="sleep-day__actions">
          <button className="btn sleep-day__main" onClick={() => sheet.open(acts.main.req)}>
            {acts.main.icon} {acts.main.label}
          </button>
          {acts.second && (
            <button className="btn sleep-day__past" onClick={() => sheet.open(acts.second!.req)}>
              {acts.second.label}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
