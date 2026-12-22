// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Capacitor } from '@capacitor/core'
import { NotificationsScreen } from './NotificationsScreen'
import { renderScreen, testServices } from '../../test/render'
import { META_CALENDAR_REMINDERS } from '../reminders/prefs'
import { childMetaKey } from '../childMeta'
import { META_SLEEP_REMINDERS } from '../sleep/reminders'
import { META_FOOD_REMINDERS } from '../food/foodReminders'
import { META_SLEEP_WIDGET } from '../../domain/sleepWidget'

// «Sueño a la vista» solo sale en Android: aquí se finge para probarlo también.
vi.mock('../../native/sleepWidget', async (orig) => ({ ...(await orig<object>()), sleepWidgetAvailable: () => true }))
vi.mock('@capacitor/local-notifications', () => {
  const granted = async () => ({ display: 'granted' })
  const none = async () => ({ notifications: [] })
  return { LocalNotifications: { checkPermissions: granted, requestPermissions: granted, getPending: none, cancel: none, schedule: none, registerActionTypes: none } }
})

/**
 * Notificaciones por tema (014): la pantalla cambia de forma, no lo que guarda. Cada interruptor y cada opción escribe
 * en la misma clave de meta y con la misma forma que la pantalla de antes (U4-04): el objeto entero de sus
 * preferencias, con lo cambiado encima.
 */
async function setup() {
  const ctx = await testServices()
  renderScreen(<NotificationsScreen />, ctx)
  await screen.findByRole('heading', { name: 'Notificaciones' })
  // Se guardan con la clave de su niño (017).
  const meta = async (key: string) => JSON.parse((await ctx.services.store.getMeta(childMetaKey(key, ctx.child.id))) ?? 'null') as Record<string, unknown> | null
  return { ctx, meta }
}
const sw = (name: string) => screen.getAllByRole('switch', { name }).at(-1)!
const until = (fn: () => Promise<unknown>) => waitFor(fn, { timeout: 5000 })

