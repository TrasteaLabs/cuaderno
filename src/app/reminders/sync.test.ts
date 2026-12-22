import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Entry } from '../../domain/types'

/**
 * Android de mentira, con lo que hace el plugin 8.3: programar un aviso quita de la barra el que hubiera con su id,
 * cancelar no, y los de la barra llegan sin `extra` (`LocalNotificationsPlugin.kt`), que solo está en lo guardado.
 */
interface Notice {
  id: number
  title: string
  body: string
  schedule: { at: Date }
  extra?: Record<string, string>
}
const phone = { pending: [] as Notice[], tray: [] as Notice[] }
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true }, registerPlugin: () => ({}) }))
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    getPending: async () => ({ notifications: phone.pending }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      phone.pending = phone.pending.filter((p) => !notifications.some((n) => n.id === p.id))
    },
    checkPermissions: async () => ({ display: 'granted' }),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    schedule: async ({ notifications }: { notifications: Notice[] }) => {
      for (const n of notifications) phone.tray = phone.tray.filter((x) => x.id !== n.id)
      phone.pending.push(...notifications)
    },
    getDeliveredNotifications: async () => ({ notifications: phone.tray.map(({ id, title, body }) => ({ id, title, body, data: { 'android.title': title } })) }),
    getByIds: async ({ ids }: { ids: number[] }) => ({ notifications: phone.tray.filter((n) => ids.includes(n.id)) }),
    removeDeliveredNotifications: async ({ notifications }: { notifications: { id: number }[] }) => {
      phone.tray = phone.tray.filter((x) => !notifications.some((n) => n.id === x.id))
    },
  },
}))

const { memoryStore } = await import('../../test/memoryStore')
const { giveDose, syncCalendarReminders, syncMedicationReminders } = await import('./sync')

/** Pasa el tiempo: lo que toca suena y se queda en la barra. */
function wait(until: string) {
  vi.setSystemTime(new Date(until))
  const due = phone.pending.filter((p) => p.schedule.at.getTime() <= Date.now())
  phone.pending = phone.pending.filter((p) => !due.includes(p))
  phone.tray.push(...due)
  return due.map((n) => n.title)
}

beforeEach(() => {
  phone.pending = []
  phone.tray = []
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T10:00'))
})
afterEach(() => void vi.useRealTimers())

