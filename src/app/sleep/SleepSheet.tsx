import { recordId, sleepKinds } from '../../domain/sleepKinds'
import { Icon } from '../../ui/icons/Icon'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { useNav } from '../router'
import { Sheet } from '../../ui/Sheet'
import { Switch } from '../../ui/Switch'
import { useFeedback } from '../../ui/feedback'
import { haptic } from '../../native/haptics'
import { addDays, formatDuration, today, theHour } from '../../domain/dates'
import { asleepMinutes, classifySleep, openWake, sleepConflict, sleepMinutes, wakeCount } from '../../domain/sleep'
import { closeWakeAt, continuesSleep, dropsLater, finishAt, finishLeftOpen, floorMinute, openWakeAt, startAt, wakesProblem, wasFed, withFed } from '../../domain/sleepEdit'
import type { Entry, SleepData, SleepWake } from '../../domain/types'
import { TimeNudge } from './TimeNudge'
import { arcClock } from './arcStatus'
import { syncSleepReminders } from './reminders'
import { createSleep } from './widgetTaps'
import { to } from '../../domain/paths'
import { plural } from '../../domain/plural'

/**
 * Apuntar el sueño en el sitio (D52), como en Napper. Cada toque abre esta hoja con la hora puesta
 * en «ahora», porque casi siempre se apunta con retraso: se corrige y se guarda. Sustituye al modo
 * noche y a ir al formulario para lo de cada día; el formulario queda para notas y «cómo se durmió».
 */
export type SleepStep =
  | { step: 'start' }
  | { step: 'past' }
  | { step: 'detail'; id: string }
  | { step: 'end'; id: string }
  | { step: 'wake'; id: string }
  | { step: 'back'; id: string }

type Inner = SleepStep | { step: 'editStart'; id: string } | { step: 'editWake'; id: string; index: number }

const SleepSheetContext = createContext<{ open: (s: SleepStep) => void }>({ open: () => undefined })
export const useSleepSheet = () => useContext(SleepSheetContext)

export function SleepSheetProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<SleepStep | null>(null)
  // El mismo valor siempre: si cambiara en cada pintado, cambiar de pestaña repintaría Hoy entera.
  const [value] = useState(() => ({
    // Un trozo leído de un registro partido (D115) abre su registro.
    open: (s: SleepStep) => setReq('id' in s ? { ...s, id: recordId(s.id) } : s),
  }))
  // Sigue pintada mientras baja al cerrarse (D61).
  const last = useRef(req)
  if (req) last.current = req
  // Se quita cuando la hoja avisa de que ha terminado de bajar, no antes.
  const [mounted, setMounted] = useState(!!req)
  if (req && !mounted) setMounted(true)
  return (
    <SleepSheetContext.Provider value={value}>
      {children}
      {mounted && last.current && <SleepSheet req={last.current} open={!!req} onClose={() => setReq(null)} onExited={() => setMounted(false)} />}
    </SleepSheetContext.Provider>
  )
}

export interface SleepAction {
  label: string
  icon: ReactNode
  req: SleepStep
}

/**
 * Lo que se puede hacer ahora con el sueño (Hoy, Sueño y el widget dicen lo
 * mismo). Un solo botón principal, «Se ha dormido» o «Se ha despertado» (D52: «pausa» y «parar»
 * confundían):
 * - de noche, «Se ha despertado» abre un despertar dentro de la noche y «Se ha levantado» la termina;
 * - en una siesta, «Se ha despertado» la termina; un despertar dentro de la siesta se apunta desde
 *   la hoja del sueño.
 */
export function sleepActions(running: Entry<'sleep'> | null): { main: SleepAction; second: SleepAction | null } {
  if (!running) return { main: { label: 'Se ha dormido', icon: <Icon name="bed" size="md" />, req: { step: 'start' } }, second: { label: 'Sueño pasado', icon: null, req: { step: 'past' } } }
  const night = running.data.kind === 'noche'
  const end: SleepAction = { label: night ? 'Se ha levantado' : 'Fin de la siesta', icon: null, req: { step: 'end', id: running.id } }
  if (openWake(running.data)) return { main: { label: 'Se ha dormido', icon: <Icon name="bedtime" size="md" />, req: { step: 'back', id: running.id } }, second: end }
  if (night) return { main: { label: 'Se ha despertado', icon: <Icon name="wb_twilight" size="md" />, req: { step: 'wake', id: running.id } }, second: end }
  return { main: { label: 'Se ha despertado', icon: <Icon name="wb_twilight" size="md" />, req: { step: 'end', id: running.id } }, second: null }
}

