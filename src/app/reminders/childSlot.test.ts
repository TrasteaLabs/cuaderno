import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Entry } from '../../domain/types'

/**
 * Los avisos de cada hijo (017): el primero conserva exactamente los ids de siempre, dos hijos no chocan, recalcular
 * los de uno no toca los del otro, con hermanos el título dice de quién es y el aviso lleva su `childId`. Y dos móviles
 * que han añadido cada uno un hijo, tras fusionarse, dan a cada niño el mismo tramo.
 */

// Android de mentira: lo programado queda «pendiente» hasta que se cancela, como en el móvil.
const pending = new Map<number, Record<string, unknown>>()
vi.mock('@capacitor/core', async (load) => ({ ...(await load<typeof import('@capacitor/core')>()), Capacitor: { isNativePlatform: () => true } }))
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    getPending: async () => ({ notifications: [...pending.values()] }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      for (const n of notifications) pending.delete(n.id)
    },
    checkPermissions: async () => ({ display: 'granted' }),
    requestPermissions: async () => ({ display: 'granted' }),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    schedule: async ({ notifications }: { notifications: Record<string, unknown>[] }) => {
      for (const n of notifications) pending.set(n.id as number, n)
    },
  },
}))

const { REMINDER_SLOT_SIZE, slotOf } = await import('./childSlot')
const { syncSleepReminders } = await import('../sleep/reminders')
const { syncCalendarReminders, syncMedicationReminders } = await import('./sync')
const { writeCalendarPrefs, DEFAULT_CALENDAR_PREFS } = await import('./prefs')
const { twoSiblings } = await import('../../test/siblings')
const { memoryStore } = await import('../../test/memoryStore')
const { mergeInto, changesSince } = await import('../../store/merge')
const { listChildren } = await import('../../domain/children')

const ids = () => [...pending.keys()].sort((a, b) => a - b)
const of = (childId: string) => [...pending.values()].filter((n) => (n.extra as Record<string, string>)?.childId === childId)

beforeEach(() => pending.clear())

