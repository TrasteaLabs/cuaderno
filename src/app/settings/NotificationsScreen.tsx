import { Icon } from '../../ui/icons/Icon'
import { useEffect, useState, type ReactNode } from 'react'
import { Capacitor } from '@capacitor/core'
import { useChild } from '../child'
import { useLive, useServices } from '../services'
import { Screen, Section } from '../../ui/Screen'
import { ChoiceChips } from '../../ui/fields'
import { Switch } from '../../ui/Switch'
import { Sheet } from '../../ui/Sheet'
import { RowsSkeleton } from '../../ui/rows'
import { haptic } from '../../native/haptics'
import { FORGOTTEN_NAP_HOURS, FORGOTTEN_NIGHT_HOURS, readPrefs, syncSleepReminders, writePrefs, type SleepReminderPrefs } from '../sleep/reminders'
import { readFoodPrefs, syncFoodReminders, writeFoodPrefs, type FoodReminderPrefs } from '../food/foodReminders'
import { readCalendarPrefs, writeCalendarPrefs, type CalendarReminderPrefs } from '../reminders/prefs'
import { syncCalendarReminders, syncMedicationReminders } from '../reminders/sync'
import { readWidgetNotify, writeWidgetNotify } from '../sleep/widgetPrefs'
import { sleepWidgetAvailable } from '../../native/sleepWidget'
import type { WidgetNotify } from '../../domain/sleepWidget'
import './settings.css'

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const WEEKDAYS_PLURAL = ['Los domingos', 'Los lunes', 'Los martes', 'Los miércoles', 'Los jueves', 'Los viernes', 'Los sábados']
const HOURS = [9, 10, 12, 18, 20]
const NO_LOG_DEFAULT = 4
const LONG_SLEEP_DEFAULT = 3

/** Lo que está activado, en pocas palabras, para la fila de Ajustes. */
export function activeReminders(sleep: SleepReminderPrefs, food: FoodReminderPrefs, cal: CalendarReminderPrefs): string[] {
  return [
    cal.medication && 'tomas',
    cal.appointments && 'citas',
    cal.vaccines && 'vacunas',
    cal.procedures && 'plazos',
    cal.photos && 'fotos del mes',
    sleep.forgotten && 'sueño sin cerrar',
    sleep.noLogHours && 'sin apuntar sueño',
    sleep.longSleepHours && 'sueño largo',
    food.followUp && 'reacción a alimentos',
    food.weekly && 'idea semanal',
  ].filter(Boolean) as string[]
}

/** Lo elegido de cada aviso con opciones, en una línea (la fila lo enseña siempre, encendido o no). */
const daysBeforeText = (d: number) => (d === 0 ? 'Solo el día' : d === 1 ? 'El día antes' : `${d} días antes`)
const hourText = (h: number) => `${h}:00`

type Editing = 'citas' | 'vista' | 'apuntar' | 'duerme' | 'sento' | 'idea' | null

/**
 * Notificaciones (014; antes U4-04): por tema y compacta. Tres grupos; cada aviso, una fila con su interruptor y, si
 * tiene opciones, una línea con lo elegido. Tocar la fila (no el interruptor) abre una hoja pequeña con sus opciones:
 * nada aparece ni desaparece en la lista al encender. Se guarda igual que antes (las mismas claves de meta, con la
 * misma forma), y llegan aunque la app esté cerrada sin salir del móvil.
 */
