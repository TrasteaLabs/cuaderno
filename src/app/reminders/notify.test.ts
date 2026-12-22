import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Store } from '../../store/records'
import type { Entry } from '../../domain/types'

// Los avisos se programan con el plugin de Capacitor: aquí se hace pasar por Android y se mira qué le llega.
const scheduled: Record<string, unknown>[][] = []
const perm = { display: 'granted', asked: 0 }
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    getPending: async () => ({ notifications: [] }),
    cancel: async () => undefined,
    checkPermissions: async () => ({ display: perm.display }),
    requestPermissions: async () => {
      perm.asked++
      return { display: 'granted' }
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    schedule: async ({ notifications }: { notifications: Record<string, unknown>[] }) => {
      scheduled.push(notifications)
    },
  },
}))

const { NOTICE_COLOR, NOTICE_ICON, replaceRange } = await import('./notify')
const { syncSleepReminders } = await import('../sleep/reminders')
const { syncFoodReminders } = await import('../food/foodReminders')

const child = { id: 'c1', type: 'child', data: { name: 'Lucía', birthDate: '2026-04-01', born: true } } as unknown as Entry<'child'>
const sleep = (start: string, kind: 'siesta' | 'noche', end?: string) =>
  ({ id: `s-${start}`, type: 'sleep', data: { start: new Date(start).toISOString(), end: end ? new Date(end).toISOString() : undefined, kind } }) as unknown as Entry<'sleep'>
const store = (meta: Record<string, string>, entries: Entry[] = []) =>
  // Con el niño para `list(child)`: los ajustes de antes (sin id) son del primero (017, `childMeta.ts`).
  ({ getMeta: async (k: string) => meta[k] ?? null, list: async (q?: { types?: string[] }) => (q?.types?.includes('child') ? [child] : entries) }) as unknown as Store

const all = () => scheduled.flat()
const hex = (name: string, file: string) => {
  const m = readFileSync(file, 'utf8').match(new RegExp(`${name}\\s*[:>]\\s*(#[0-9a-fA-F]{6})`))
  return m?.[1].toUpperCase()
}

beforeEach(() => {
  scheduled.length = 0
  perm.display = 'granted'
  perm.asked = 0
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-08T15:00'))
})