async function setup() {
  const store = await memoryStore('dev-a', () => new Date())
  const id = 'c1'
  const child = await store.create({ id, type: 'child', childId: id, date: '2026-10-28', data: { name: 'Lucía', sex: 'f', born: true, birthDate: '2026-10-28', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
  const med = (everyHours: number, days: number, time: string) => store.create({ type: 'medication', childId: id, date: '2026-12-20', time, data: { name: 'Amoxicilina', dose: '2 ml', everyHours, days, endDate: null } })
  const other = (medId: string, at: string, slot: string) => store.create({ type: 'dose', childId: id, parentId: medId, date: at.slice(0, 10), time: at.slice(11), data: { at: new Date(at).toISOString(), slot: new Date(slot).toISOString(), by: 'Papá' } })
  const doses = async () => (await store.list<'dose'>({ types: ['dose'], order: 'asc' })).map((d) => d.time)
  return { store, child: child as Entry<'child'>, med, other, doses }
}

describe('La cita sin hora', { timeout: 20_000 }, () => {
  it('avisa a las 9 aunque ese día se abra antes la app', async () => {
    const { store, child } = await setup()
    await store.create({ type: 'health', childId: child.id, date: '2026-12-22', time: null, data: { kind: 'revision', title: 'Revisión', files: [] } })
    await syncCalendarReminders(store, child)
    wait('2026-12-22T04:10')
    await syncCalendarReminders(store, child)
    expect(wait('2026-12-22T09:01')).toContain('Hoy: Revisión')
  })
})

describe('«Dada» en el aviso de una toma', { timeout: 20_000 }, () => {
  it('si ya la dio la otra persona, no apunta nada ni se come la siguiente, y quita el aviso', async () => {
    const { store, child, med, other, doses } = await setup()
    const m = await med(6, 5, '08:00')
    wait('2026-12-20T08:00')
    await giveDose(store, m)
    await syncMedicationReminders(store, child)
    // Con la app cerrada, la vuelta sin pantalla baja la toma del otro móvil (D110) y el aviso suena igual.
    await other(m.id, '2026-12-20T13:50', '2026-12-20T14:00')
    wait('2026-12-20T17:05')
    const slot = phone.tray[0].extra!.slot
    expect(await giveDose(store, m, { slot })).toMatchObject({ dose: null, already: { by: 'Papá', at: new Date('2026-12-20T13:50').toISOString() } })
    expect(await doses()).toEqual(['08:00', '13:50'])
    expect(phone.tray).toEqual([])
    await syncMedicationReminders(store, child)
    expect(phone.pending.map((n) => n.extra!.slot).sort()[0]).toBe(new Date('2026-12-20T20:00').toISOString())
  })

  it('tampoco si la otra persona la dio tarde y movió el horario', async () => {
    const { store, med, other, doses } = await setup()
    const m = await med(8, 5, '08:00')
    const moved = await store.update<'medication'>(m.id, { data: { ...m.data, shifts: [{ from: new Date('2026-12-20T16:00').toISOString(), minutes: 60 }] } })
    await other(m.id, '2026-12-20T17:00', '2026-12-20T17:00')
    vi.setSystemTime(new Date('2026-12-20T17:10'))
    expect((await giveDose(store, moved, { slot: new Date('2026-12-20T16:00').toISOString() })).dose).toBeNull()
    expect(await doses()).toEqual(['17:00'])
  })

  it.each([['12:00', 240], ['15:30', 450]])('ni aunque la diera con más de medio intervalo de retraso, a las %s', async (time, minutes) => {
    const { store, med, other, doses } = await setup()
    const m = await med(8, 5, '08:00')
    const moved = await store.update<'medication'>(m.id, { data: { ...m.data, shifts: [{ from: new Date('2026-12-20T08:00').toISOString(), minutes }] } })
    await other(m.id, `2026-12-20T${time}`, `2026-12-20T${time}`)
    vi.setSystemTime(new Date('2026-12-20T15:50'))
    expect((await giveDose(store, moved, { slot: new Date('2026-12-20T08:00').toISOString() })).dose).toBeNull()
    expect(await doses()).toEqual([time])
  })

  it('con otro movimiento anterior al aviso, se corre solo lo que se movió después', async () => {
    const { store, med, other, doses } = await setup()
    const m = await med(8, 5, '08:00')
    const shifts = [{ from: new Date('2026-12-20T08:00').toISOString(), minutes: 60 }, { from: new Date('2026-12-20T17:00').toISOString(), minutes: 240 }]
    const moved = await store.update<'medication'>(m.id, { data: { ...m.data, shifts } })
    await other(m.id, '2026-12-20T21:00', '2026-12-20T21:00')
    vi.setSystemTime(new Date('2026-12-20T21:10'))
    expect((await giveDose(store, moved, { slot: new Date('2026-12-20T17:00').toISOString() })).dose).toBeNull()
    expect(await doses()).toEqual(['21:00'])
  })

  it('una que falta se apunta en su hora, aunque sea tarde', async () => {
    const { store, med } = await setup()
    const m = await med(8, 5, '08:00')
    vi.setSystemTime(new Date('2026-12-20T09:30'))
    const slot = new Date('2026-12-20T08:00').toISOString()
    expect((await giveDose(store, m, { slot })).dose?.data.slot).toBe(slot)
  })

  it('al dar la última desde la app, su aviso se va de la barra', async () => {
    const { store, child, med } = await setup()
    const m = await med(12, 1, '10:00')
    await syncMedicationReminders(store, child)
    for (const t of ['2026-12-20T10:01', '2026-12-20T22:01']) {
      expect(wait(t)).toEqual(['Toca darle Amoxicilina'])
      await giveDose(store, m)
      await syncMedicationReminders(store, child)
      expect(phone.tray).toEqual([])
    }
  })
})