export function NotificationsScreen() {
  const child = useChild()
  const { store } = useServices()
  // Las preferencias de los avisos van en `meta`, que no avisa al cambiar: cada cambio de aquí lo dice con `child`. Antes
  // escuchaba `'all'` y releía las cuatro con cada siesta apuntada (014).
  // Los de su niño (017): cada hermano tiene los suyos.
  const id = child.id
  const { data, error } = useLive(async ({ store }) => ({ sleep: await readPrefs(store, id), food: await readFoodPrefs(store, id), cal: await readCalendarPrefs(store, id), widget: await readWidgetNotify(store, id) }), [id], ['child'])
  const permission = useNotificationPermission()
  const [editing, setEditing] = useState<Editing>(null)

  if (child.data.born === false) {
    return (
      <Screen title="">
        <h1 className="page-title">Notificaciones</h1>
        <p className="page-subtitle">Aparecerán aquí cuando nazca {child.data.name}.</p>
      </Screen>
    )
  }
  if (!data) {
    return (
      <Screen title="">
        <h1 className="page-title">Notificaciones</h1>
        {error ? (
          <div className="notice notice--warn" role="alert">
            <Icon name="error" size="lg" />
            <p>No se han podido leer los avisos: cerrad la app y volved a abrirla.</p>
          </div>
        ) : (
          <RowsSkeleton groups={[3, 4, 2]} />
        )}
      </Screen>
    )
  }
  const { sleep, food, cal, widget } = data

  // Cada cambio parte de lo guardado, no de lo pintado: dos toques seguidos no se pisan (antes, el segundo deshacía
  // el primero si llegaba antes de volver a leer).
  const setSleep = async (patch: Partial<SleepReminderPrefs>) => {
    await writePrefs(store, id, { ...(await readPrefs(store, id)), ...patch })
    store.emit(['child'])
    void syncSleepReminders(store, child)
  }
  // La notificación fija del sueño (D51). Al encenderla, Android pide permiso si aún no lo tiene.
  const setWidget = async (notify: WidgetNotify) => {
    await writeWidgetNotify(store, id, notify)
    if (notify !== 'never') await askNotificationPermission()
    store.emit(['child'])
  }
  const setFood = async (patch: Partial<FoodReminderPrefs>) => {
    await writeFoodPrefs(store, id, { ...(await readFoodPrefs(store, id)), ...patch })
    store.emit(['child'])
    void syncFoodReminders(store, child)
  }
  const setCal = async (patch: Partial<CalendarReminderPrefs>) => {
    await writeCalendarPrefs(store, id, { ...(await readCalendarPrefs(store, id)), ...patch })
    store.emit(['child'])
    void syncMedicationReminders(store, child)
    void syncCalendarReminders(store, child)
  }

  // También avisa en Hoy: es el único que hace algo en la web.
  const forgottenSwitch = (
    <Switch label="Sueño sin cerrar" detail={`Siesta de más de ${FORGOTTEN_NAP_HOURS} h o noche de más de ${FORGOTTEN_NIGHT_HOURS} h`} checked={sleep.forgotten} onChange={(on) => void setSleep({ forgotten: on })} />
  )
  if (!Capacitor.isNativePlatform()) {
    return (
      <Screen title="">
        <h1 className="page-title">Notificaciones</h1>
        <p className="page-subtitle">Solo llegan en Android.</p>
        <Section kicker="Aviso en Hoy">
          <ul className="group">
            <li>{forgottenSwitch}</li>
          </ul>
        </Section>
      </Screen>
    )
  }

  const widgetOn = widget !== 'never'
  const sheets: Record<Exclude<Editing, null>, { title: string; on: boolean; set: (on: boolean) => void; note?: string; body: ReactNode }> = {
    citas: {
      title: 'Citas',
      on: cal.appointments,
      set: (on) => void setCal({ appointments: on }),
      body: <ChoiceChips label="Avisar" options={[0, 1, 2, 3].map((d) => ({ value: d, label: daysBeforeText(d) }))} value={cal.daysBefore} onChange={(v) => v != null && void setCal({ daysBefore: Number(v) })} />,
    },
    vista: {
      title: 'Sueño a la vista',
      on: widgetOn,
      set: (on) => void setWidget(on ? 'always' : 'never'),
      note: 'Fija y sin sonido, también con la pantalla bloqueada.',
      body: <ChoiceChips<WidgetNotify> label="Cuándo" options={[{ value: 'always', label: 'Siempre' }, { value: 'asleep', label: 'Mientras duerme' }]} value={widgetOn ? widget : 'always'} onChange={(v) => v && void setWidget(v)} />,
    },
    apuntar: {
      title: 'Recordad apuntar el sueño',
      on: !!sleep.noLogHours,
      set: (on) => void setSleep({ noLogHours: on ? NO_LOG_DEFAULT : null }),
      note: 'No dice cuánto debe aguantar.',
      body: <ChoiceChips label="Después de" options={[3, 4, 6].map((h) => ({ value: h, label: `${h} h` }))} value={sleep.noLogHours ?? NO_LOG_DEFAULT} onChange={(v) => v && void setSleep({ noLogHours: Number(v) })} />,
    },
    duerme: {
      title: 'Sueño muy largo',
      on: !!sleep.longSleepHours,
      set: (on) => void setSleep({ longSleepHours: on ? LONG_SLEEP_DEFAULT : null }),
      // El descargo médico va en la fila, a la vista antes de encenderlo (014); aquí no se repite.
      body: <ChoiceChips label="Avisar al pasar de" options={[2, 3, 4].map((h) => ({ value: h, label: `${h} h` }))} value={sleep.longSleepHours ?? LONG_SLEEP_DEFAULT} onChange={(v) => v && void setSleep({ longSleepHours: Number(v) })} />,
    },
    sento: {
      title: '¿Qué tal le sentó?',
      on: food.followUp,
      set: (on) => void setFood({ followUp: on }),
      note: 'Al día siguiente, si no apuntasteis cómo le sentó.',
      body: <ChoiceChips label="A las" options={HOURS.map((h) => ({ value: h, label: hourText(h) }))} value={food.followUpHour} onChange={(v) => v != null && void setFood({ followUpHour: Number(v) })} />,
    },
    idea: {
      title: 'Una idea para probar, cada semana',
      on: food.weekly,
      set: (on) => void setFood({ weekly: on }),
      note: 'La misma que sale en Hoy.',
      body: (
        <>
          <ChoiceChips label="El día" options={WEEKDAYS.map((d, i) => ({ value: i, label: d }))} value={food.weekday} onChange={(v) => v != null && void setFood({ weekday: Number(v) })} />
          <ChoiceChips label="A las" options={HOURS.map((h) => ({ value: h, label: hourText(h) }))} value={food.weeklyHour} onChange={(v) => v != null && void setFood({ weeklyHour: Number(v) })} />
        </>
      ),
    },
  }
  const open = editing ? sheets[editing] : null
  const row = (id: Exclude<Editing, null>, value: string) => <OptionRow key={id} title={sheets[id].title} value={value} on={sheets[id].on} onToggle={sheets[id].set} onOpen={() => setEditing(id)} />

  return (
    <Screen title="">
      <h1 className="page-title">Notificaciones</h1>

      {permission === 'denied' && (
        <div className="notice notice--warn">
          <Icon name="notifications_off" size="lg" />
          <p>No llegará ninguna: activadlas en Ajustes de Android › Aplicaciones › Cuaderno.</p>
        </div>
      )}

      <Section kicker="Salud y citas">
        <ul className="group">
          <li>
            <Switch label="Tomas de medicinas" checked={cal.medication} onChange={(on) => void setCal({ medication: on })} />
          </li>
          {row('citas', daysBeforeText(cal.daysBefore))}
          <li>
            <Switch label="Vacunas que tocan" checked={cal.vaccines} onChange={(on) => void setCal({ vaccines: on })} />
          </li>
        </ul>
      </Section>

      <Section kicker="Día a día">
        <ul className="group">
          {sleepWidgetAvailable() && row('vista', widget === 'asleep' ? 'Mientras duerme' : 'Siempre')}
          <li>
            {forgottenSwitch}
          </li>
          {row('apuntar', `Después de ${sleep.noLogHours ?? NO_LOG_DEFAULT} h sin apuntar`)}
          {row('duerme', `${sleep.longSleepHours ?? LONG_SLEEP_DEFAULT} h · solo si os lo ha indicado vuestro pediatra`)}
          {row('sento', `Al día siguiente, a las ${hourText(food.followUpHour)}`)}
          {row('idea', `${WEEKDAYS_PLURAL[food.weekday]} a las ${hourText(food.weeklyHour)}`)}
        </ul>
      </Section>

      <Section kicker="Recuerdos y papeles">
        <ul className="group">
          <li>
            <Switch label="La foto del mes y la del día" checked={cal.photos} onChange={(on) => void setCal({ photos: on })} />
          </li>
          <li>
            <Switch label="Plazos de trámites" detail="Tres días antes y el último día" checked={cal.procedures} onChange={(on) => void setCal({ procedures: on })} />
          </li>
        </ul>
      </Section>

      <Sheet open={!!open} onClose={() => setEditing(null)} title={open?.title} className="notif-sheet">
        {open && (
          <>
            <ul className="group notif-sheet__switch">
              <li>
                <Switch label="Activado" checked={open.on} onChange={open.set} detail={open.note} />
              </li>
            </ul>
            <fieldset className="notif-sheet__options" disabled={!open.on}>
              <legend className="visually-hidden">Opciones</legend>
              {open.body}
            </fieldset>
          </>
        )}
      </Sheet>
    </Screen>
  )
}