describe('Avisos programados: icono y color (H10)', () => {
  it('los colores son los de la casa: salvia para los avisos, el índigo del widget para el sueño', () => {
    expect(NOTICE_COLOR.avisos).toBe(hex('--accent', 'src/ui/tokens.css'))
    expect(NOTICE_COLOR.sueno).toBe(hex('"widget_accent"', 'android/app/src/main/res/values/colors_widget.xml'))
    expect(NOTICE_ICON).toBe('ic_stat_cuaderno')
  })

  it('cada aviso de citas, tomas y fotos lleva la «J.» y el salvia', async () => {
    await replaceRange(0, 100, [
      { id: 1, title: 'Hoy: Revisión', body: 'A las 10:30', at: new Date('2026-11-09T08:30') },
      { id: 2, title: 'Toca darle Apiretal', body: 'la de las 20:00', at: new Date('2026-11-08T20:00'), exact: true },
    ])
    expect(all()).toHaveLength(2)
    for (const n of all()) expect(n).toMatchObject({ smallIcon: 'ic_stat_cuaderno', iconColor: NOTICE_COLOR.avisos })
  })

  it('los del sueño llevan la «J.» en índigo y la hora exacta en que empezó', async () => {
    const prefs = JSON.stringify({ forgotten: true, noLogHours: null, longSleepHours: 3 })
    await syncSleepReminders(store({ sleep_reminders: prefs }, [sleep('2026-11-08T14:20', 'siesta')]), child)
    const ns = all()
    expect(ns.map((n) => n.id).sort()).toEqual([101, 102])
    for (const n of ns) {
      expect(n).toMatchObject({ smallIcon: 'ic_stat_cuaderno', iconColor: NOTICE_COLOR.sueno })
      expect(`${n.title} ${n.body}`).toContain('desde las 14:20')
    }
  })

  it('una noche que avisa al día siguiente dice «desde ayer»', async () => {
    vi.setSystemTime(new Date('2026-11-08T23:00'))
    await syncSleepReminders(store({}, [sleep('2026-11-08T22:00', 'noche')]), child)
    expect(String(all()[0].body)).toContain('desde ayer a las 22:00')
  })

  it('«sin sueño apuntado» dice desde qué hora', async () => {
    const prefs = JSON.stringify({ forgotten: true, noLogHours: 6, longSleepHours: null })
    await syncSleepReminders(store({ sleep_reminders: prefs }, [sleep('2026-11-08T12:00', 'siesta', '2026-11-08T13:05')]), child)
    expect(all()).toHaveLength(1)
    expect(all()[0]).toMatchObject({ id: 103, smallIcon: 'ic_stat_cuaderno', iconColor: NOTICE_COLOR.sueno })
    expect(String(all()[0].body)).toContain('desde las 13:05')
  })

  it('con un despertar abierto, «sin sueño apuntado» cuenta desde que se despertó (029)', async () => {
    const prefs = JSON.stringify({ forgotten: true, noLogHours: 6, longSleepHours: null })
    vi.setSystemTime(new Date('2026-11-08T07:05'))
    const night = sleep('2026-11-07T21:00', 'noche')
    ;(night.data as { wakes: unknown }).wakes = [{ start: new Date('2026-11-08T07:00').toISOString(), end: null }]
    await syncSleepReminders(store({ sleep_reminders: prefs }, [night]), child)
    expect(all().map((n) => n.id)).toEqual([103])
    expect(String(all()[0].body)).toContain('desde las 07:00')
  })

  it('los de alimentación llevan la «J.» y el salvia', async () => {
    const prefs = JSON.stringify({ followUp: true, followUpHour: 10, weekly: false, weekday: 6, weeklyHour: 10 })
    const pera = { id: 'f1', type: 'food_try', date: '2026-11-08', data: { foodName: 'Pera', reaction: null } } as unknown as Entry
    await syncFoodReminders(store({ food_reminders: prefs }, [pera]), child)
    expect(all()).toHaveLength(1)
    expect(all()[0]).toMatchObject({ smallIcon: 'ic_stat_cuaderno', iconColor: NOTICE_COLOR.avisos })
  })

  it('ningún texto de aviso dice «¡Atención» ni «pronto»', () => {
    for (const f of ['src/app/sleep/reminders.ts', 'src/app/food/foodReminders.ts', 'src/domain/reminders.ts']) {
      const src = readFileSync(f, 'utf8')
      expect(src, f).not.toMatch(/¡Atención/i)
      expect(src.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''), f).not.toMatch(/\bpronto\b/i)
    }
  })
})

// 2.6.0 (arreglos-260.md): con el permiso de avisos negado (`denied`), pedirlo de nuevo abre `GrantPermissionsActivity` encima de la
// app; al volver salta `resume`, que reprograma los avisos y lo pide otra vez: un bucle cada ~1,5 s que pausa la app y cortaba
// «Leer en voz alta» (`VoicePlugin.handleOnPause`). Solo se pide si Android aún lo puede preguntar.
describe('Permiso de avisos negado: no se vuelve a pedir', () => {
  const plan = [{ id: 1, title: 'Hoy: Revisión', body: 'A las 10:30', at: new Date('2026-11-09T08:30') }]

  it('con «denied» no se pide ni se programa nada, en ninguno de los tres módulos', async () => {
    perm.display = 'denied'
    await replaceRange(0, 100, plan)
    const prefs = JSON.stringify({ forgotten: true, noLogHours: null, longSleepHours: 3 })
    await syncSleepReminders(store({ sleep_reminders: prefs }, [sleep('2026-11-08T14:20', 'siesta')]), child)
    await syncFoodReminders(store({ food_reminders: JSON.stringify({ weekly: true, weekday: 6, weeklyHour: 10 }) }), child)
    expect(perm.asked).toBe(0)
    expect(all()).toHaveLength(0)
  })

  it('con «prompt» sí se pide una vez y se programa si lo conceden', async () => {
    perm.display = 'prompt'
    await replaceRange(0, 100, plan)
    expect(perm.asked).toBe(1)
    expect(all()).toHaveLength(1)
  })
})