function SleepSheet({ req, open, onClose, onExited }: { req: SleepStep; open: boolean; onClose: () => void; onExited: () => void }) {
  const child = useChild()
  const nav = useNav()
  const { store } = useServices()
  const { toast } = useFeedback()
  const [step, setStep] = useState<Inner>(req)
  useEffect(() => setStep(req), [req])
  // El aviso del toque anterior («Deshacer») taparía la hoja: mientras está abierta, se aparta.
  useEffect(() => {
    document.documentElement.dataset.sleepSheet = ''
    return () => {
      delete document.documentElement.dataset.sleepSheet
    }
  }, [])
  // Los de estos días (para los choques) y, si se abre uno más antiguo desde el arco o la lista de
  // otro día, también ese.
  const stepId = 'id' in step ? step.id : null
  const { data } = useLive(
    async ({ store }) => {
      const recent = await store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: addDays(today(), -4) })
      const asked = stepId && !recent.some((s) => s.id === stepId) ? await store.get<'sleep'>(stepId) : null
      if (!asked?.date || asked.deletedAt) return recent
      // Con los de su alrededor, para que al corregirlo no choque con la siesta de al lado.
      const around = await store.list<'sleep'>({ types: ['sleep'], childId: child.id, from: addDays(asked.date, -1), to: addDays(asked.date, 1) })
      return [...recent, ...around.filter((a) => !recent.some((r) => r.id === a.id))]
    },
    [child.id, stepId],
    ['sleep'],
  )
  const sessions = data ?? []
  const entry = 'id' in step ? (sessions.find((s) => s.id === step.id) ?? null) : null
  // Noche o siesta como la llaman las demás pantallas (D111); lo que se guarda sigue saliendo de `entry`, sin tocar.
  const isNight = !!entry && sleepKinds(sessions).get(entry.id) === 'noche'

  async function save(e: Entry<'sleep'>, next: SleepData, message: string) {
    const prev = e.data
    await store.update<'sleep'>(e.id, { data: next })
    done()
    toast(message, { label: 'Deshacer', run: () => void store.update<'sleep'>(e.id, { data: prev }).then(() => syncSleepReminders(store, child)) })
  }

  function done() {
    haptic()
    void syncSleepReminders(store, child)
    onClose()
  }

  if (!data) return null
  if ('id' in step && !entry) return null

  const title = (() => {
    switch (step.step) {
      case 'start':
        return 'Se ha dormido'
      case 'past':
        return 'Apuntar un sueño pasado'
      case 'detail':
        return isNight ? 'La noche' : 'La siesta'
      case 'end':
        // Ya terminado, se está corrigiendo su final.
        if (entry!.data.end) return isNight ? 'Corregir cuándo se levantó' : 'Corregir cuándo se despertó'
        return isNight ? 'Se ha levantado' : 'Se ha despertado'
      case 'wake':
        return 'Un despertar'
      case 'back':
        return 'Se ha vuelto a dormir'
      case 'editStart':
        return 'Se durmió'
      case 'editWake':
        return 'Un despertar'
    }
  })()

  return (
    <Sheet open={open} onClose={onClose} onExited={onExited} title={title} className="sleep-sheet">
      <div className="sleep-sheet__night" data-night>
      {step.step === 'start' || step.step === 'past' ? (
        <NewSleep
          past={step.step === 'past'}
          sessions={sessions}
          onSave={async (start, end) => {
            const data = { start: start.toISOString(), end: end?.toISOString() ?? null, kind: classifySleep(start, end), wakes: [] }
            // Con un despertar abierto, a esa hora podía ser seguir la misma noche: se cierra el despertar, como en el widget.
            const same = continuesSleep(sessions, start)
            if (same) {
              const back = closeWakeAt(same.data, start, false)
              return save(same, end ? finishAt(back, end) : back, 'Se ha vuelto a dormir')
            }
            const name = nameOf(sessions, data)
            const undo = await createSleep(store, child.id, data, finishLeftOpen(sessions, start))
            done()
            toast(end ? `${name} de ${formatDuration(sleepMinutes(data))}, apuntada` : `Durmiendo desde ${theHour(arcClock(start))}`, { label: 'Deshacer', run: () => void undo().then(() => syncSleepReminders(store, child)) })
          }}
        />
      ) : step.step === 'detail' ? (
        <Detail e={entry!} isNight={isNight} go={setStep} more={() => (onClose(), setTimeout(() => nav.push(to.edit(entry!.id)), 0))} />
      ) : step.step === 'end' ? (
        <OneTime
          e={entry!}
          label={isNight ? 'Se levantó a las' : 'Se despertó a las'}
          initial={entry!.data.end ? new Date(entry!.data.end) : openWake(entry!.data) ? new Date(openWake(entry!.data)!.start) : new Date()}
          min={new Date(entry!.data.start)}
          build={(t) => finishAt(entry!.data, t)}
          check={(next) => sleepConflict(next, sessions, entry!.id)}
          preview={(next) => `Ha dormido ${formatDuration(asleepMinutes([next]))}${next.end && dropsLater(entry!.data, new Date(next.end)) ? '. Lo que durmió después se quita' : ''}`}
          aside={!openWake(entry!.data) && !entry!.data.end ? { label: isNight ? 'Solo un rato: sigue la noche' : 'Solo un rato: sigue la siesta', run: () => setStep({ step: 'wake', id: entry!.id }) } : undefined}
          onSave={(next) => save(entry!, next, `Ha dormido ${formatDuration(asleepMinutes([next]))}`)}
        />
      ) : step.step === 'wake' ? (
        <OneTime
          e={entry!}
          label="Se despertó a las"
          initial={new Date()}
          min={lastWakeEnd(entry!.data)}
          build={(t) => openWakeAt(entry!.data, t)}
          check={(next) => wakesProblem(next)}
          aside={{ label: isNight ? 'Se ha levantado: termina la noche' : 'Se ha despertado del todo', run: () => setStep({ step: 'end', id: entry!.id }) }}
          onSave={(next) => save(entry!, next, `Despertar desde ${theHour(arcClock(openWake(next)!.start))}`)}
        />
      ) : step.step === 'back' ? (
        <BackToSleep e={entry!} onSave={(next) => save(entry!, next, 'Se ha vuelto a dormir')} />
      ) : step.step === 'editStart' ? (
        <OneTime
          e={entry!}
          label="Se durmió a las"
          initial={new Date(entry!.data.start)}
          max={firstWakeStart(entry!.data) ?? (entry!.data.end ? new Date(entry!.data.end) : new Date())}
          build={(t) => startAt(entry!.data, t)}
          check={(next) => sleepConflict(next, sessions, entry!.id)}
          onSave={(next) => save(entry!, next, `Hora corregida, duerme desde ${theHour(arcClock(next.start))}`)}
        />
      ) : entry!.data.wakes?.[step.index] ? (
        <EditWake key={step.index} e={entry!} index={step.index} onSave={(next, msg) => save(entry!, next, msg)} />
      ) : null}
      </div>
    </Sheet>
  )
}

