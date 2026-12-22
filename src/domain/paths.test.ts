import { describe, expect, it } from 'vitest'
import { ROUTES } from '../app/routes'
import { seedDemo } from '../app/demo/demoData'
import { vaccineUpcoming } from '../app/health/vaccinePlan'
import { memoryStore } from '../test/memoryStore'
import { ageAt } from './age'
import { plannedItems } from './calendar'
import { nextDaily } from './daily'
import { addMonths, today } from './dates'
import { matchPath, to, type Path } from './paths'
import { planCalendarReminders, planDoseReminders } from './reminders'
import { lastDate, stageSuggestions } from './suggestions'
import { appointmentItems, backupReminder, birthdayItems, foodItems, nextMonthly, procedureItems, visitFollowUps } from './upcoming'

const hasScreen = (path: string) => ROUTES.some((r) => matchPath(r.path, path))

describe('Rutas con tipos', () => {
  it('cada ruta de `to` tiene pantalla', () => {
    const samples = [to.entry('x'), to.edit('x'), to.create('note', { letter: true }), to.aid('x'), to.guide('x'), to.food('a b'), to.month(3), to.album('x'), to.albumIdea('x'), to.chapter(-1), to.camera({ dia: 3 }), to.sleep({ dia: '2027-01-01' }), to.calendar({ dia: '2027-01-10' }), to.camera({ mes: 2 }), to.photoChoice({ dia: 4 }), to.pediatrician(), to.pediatrician('v1'), ...Object.values(to).filter((v): v is Path => typeof v === 'string')]
    for (const path of samples) expect(hasScreen(path), path).toBe(true)
  })

  it('los parámetros se escriben como hasta ahora y se codifican', () => {
    expect(to.create('note', { letter: true })).toBe('/nuevo/note?letter=1')
    expect(to.create('monthly', { month: 3, date: '2027-01-26' })).toBe('/nuevo/monthly?month=3&date=2027-01-26')
    expect(to.create('health', { kind: 'revision', cita: true, date: '2027-01-26' })).toBe('/nuevo/health?kind=revision&cita=1&date=2027-01-26')
    expect(to.create('note', { letter: false, birthday: undefined })).toBe('/nuevo/note')
    expect(to.food('pera conferencia')).toBe('/alimento/pera%20conferencia')
    expect(to.sleep()).toBe('/sueno')
    expect(to.sleep({ vista: 'semana' })).toBe('/sueno?vista=semana')
    expect(to.calendar()).toBe('/calendario')
    expect(to.calendar({ dia: '2027-01-10' })).toBe('/calendario?dia=2027-01-10')
    // 006 P6: «Para el pediatra», sola o con su cita.
    expect(to.pediatrician()).toBe('/pediatra')
    expect(to.pediatrician('abc')).toBe('/pediatra?cita=abc')
    // ida y vuelta: un título con `&` y `#` llega entero a la pantalla
    expect(matchPath('/nuevo/:type', to.create('milestone', { suggestion: 'x', title: 'Sonríe & ríe #1' }))).toEqual({ type: 'milestone', suggestion: 'x', title: 'Sonríe & ríe #1' })
  })

  it('los alias viejos ya no existen', () => {
    for (const old of ['/noche', '/recuerdos/libros', '/recuerdos/libro', '/salud', '/salud/consultas']) expect(ROUTES.some((r) => r.path === old), old).toBe(false)
  })

  it('todo lo que el dominio ofrece abrir tiene pantalla, a 6, 460 y 1825 días', async () => {
    for (const ageDays of [6, 460, 1825]) {
      const store = await memoryStore()
      await seedDemo(store, { name: 'Prueba', ageDays })
      const child = (await store.list<'child'>({ types: ['child'] }))[0]
      const birth = child.data.birthDate
      const now = new Date()
      const day = today()
      const [monthlies, dailies, procs, tries, vaccines, visits, notes, interviews, meds, measures] = await Promise.all([
        store.list<'monthly'>({ types: ['monthly'] }),
        store.list<'daily'>({ types: ['daily'] }),
        store.list<'procedure'>({ types: ['procedure'] }),
        store.list<'food_try'>({ types: ['food_try'] }),
        store.list<'vaccine'>({ types: ['vaccine'] }),
        store.list<'health'>({ types: ['health'], topLevel: true }),
        store.list<'note'>({ types: ['note'] }),
        store.list<'interview'>({ types: ['interview'] }),
        store.list<'medication'>({ types: ['medication'] }),
        store.list<'measurement'>({ types: ['measurement'], to: day, limit: 1 }),
      ])
      const doses = meds.length ? await store.list<'dose'>({ types: ['dose'], parentIn: meds.map((m) => m.id) }) : []
      const items = [
        ...plannedItems(child.data, day, addMonths(day, 24), day, vaccines, procs),
        nextMonthly(birth, day, monthlies),
        nextDaily(birth, day, dailies),
        ...procedureItems(procs, day, child.data),
        ...foodItems(tries, day),
        ...vaccineUpcoming(child, day, vaccines),
        ...appointmentItems(visits, day, (v) => v.data.place, Infinity),
        ...visitFollowUps(visits, now),
        ...birthdayItems(birth, day, notes.filter((n) => n.data.letter), interviews),
        backupReminder(null, 10, now),
        backupReminder('2000-01-01T00:00:00Z', 10, now, true),
        ...stageSuggestions({ months: ageAt(birth, day).months, day, birthDate: birth, lastMeasurement: lastDate(measures), triedFoodIds: new Set(tries.map((t) => t.data.foodId)) }),
        ...planDoseReminders(meds, doses, now),
        ...planCalendarReminders({ child: child.data, visits, vaccines, procs, monthlies, dailies, placeOf: (v) => v.data.place, prefs: { appointments: true, daysBefore: 2, sameDay: true, vaccines: true, procedures: true, photos: true }, now }),
      ]
      const paths = items.flatMap((i) => (i ? [i.path] : []))
      expect(paths.length).toBeGreaterThan(0)
      for (const p of paths) expect(hasScreen(p), `${ageDays} días: ${p}`).toBe(true)
    }
  })
})