describe('El tramo de avisos de cada hijo', () => {
  it('el primero, los de siempre; el segundo, +10 000; el título, con su nombre solo si hay hermanos y no lo lleva', () => {
    const kid = (id: string, name: string) => ({ id, data: { name } }) as Entry<'child'>
    const lucia = kid('a', 'Lucía María')
    const hugo = kid('b', 'Hugo')
    expect(slotOf([lucia], lucia)).toMatchObject({ offset: 0 })
    expect(slotOf([lucia], lucia)!.title('Sin sueño apuntado')).toBe('Sin sueño apuntado')
    expect(slotOf([lucia, hugo], hugo)).toMatchObject({ offset: REMINDER_SLOT_SIZE, childId: 'b' })
    expect(slotOf([lucia, hugo], hugo)!.title('Sin sueño apuntado')).toBe('Hugo · Sin sueño apuntado')
    expect(slotOf([lucia, hugo], lucia)!.title('Sin sueño apuntado')).toBe('Lucía · Sin sueño apuntado')
    expect(slotOf([lucia, hugo], hugo)!.title('Hugo lleva 3 h durmiendo')).toBe('Hugo lleva 3 h durmiendo')
    // «Hugo» dentro de otra palabra no cuenta como su nombre.
    expect(slotOf([lucia, hugo], hugo)!.title('Hugoberto')).toBe('Hugo · Hugoberto')
    expect(slotOf([lucia], hugo)).toBeNull()
  })

  it('con dos hijos no chocan, cada aviso lleva su niño y recalcular uno no toca al otro', async () => {
    const { services, a, b } = await twoSiblings()
    const store = services.store
    // Un sueño en marcha de cada uno, para el aviso del cronómetro olvidado.
    for (const c of [a, b]) {
      const start = new Date(Date.now() - 10 * 60_000)
      await store.create({ type: 'sleep', childId: c.id, date: null, data: { start: start.toISOString(), end: null, kind: 'siesta' } })
    }
    for (const c of [a, b]) {
      await syncSleepReminders(store, c)
      await syncCalendarReminders(store, c)
      await syncMedicationReminders(store, c)
    }
    const la = of(a.id).map((n) => n.id as number)
    const hu = of(b.id).map((n) => n.id as number)
    expect(la).toContain(101)
    expect(hu).toContain(101 + REMINDER_SLOT_SIZE)
    expect(la.some((id) => id >= 4000 && id < 4300)).toBe(true)
    expect(hu.some((id) => id >= 14000 && id < 14300)).toBe(true)
    expect(la.every((id) => id < REMINDER_SLOT_SIZE)).toBe(true)
    expect(hu.every((id) => id >= REMINDER_SLOT_SIZE && id < 2 * REMINDER_SLOT_SIZE)).toBe(true)
    // Cada título dice de quién es: con su nombre delante o porque ya lo lleva («Hoy Hugo cumple 8 meses»).
    expect(of(b.id).every((n) => /Hugo/.test(String(n.title)) && !String(n.title).includes('Lucía'))).toBe(true)
    expect(of(a.id).every((n) => String(n.title).includes('Lucía') && !/Hugo/.test(String(n.title)))).toBe(true)

    // Sin citas para Lucía: se van las suyas y las de Hugo siguen.
    const before = of(b.id).map((n) => n.id)
    await writeCalendarPrefs(store, a.id, { ...DEFAULT_CALENDAR_PREFS, appointments: false })
    await syncCalendarReminders(store, a)
    expect(of(a.id).some((n) => /Consulta LUCIAA/.test(String(n.title)))).toBe(false)
    expect(of(a.id).some((n) => (n.id as number) >= 4000 && (n.id as number) < 4300)).toBe(true)
    expect(of(b.id).map((n) => n.id)).toEqual(before)
  })

  it('con un solo hijo, exactamente los ids y los títulos de antes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date())
    const store = await memoryStore()
    const id = crypto.randomUUID()
    const child = await store.create({ id, type: 'child', childId: id, date: '2026-01-01', data: { name: 'Lucía', sex: 'f', born: true, birthDate: '2026-01-01', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    await store.create({ type: 'sleep', childId: id, date: null, data: { start: new Date(Date.now() - 600_000).toISOString(), end: null, kind: 'siesta' } })
    await syncSleepReminders(store, child)
    expect(ids()).toEqual([101])
    expect(pending.get(101)?.title).toBe('¿Se os olvidó parar el cronómetro?')
    vi.useRealTimers()
  })

  it('dos móviles que añaden cada uno un hijo, tras fusionarse, dan a cada niño el mismo tramo', async () => {
    const phoneA = await memoryStore('movil-a')
    const phoneB = await memoryStore('movil-b')
    const first = crypto.randomUUID()
    await phoneA.create({ id: first, type: 'child', childId: first, date: '2025-01-01', data: { name: 'Lucía', sex: 'f', born: true, birthDate: '2025-01-01', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    let c = await changesSince(phoneA)
    await mergeInto(phoneB, c.records, c.files)
    // Cada móvil, sin ponerse al día, añade un hijo.
    await new Promise((r) => setTimeout(r, 3))
    const hugo = crypto.randomUUID()
    await phoneA.create({ id: hugo, type: 'child', childId: hugo, date: '2026-05-01', data: { name: 'Hugo', sex: 'm', born: true, birthDate: '2026-05-01', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    await new Promise((r) => setTimeout(r, 3))
    const vera = crypto.randomUUID()
    await phoneB.create({ id: vera, type: 'child', childId: vera, date: '2026-06-01', data: { name: 'Vera', sex: 'f', born: false, birthDate: '2026-06-01', ids: [], vaccinePlan: 'andalucia', photoFileId: null } })
    c = await changesSince(phoneA)
    const d = await changesSince(phoneB)
    await mergeInto(phoneB, c.records, c.files)
    await mergeInto(phoneA, d.records, d.files)
    const onA = await listChildren(phoneA)
    const onB = await listChildren(phoneB)
    expect(onA.map((x) => x.id)).toEqual(onB.map((x) => x.id))
    expect(onA[0].id).toBe(first)
    for (const k of onA) expect(slotOf(onA, k)!.offset).toBe(slotOf(onB, onB.find((x) => x.id === k.id)!)!.offset)
    expect(slotOf(onA, onA[0])!.offset).toBe(0)
  })
})

describe('Tocar un aviso', { timeout: 15000 }, () => {
  it('el de un hermano abre a ese niño y después su pantalla; el del abierto o uno de antes, solo la pantalla', async () => {
    const { tapTarget } = await import('./useReminders')
    const kids = [{ id: 'a' }, { id: 'b' }]
    expect(tapTarget({ childId: 'b', path: '/vacunas' }, 'a', kids)).toEqual({ child: 'b', path: '/vacunas' })
    expect(tapTarget({ childId: 'b' }, 'a', kids)).toEqual({ child: 'b', path: null })
    expect(tapTarget({ childId: 'a', path: '/vacunas' }, 'a', kids)).toEqual({ child: null, path: '/vacunas' })
    expect(tapTarget({ path: '/vacunas' }, 'a', kids)).toEqual({ child: null, path: '/vacunas' })
    // Un niño que ya no está, o una pantalla que ya no existe: se queda donde está.
    expect(tapTarget({ childId: 'zz', path: '/no-existe' }, 'a', kids)).toEqual({ child: null, path: null })
  })
})