/** «Noche» o «Siesta», como lo llamarán las pantallas con lo que ya hay apuntado alrededor (D111). */
function nameOf(sessions: Entry<'sleep'>[], data: SleepData): string {
  const added = { id: '', type: 'sleep', data } as Entry<'sleep'>
  return sleepKinds([...sessions, added]).get('') === 'noche' ? 'Noche' : 'Siesta'
}

const lastWakeEnd = (d: SleepData) => {
  const ends = (d.wakes ?? []).filter((w) => w.end).map((w) => new Date(w.end!).getTime())
  return new Date(Math.max(new Date(d.start).getTime(), ...ends))
}
const firstWakeStart = (d: SleepData) => (d.wakes?.length ? new Date(Math.min(...d.wakes.map((w) => new Date(w.start).getTime()))) : null)

function NewSleep({ past, sessions, onSave }: { past: boolean; sessions: Entry<'sleep'>[]; onSave: (start: Date, end: Date | null) => Promise<void> }) {
  const [withEnd, setWithEnd] = useState(past)
  const [start, setStart] = useState(() => floorMinute(new Date(Date.now() - (past ? 60 * 60_000 : 0))))
  const [end, setEnd] = useState(() => floorMinute(new Date()))
  const now = new Date()
  const data = { start: start.toISOString(), end: withEnd ? end.toISOString() : null }
  const problem = (withEnd && end <= start ? 'Se despertó antes de dormirse: revisad las horas' : null) ?? sleepConflict(data, sessions, null, now)
  return (
    <div className="sleep-sheet__body">
      <TimeNudge label="Se durmió a las" value={start} onChange={setStart} max={withEnd ? end : now} />
      {withEnd && <TimeNudge label="Se despertó a las" value={end} onChange={setEnd} min={start} max={now} />}
      <Switch checked={withEnd} onChange={setWithEnd} label="Ya se ha despertado" />
      <p className="sleep-sheet__hint" aria-live="polite">
        {problem ?? (withEnd ? `${nameOf(sessions, { ...data, kind: classifySleep(start, end) })} de ${formatDuration((end.getTime() - start.getTime()) / 60000)}` : ' ')}
      </p>
      <button className="sleep-sheet__go" disabled={!!problem} onClick={() => void onSave(start, withEnd ? end : null)}>
        {withEnd ? 'Guardar' : <><Icon name="play_arrow" size="lg" filled /> Empezar</>}
      </button>
    </div>
  )
}