/**
 * Un aviso con opciones (014): la fila abre su hoja y dice lo elegido; el interruptor, aparte y con su nombre, lo
 * enciende o lo apaga sin abrir nada. Como la fila con interruptor de M3, con una raya entre los dos.
 */
function OptionRow({ title, value, on, onToggle, onOpen }: { title: string; value: string; on: boolean; onToggle: (on: boolean) => void; onOpen: () => void }) {
  return (
    <li className="notif-row">
      <button type="button" className="notif-row__main" onClick={onOpen} aria-haspopup="dialog">
        <span className="notif-row__title">{title}</span>
        <span className="notif-row__value">{value}</span>
      </button>
      <span className="notif-row__rule" aria-hidden="true" />
      <button
        type="button"
        className="notif-row__switch"
        role="switch"
        aria-checked={on}
        aria-label={title}
        onClick={() => {
          haptic()
          onToggle(!on)
        }}
      >
        <span className="switch__track" aria-hidden="true">
          <span className="switch__thumb" />
        </span>
      </button>
    </li>
  )
}

async function askNotificationPermission() {
  if (!Capacitor.isNativePlatform()) return
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  const p = await LocalNotifications.checkPermissions()
  if (p.display === 'prompt' || p.display === 'prompt-with-rationale') await LocalNotifications.requestPermissions()
}

/** Si Android deja mostrar notificaciones a la app. Sin preguntar: se pide al activar el primer aviso. */
function useNotificationPermission(): 'granted' | 'denied' | 'prompt' | null {
  const [state, setState] = useState<'granted' | 'denied' | 'prompt' | null>(null)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    // También al volver a la app: el permiso se da en los ajustes de Android.
    const check = () => {
      if (document.visibilityState !== 'visible') return
      void import('@capacitor/local-notifications').then(({ LocalNotifications }) =>
        LocalNotifications.checkPermissions().then(
          (p) => setState(p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt'),
          () => undefined,
        ),
      )
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  return state
}