describe('Notificaciones por tema (014)', { timeout: 20000 }, () => {
  beforeEach(() => void vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true))

  it('en la web dice que solo llegan en Android y deja únicamente el aviso que sale en Hoy', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false)
    await setup()
    expect(await screen.findByText('Solo llegan en Android.')).toBeInTheDocument()
    expect((await screen.findAllByRole('switch')).map((s) => s.getAttribute('aria-label') ?? s.closest('label')?.textContent)).toHaveLength(1)
    expect(screen.getByRole('switch', { name: /^Sueño sin cerrar/ })).toBeInTheDocument()
  })

  it('mientras lee, la forma de sus grupos; después, sus filas', async () => {
    const ctx = await testServices()
    renderScreen(<NotificationsScreen />, ctx)
    expect(screen.getByLabelText('Abriendo')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByRole('heading', { name: 'Salud y citas' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Abriendo')).toBeNull()
  })

  it('si no puede leer sus preferencias, lo dice en lugar de quedarse en el esqueleto', async () => {
    const ctx = await testServices()
    vi.spyOn(ctx.services.store, 'getMeta').mockRejectedValue(new Error('disco'))
    renderScreen(<NotificationsScreen />, ctx)
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('No se han podido leer los avisos')
    expect(screen.queryByLabelText('Abriendo')).toBeNull()
  })

  it('tres grupos, y sin hoja abierta no hay opciones en la lista', async () => {
    await setup()
    await screen.findByRole('heading', { name: 'Salud y citas' })
    for (const k of ['Salud y citas', 'Día a día', 'Recuerdos y papeles']) expect(screen.getByRole('heading', { name: k })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    // Lo elegido, en la fila, encendido o no.
    expect(screen.getByRole('button', { name: /^Citas/ })).toHaveTextContent('2 días antes')
    expect(screen.getByRole('button', { name: /^Recordad apuntar el sueño/ })).toHaveTextContent('Después de 4 h sin apuntar')
    expect(screen.getByRole('button', { name: /^Sueño muy largo/ })).toHaveTextContent('solo si os lo ha indicado vuestro pediatra')
  })

  it('los interruptores sueltos guardan lo mismo que antes', async () => {
    const { meta } = await setup()
    const cases: [string, string, Record<string, unknown>][] = [
      ['Tomas de medicinas', META_CALENDAR_REMINDERS, { medication: false }],
      ['Vacunas que tocan', META_CALENDAR_REMINDERS, { vaccines: false }],
      ['La foto del mes y la del día', META_CALENDAR_REMINDERS, { photos: false }],
      ['Plazos de trámites', META_CALENDAR_REMINDERS, { procedures: false }],
      ['Sueño sin cerrar', META_SLEEP_REMINDERS, { forgotten: false }],
      ['Citas', META_CALENDAR_REMINDERS, { appointments: false }],
      ['Recordad apuntar el sueño', META_SLEEP_REMINDERS, { noLogHours: 4 }],
      ['Sueño muy largo', META_SLEEP_REMINDERS, { longSleepHours: 3 }],
      ['¿Qué tal le sentó?', META_FOOD_REMINDERS, { followUp: true }],
      ['Una idea para probar, cada semana', META_FOOD_REMINDERS, { weekly: true }],
    ]
    for (const [name, key, want] of cases) {
      fireEvent.click(sw(name))
      await until(async () => expect(await meta(key)).toMatchObject(want))
    }
    // La forma entera, como antes: el objeto de cada clave con todos sus campos.
    expect(await meta(META_CALENDAR_REMINDERS)).toEqual({ medication: false, appointments: false, daysBefore: 2, sameDay: true, vaccines: false, procedures: false, photos: false })
    expect(await meta(META_SLEEP_REMINDERS)).toEqual({ forgotten: false, noLogHours: 4, longSleepHours: 3 })
    expect(await meta(META_FOOD_REMINDERS)).toEqual({ followUp: true, followUpHour: 10, weekly: true, weekday: 6, weeklyHour: 10 })
    // Apagar los de número los deja en null, como antes.
    fireEvent.click(sw('Recordad apuntar el sueño'))
    await until(async () => expect(await meta(META_SLEEP_REMINDERS)).toMatchObject({ noLogHours: null }))
  })

  it('«Sueño a la vista» guarda siempre, mientras duerme o nunca, como antes', async () => {
    const { meta } = await setup()
    // Por defecto, siempre; apagado, nunca; encendido otra vez, siempre.
    fireEvent.click(sw('Sueño a la vista'))
    await until(async () => expect(await meta(META_SLEEP_WIDGET)).toEqual({ notify: 'never' }))
    await until(async () => expect(sw('Sueño a la vista')).toHaveAttribute('aria-checked', 'false'))
    fireEvent.click(sw('Sueño a la vista'))
    await until(async () => expect(await meta(META_SLEEP_WIDGET)).toEqual({ notify: 'always' }))
    fireEvent.click(screen.getByRole('button', { name: /^Sueño a la vista/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Sueño a la vista' })
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Mientras duerme' }))
    await until(async () => expect(await meta(META_SLEEP_WIDGET)).toEqual({ notify: 'asleep' }))
    await until(async () => expect(screen.getByRole('button', { name: /^Sueño a la vista/ })).toHaveTextContent('Mientras duerme'))
  })

  it('las opciones, en su hoja: cada una guarda en su campo', async () => {
    const { meta } = await setup()
    const pick = async (row: RegExp, title: string, group: string, option: string) => {
      fireEvent.click(screen.getByRole('button', { name: row }))
      const sheet = await screen.findByRole('dialog', { name: title })
      fireEvent.click(within(within(sheet).getByRole('radiogroup', { name: group })).getByRole('radio', { name: option }))
      fireEvent.keyDown(document, { key: 'Escape' })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), { timeout: 5000 })
    }
    await pick(/^Citas/, 'Citas', 'Avisar', 'El día antes')
    await until(async () => expect(await meta(META_CALENDAR_REMINDERS)).toMatchObject({ daysBefore: 1 }))
    await until(async () => expect(screen.getByRole('button', { name: /^Citas/ })).toHaveTextContent('El día antes'))

    // Apagado, sus opciones no se pueden tocar; encendido desde la hoja, sí.
    fireEvent.click(screen.getByRole('button', { name: /^Recordad apuntar el sueño/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Recordad apuntar el sueño' })
    expect(within(sheet).getByRole('radio', { name: '6 h' })).toBeDisabled()
    fireEvent.click(within(sheet).getByRole('switch', { name: 'Activado' }))
    await until(async () => expect(within(sheet).getByRole('radio', { name: '6 h' })).toBeEnabled())
    fireEvent.click(within(sheet).getByRole('radio', { name: '6 h' }))
    await until(async () => expect(await meta(META_SLEEP_REMINDERS)).toMatchObject({ noLogHours: 6 }))
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), { timeout: 5000 })

    fireEvent.click(sw('Sueño muy largo'))
    await until(async () => expect(await meta(META_SLEEP_REMINDERS)).toMatchObject({ longSleepHours: 3 }))
    await pick(/^Sueño muy largo/, 'Sueño muy largo', 'Avisar al pasar de', '4 h')
    await until(async () => expect(await meta(META_SLEEP_REMINDERS)).toMatchObject({ longSleepHours: 4 }))

    fireEvent.click(sw('¿Qué tal le sentó?'))
    await until(async () => expect(await meta(META_FOOD_REMINDERS)).toMatchObject({ followUp: true }))
    await pick(/^¿Qué tal le sentó\?/, '¿Qué tal le sentó?', 'A las', '20:00')
    await until(async () => expect(await meta(META_FOOD_REMINDERS)).toMatchObject({ followUpHour: 20 }))

    fireEvent.click(sw('Una idea para probar, cada semana'))
    await until(async () => expect(await meta(META_FOOD_REMINDERS)).toMatchObject({ weekly: true }))
    await pick(/^Una idea para probar/, 'Una idea para probar, cada semana', 'El día', 'Lunes')
    await until(async () => expect(await meta(META_FOOD_REMINDERS)).toMatchObject({ weekday: 1 }))
    await pick(/^Una idea para probar/, 'Una idea para probar, cada semana', 'A las', '18:00')
    await until(async () => expect(await meta(META_FOOD_REMINDERS)).toMatchObject({ weeklyHour: 18 }))
    await until(async () => expect(screen.getByRole('button', { name: /^Una idea para probar/ })).toHaveTextContent('Los lunes a las 18:00'))
    expect(await meta(META_FOOD_REMINDERS)).toEqual({ followUp: true, followUpHour: 20, weekly: true, weekday: 1, weeklyHour: 18 })
  })
})

describe('El permiso de Android', { timeout: 20000 }, () => {
  it('al darlo en los ajustes y volver, deja de decir que no llegará ninguna', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const check = vi.spyOn(LocalNotifications, 'checkPermissions').mockResolvedValue({ display: 'denied' })
    await setup()
    expect(await screen.findByText(/No llegará ninguna/, {}, { timeout: 5000 })).toBeInTheDocument()
    check.mockResolvedValue({ display: 'granted' })
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(screen.queryByText(/No llegará ninguna/)).toBeNull(), { timeout: 5000 })
    check.mockRestore()
  })
})