function OneTime({
  label,
  initial,
  min,
  max,
  build,
  check,
  preview,
  aside,
  onSave,
}: {
  e: Entry<'sleep'>
  label: string
  initial: Date
  min?: Date | null
  max?: Date | null
  build: (t: Date) => SleepData
  check: (next: SleepData) => string | null
  preview?: (next: SleepData) => string
  aside?: { label: string; run: () => void }
  onSave: (next: SleepData) => Promise<void>
}) {
  const now = new Date()
  const top = max && max < now ? max : now
  const [t, setT] = useState(() => floorMinute(new Date(Math.min(Math.max(initial.getTime(), min?.getTime() ?? 0), top.getTime()))))
  const next = build(t)
  const problem = check(next)
  return (
    <div className="sleep-sheet__body">
      <TimeNudge label={label} value={t} onChange={setT} min={min} max={top} />
      <p className="sleep-sheet__hint" aria-live="polite">
        {problem ?? preview?.(next) ?? ' '}
      </p>
      <button className="sleep-sheet__go" disabled={!!problem} onClick={() => void onSave(next)}>
        Guardar
      </button>
      {aside && (
        <button className="sleep-sheet__link" onClick={aside.run}>
          {aside.label}
        </button>
      )}
    </div>
  )
}

function FedSwitch({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return <Switch checked={value} onChange={onChange} label="Ha tomado" />
}

function BackToSleep({ e, onSave }: { e: Entry<'sleep'>; onSave: (next: SleepData) => Promise<void> }) {
  const open = openWake(e.data)!
  const [t, setT] = useState(() => floorMinute(new Date()))
  const [fed, setFed] = useState(() => wasFed(open))
  const from = new Date(open.start)
  const next = closeWakeAt(e.data, t, fed)
  const problem = wakesProblem(next)
  return (
    <div className="sleep-sheet__body">
      <TimeNudge label="Se volvió a dormir a las" value={t} onChange={setT} min={from} max={new Date()} />
      <FedSwitch value={fed} onChange={setFed} />
      <p className="sleep-sheet__hint" aria-live="polite">
        {problem ?? `Despertar de ${arcClock(from)} a ${arcClock(t)}: ${formatDuration((t.getTime() - from.getTime()) / 60000)}`}
      </p>
      <button className="sleep-sheet__go" disabled={!!problem} onClick={() => void onSave(next)}>
        Guardar
      </button>
    </div>
  )
}

function EditWake({ e, index, onSave }: { e: Entry<'sleep'>; index: number; onSave: (next: SleepData, msg: string) => Promise<void> }) {
  const list = e.data.wakes ?? []
  const w = list[index]
  const sleepEnd = e.data.end ? new Date(e.data.end) : new Date()
  const [a, setA] = useState(() => new Date(w.start))
  const [b, setB] = useState(() => (w.end ? new Date(w.end) : null))
  const [fed, setFed] = useState(() => wasFed(w))
  const edited: SleepWake = withFed({ ...w, start: a.toISOString(), end: b ? b.toISOString() : null }, fed)
  const next = { ...e.data, wakes: list.map((x, i) => (i === index ? edited : x)).sort((p, q) => p.start.localeCompare(q.start)) }
  const problem = wakesProblem(next)
  return (
    <div className="sleep-sheet__body">
      <TimeNudge label="Se despertó a las" value={a} onChange={setA} min={new Date(e.data.start)} max={b ?? sleepEnd} />
      {b && <TimeNudge label="Se volvió a dormir a las" value={b} onChange={setB} min={a} max={sleepEnd} />}
      <FedSwitch value={fed} onChange={setFed} />
      <p className="sleep-sheet__hint" aria-live="polite">
        {problem ?? (b ? `Despertar de ${formatDuration((b.getTime() - a.getTime()) / 60000)}` : 'Sigue sin dormir')}
      </p>
      <button className="sleep-sheet__go" disabled={!!problem} onClick={() => void onSave(next, 'Despertar cambiado')}>
        Guardar
      </button>
      <button className="sleep-sheet__link" onClick={() => void onSave({ ...e.data, wakes: list.filter((_, i) => i !== index) }, 'Despertar quitado')}>
        <Icon name="delete" size="md" /> Quitar este despertar
      </button>
    </div>
  )
}

/** El sueño en marcha (o uno terminado): sus horas y despertares, cada uno se toca y se corrige aquí. */
function Detail({ e, isNight, go, more }: { e: Entry<'sleep'>; isNight: boolean; go: (s: Inner) => void; more: () => void }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  const d = e.data
  const running = !d.end
  const wakes = d.wakes ?? []
  const count = wakeCount(d) ?? 0
  const acts = running ? sleepActions({ ...e, data: { ...d, kind: isNight ? 'noche' : 'siesta' } }) : null
  return (
    <div className="sleep-sheet__body">
      <ul className="sleep-sheet__rows">
        <li>
          <button onClick={() => go({ step: 'editStart', id: e.id })}>
            <span>Se durmió</span>
            <strong>{arcClock(d.start)}</strong>
            <Icon name="chevron_right" size="sm" />
          </button>
        </li>
        {wakes.map((w, i) => (
          <li key={w.start}>
            <button onClick={() => go({ step: 'editWake', id: e.id, index: i })} aria-label={`Despertar de ${theHour(arcClock(w.start))}${w.end ? ` a ${theHour(arcClock(w.end))}` : ', sigue sin dormir'}${wasFed(w) ? ', ha tomado' : ''}. Cambiar`}>
              <span>Despertar{wasFed(w) ? ' · ha tomado' : ''}</span>
              <strong>
                {arcClock(w.start)}–{w.end ? arcClock(w.end) : 'ahora'}
              </strong>
              <Icon name="chevron_right" size="sm" />
            </button>
          </li>
        ))}
        {d.end && (
          <li>
            <button onClick={() => go({ step: 'end', id: e.id })}>
              <span>{isNight ? 'Se levantó' : 'Se despertó'}</span>
              <strong>{arcClock(d.end)}</strong>
              <Icon name="chevron_right" size="sm" />
            </button>
          </li>
        )}
      </ul>
      <p className="sleep-sheet__hint">
        {running ? `Lleva ${formatDuration(asleepMinutes([d], -Infinity, Infinity, now))}` : `Durmió ${formatDuration(asleepMinutes([d]))}`}
        {count > 0 && ` · ${plural(count, 'despertar', 'despertares')}`}
      </p>
      {acts && (
        <div className="sleep-sheet__acts">
          <button className="sleep-sheet__go" onClick={() => go(acts.main.req)}>
            {acts.main.icon} {acts.main.label}
          </button>
          {acts.second ? (
            <button className="sleep-sheet__second" onClick={() => go(acts.second!.req)}>
              {acts.second.label}
            </button>
          ) : (
            <button className="sleep-sheet__second" onClick={() => go({ step: 'wake', id: e.id })}>
              Un despertar (sigue la siesta)
            </button>
          )}
        </div>
      )}
      <button className="sleep-sheet__link" onClick={more}>
        Cómo se durmió, notas y eliminar
      </button>
    </div>
  )
}
