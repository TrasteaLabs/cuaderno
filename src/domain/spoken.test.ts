import { beforeAll, describe, expect, it } from 'vitest'
import { CUSTOM_FOOD, PROPOSAL_NOW, testNotebook, type TestNotebook } from '../assistant/testNotebook'
import { memoryStore } from '../test/memoryStore'
import { CATALOG, customFoods } from './food'
import { specOf } from './types/registry'
import type { Entry } from './types'
import { buildProposal, type ProposalContext, type ProposalRow, type SpokenItem } from './spoken'

/**
 * 006 P1 (H2, H3, H4, H8): lo dicho (`SpokenItem[]`) → la propuesta de registros, con todo puesto por la app y lo que no
 * cuadra marcado y desmarcado. Sobre el cuaderno de prueba de Vera, el jueves 12 nov 2026 a las 17:30 (la siesta de
 * 14:05 a 15:10 ya apuntada, el alimento propio).
 */

let nb: TestNotebook
let base: ProposalContext

beforeAll(async () => {
  nb = await testNotebook(await memoryStore())
  const foods = await nb.store.list<'food'>({ types: ['food'] })
  base = {
    now: PROPOSAL_NOW,
    child: nb.child,
    foods: [...CATALOG, ...customFoods(foods)],
    sleeps: await nb.store.list<'sleep'>({ types: ['sleep'] }),
    words: [],
    runningSleep: false,
  }
})

const propose = (items: SpokenItem[], over: Partial<ProposalContext> = {}) => buildProposal(items, { ...base, ...over })
const only = (items: SpokenItem[], over: Partial<ProposalContext> = {}) => {
  const p = propose(items, over)
  expect(p.rows).toHaveLength(1)
  return p.rows[0]
}
/** Lo que guardaría su formulario: la misma `validate` que el de su tipo. */
const validates = (r: ProposalRow) => specOf(r.type).validate?.(r.draft as never) ?? null

const word = (w: string, date = '2026-10-20'): Entry<'word'> => ({
  id: `w-${w}`,
  type: 'word',
  childId: 'x',
  parentId: null,
  date,
  time: null,
  data: { word: w },
  createdAt: '2026-10-20T10:00:00.000Z',
  updatedAt: '2026-10-20T10:00:00.000Z',
  deletedAt: null,
} as unknown as Entry<'word'>)

describe('lo que se apunta (H2, H3)', () => {
  it('la frase de la maqueta: siesta de 15:00 a 17:00, plátano a las 17:30 sin hora dicha, peso 8,30 kg', () => {
    const p = propose([
      { kind: 'sleep', start: { time: '3:00' }, end: { time: '5:00' } },
      { kind: 'food', name: 'plátano' },
      { kind: 'measurement', weight: { value: 8.3, unit: 'kg' } },
    ], { sleeps: [] }) // sin la siesta de 14:05, que se solaparía (ese es el caso de los avisos)
    expect(p.redirects).toEqual([])
    expect(p.rows.map((r) => r.type)).toEqual(['sleep', 'food_try', 'measurement'])
    const [sleep, food, weight] = p.rows
    expect(sleep).toMatchObject({ title: 'Siesta · 2 h', line: 'Hoy, jue 12 nov · de 15:00 a 17:00', checked: true })
    expect(sleep.problem).toBeUndefined()
    expect(sleep.note).toBeUndefined()
    expect(food).toMatchObject({ title: 'Plátano', line: 'Hoy, jue 12 nov · 17:30', checked: true, note: 'No habéis dicho la hora: pongo la de ahora.' })
    expect(food.draft.data).toMatchObject({ foodId: 'platano', foodName: 'Plátano', reaction: null })
    expect(weight).toMatchObject({ title: 'Peso · 8,30 kg', line: 'Hoy, jue 12 nov · 17:30', checked: true })
    expect(weight.draft.measurement).toEqual({ weight: '8,3', length: '', head: '' })
    for (const r of p.rows) expect(validates(r), r.title).toBeNull()
    expect(new Set(p.rows.map((r) => r.key)).size).toBe(3)
  })

  it('cada tipo da el borrador de su formulario, que pasa su validate', () => {
    const p = propose([
      { kind: 'sleep', start: { day: 'last_night', time: '9:00' }, end: { day: 'last_night', time: '7:00' } },
      { kind: 'food', name: 'calabacín', reaction: 'some', liked: 1, at: { part: 'noon', time: '1:30' } },
      { kind: 'food', name: CUSTOM_FOOD.toLowerCase(), reaction: 'none' },
      { kind: 'measurement', at: { day: 'yesterday', part: 'morning', time: '10:00' }, weight: { value: 8300, unit: 'g' }, length: { value: 700, unit: 'mm' }, head: { value: 43.5 } },
      { kind: 'word', word: 'aba', means: 'agua' },
      { kind: 'milestone', title: 'Se sienta sin apoyo', text: 'Sin apoyarse, un buen rato.' },
      { kind: 'note', text: 'Hoy ha visto a sus primos.' },
    ])
    expect(p.redirects).toEqual([])
    expect(p.rows.map((r) => r.type)).toEqual(['sleep', 'food_try', 'food_try', 'measurement', 'word', 'milestone', 'note'])
    for (const r of p.rows) {
      expect(r.problem, r.title).toBeUndefined()
      expect(r.checked).toBe(true)
      expect(validates(r), r.title).toBeNull()
    }
    const [night, zucchini, custom, measure, w, milestone, note] = p.rows
    expect(night).toMatchObject({ title: 'Noche · 10 h', line: 'Ayer, mié 11 nov · de 21:00 a 07:00' })
    expect(night.draft).toMatchObject({ type: 'sleep', date: '2026-11-11', time: '21:00' })
    expect(zucchini.draft).toMatchObject({ date: '2026-11-12', time: '13:30', data: { foodId: 'calabacin', foodName: 'Calabacín', reaction: 'algo', liked: 1 } })
    expect(custom.draft.data).toMatchObject({ foodId: nb.ids.customFood, foodName: CUSTOM_FOOD, reaction: 'ninguna' })
    // Lo que dijeron de cómo le sentó y de si le gustó sale en la línea, con las palabras de su formulario (006 P3, H22a 4).
    expect(zucchini.line).toBe('Hoy, jue 12 nov · 13:30 · Notamos algo · Le gustó')
    expect(custom.line).toMatch(/ · Sin reacción$/)
    expect(measure).toMatchObject({ title: 'Peso 8,30 kg · Longitud 70 cm · Cabeza 43,5 cm', line: 'Ayer, mié 11 nov · 10:00' })
    expect(measure.draft).toMatchObject({ date: '2026-11-11', time: '10:00', measurement: { weight: '8,3', length: '70', head: '43,5' } })
    expect(w).toMatchObject({ title: 'Palabra · «agua»', line: 'Hoy, jue 12 nov · la dice «aba»' })
    expect(w.draft).toMatchObject({ type: 'word', date: '2026-11-12', time: '', data: { word: 'aba', means: 'agua' } })
    expect(w.note).toBeUndefined()
    expect(milestone).toMatchObject({ title: 'Hito · Se sienta sin apoyo' })
    expect(milestone.draft.data).toMatchObject({ title: 'Se sienta sin apoyo', text: 'Sin apoyarse, un buen rato.', files: [] })
    expect(note).toMatchObject({ title: 'Momento · Hoy ha visto a sus primos.' })
    expect(note.draft.data).toMatchObject({ text: 'Hoy ha visto a sus primos.', files: [] })
  })

  it('desliz 1 de H22a: la app obedece la parte del día que le den; sin ella, «a las tres» a las 17:30 es la tarde (006 P3)', () => {
    // Lo que hizo Claude: `early_morning` sin que nadie dijera «de madrugada». La app lo lleva a la madrugada…
    const invented = only([{ kind: 'sleep', start: { time: '3:00', part: 'early_morning' }, end: { time: '5:00', part: 'early_morning' } }])
    expect(invented.line).toBe('Hoy, jue 12 nov · de 03:00 a 05:00')
    // …y sin ella, la regla de las horas da la tarde. Por eso las instrucciones y la descripción piden no deducirla.
    const said = propose([{ kind: 'sleep', start: { time: '3:00' }, end: { time: '5:00' } }], { sleeps: [] }).rows[0]
    expect(said.line).toBe('Hoy, jue 12 nov · de 15:00 a 17:00')
  })

  it('«de 23:00 a 6:30»: la noche cae en el día en que se durmió', () => {
    const r = only([{ kind: 'sleep', start: { time: '23:00' }, end: { time: '6:30' } }])
    expect(r.draft).toMatchObject({ date: '2026-11-11', time: '23:00' })
    expect(r).toMatchObject({ title: 'Noche · 7 h 30 min', line: 'Ayer, mié 11 nov · de 23:00 a 06:30', checked: true })
  })

  it('una hora puesta por la app que no es la de ahora lo dice', () => {
    const r = only([{ kind: 'food', name: 'pan', at: { day: 'yesterday', part: 'afternoon' } }])
    expect(r.note).toBe('No habéis dicho la hora: pongo las 17:00.')
    expect(r.checked).toBe(true)
  })

  it('un alimento con alérgeno lo dice en la línea, como el formulario, sin consejo', () => {
    const r = only([{ kind: 'food', name: 'pan', at: { time: '1:00' } }])
    expect(r.draft.data).toMatchObject({ foodId: 'pan', foodName: 'Pan' })
    expect(r.line).toBe('Hoy, jue 12 nov · 13:00 · Alérgeno')
    expect(r.checked).toBe(true)
  })
})

describe('las medidas con una sola cifra: la unidad la pone la app', () => {
  it('«pesa 6,3» → 6,3 kg', () => {
    const r = only([{ kind: 'measurement', weight: { value: 6.3 } }])
    expect(r.title).toBe('Peso · 6,30 kg')
    expect(r.draft.measurement?.weight).toBe('6,3')
    expect(r.problem).toBeUndefined()
  })

  it('«pesa 6300» → 6,3 kg', () => {
    const r = only([{ kind: 'measurement', weight: { value: 6300 } }])
    expect(r.title).toBe('Peso · 6,30 kg')
    expect(r.draft.measurement?.weight).toBe('6,3')
    expect(validates(r)).toBeNull()
  })

  it('«pesa 63» queda fuera de lo que admite el peso', () => {
    const r = only([{ kind: 'measurement', weight: { value: 63 } }])
    expect(r.problem).toEqual({ code: 'out_of_range', text: 'Fuera de lo que admite el peso (de 0,3 a 40 kg).' })
    expect(r.checked).toBe(false)
  })

  it('una longitud imposible, también', () => {
    const r = only([{ kind: 'measurement', length: { value: 7 } }])
    expect(r.problem?.code).toBe('out_of_range')
    expect(r.checked).toBe(false)
  })
})

describe('lo que no cuadra no pasa calladamente (H4): la fila con su motivo y desmarcada', () => {
  const flagged = (r: ProposalRow, code: string) => {
    expect(r.problem?.code).toBe(code)
    expect(r.problem?.text).toBeTruthy()
    expect(r.checked).toBe(false)
  }

  it('fin antes que inicio', () => {
    flagged(only([{ kind: 'sleep', start: { day: 'today', time: '16:00' }, end: { day: 'today', time: '15:30' } }]), 'end_before_start')
  })

  it('más de 16 h seguidas (el límite de su formulario)', () => {
    const r = only([{ kind: 'sleep', start: { day: 'yesterday', time: '8:00', part: 'morning' }, end: { day: 'today', time: '7:00', part: 'morning' } }])
    flagged(r, 'too_long')
    expect(r.problem?.text).toBe('Más de 16 horas seguidas: revisad las horas')
  })

  it('se solapa con la siesta de 14:05 a 15:10, ya apuntada', () => {
    const r = only([{ kind: 'sleep', start: { time: '3:00' }, end: { time: '5:00' } }], { sleeps: [] })
    expect(r.problem).toBeUndefined()
    const s = only([{ kind: 'sleep', start: { time: '2:00' }, end: { time: '4:00' } }])
    flagged(s, 'overlap')
    expect(s.problem?.text).toBe('Se solapa con la siesta de 14:05 a 15:10, ya apuntada.')
  })

  it('una hora que aún no ha llegado', () => {
    flagged(only([{ kind: 'food', name: 'pan', at: { day: 'today', time: '23:00' } }]), 'future')
  })

  it('antes de nacer', () => {
    flagged(only([{ kind: 'note', text: 'La ecografía', at: { day: { date: '2026-02-20' } } }]), 'before_birth')
  })

  it('un alimento que no está («pitaya»): elegirlo o crearlo en su formulario, nunca se crea solo', () => {
    const r = only([{ kind: 'food', name: 'pitaya' }])
    flagged(r, 'unknown_food')
    expect(r.problem).toEqual({ code: 'unknown_food', text: '«Pitaya» no está en el catálogo ni entre los vuestros.', fix: 'pick_food' })
    expect(r.title).toBe('Pitaya')
    expect(r.draft.data).toMatchObject({ foodId: '', foodName: '' })
  })

  it('un alimento que casa con varios («huevo»)', () => {
    const r = only([{ kind: 'food', name: 'huevo' }])
    flagged(r, 'ambiguous_food')
    expect(r.problem?.fix).toBe('pick_food')
    expect(r.problem?.text).toMatch(/Huevo de codorniz/)
    expect(r.problem?.text).toMatch(/Huevo de gallina/)
  })

  it('una palabra que ya está (D75)', () => {
    const r = only([{ kind: 'word', word: 'Agua' }], { words: [word('agua')] })
    flagged(r, 'repeated_word')
    expect(r.problem?.text.replace(/\s/g, ' ')).toBe('«agua» ya está, del 20 oct.') // la fecha va sin partir (espacio duro), como en su formulario
  })

  it('lo que no pasa la validate de su formulario (un hito sin título)', () => {
    flagged(only([{ kind: 'milestone', title: '  ' }]), 'invalid')
  })

  it('las filas sin problema van marcadas y su borrador pasa la validate; las demás no se tocan', () => {
    const p = propose([
      { kind: 'food', name: 'pitaya' },
      { kind: 'food', name: 'plátano', at: { time: '4:00' } },
      { kind: 'measurement', weight: { value: 63 } },
    ])
    expect(p.rows.map((r) => r.checked)).toEqual([false, true, false])
    expect(validates(p.rows[1])).toBeNull()
  })
})

describe('lo repetido o corregido: una fila con lo último', () => {
  it('el mismo alimento dicho dos veces', () => {
    const r = only([
      { kind: 'food', name: 'plátano', reaction: 'none' },
      { kind: 'food', name: 'Platano', reaction: 'some', liked: -1 },
    ])
    expect(r.draft.data).toMatchObject({ foodId: 'platano', reaction: 'algo', liked: -1 })
  })

  it('el mismo sueño con otra hora de despertar', () => {
    const r = only([
      { kind: 'sleep', start: { time: '3:00' }, end: { time: '5:00' } },
      { kind: 'sleep', start: { time: '15:00' }, end: { time: '5:30' } },
    ], { sleeps: [] })
    expect(r.line).toBe('Hoy, jue 12 nov · de 15:00 a 17:30')
  })

  it('la misma palabra, y la medida del mismo día con lo último de cada cifra', () => {
    const p = propose([
      { kind: 'word', word: 'agua' },
      { kind: 'measurement', weight: { value: 8.1 }, length: { value: 70 } },
      { kind: 'word', word: 'Agua', means: 'agua' },
      { kind: 'measurement', weight: { value: 8.3 } },
    ])
    expect(p.rows.map((r) => r.type)).toEqual(['word', 'measurement'])
    expect(p.rows[1].draft.measurement).toEqual({ weight: '8,3', length: '70', head: '' })
  })
})

describe('lo que no se apunta hablando (H2, H8)', () => {
  const OTHERS: { what: SpokenItem & { kind: 'other' }; path: string }[] = [
    { what: { kind: 'other', what: 'vaccine', said: 'le han puesto la vacuna de los 9 meses' }, path: '/vacunas' },
    { what: { kind: 'other', what: 'visit', said: 'hemos ido al pediatra' }, path: '/nuevo/health' },
    { what: { kind: 'other', what: 'appointment', said: 'tiene revisión el día 3' }, path: '/nuevo/health' },
    { what: { kind: 'other', what: 'medication', said: 'le han mandado ibuprofeno' }, path: '/medicacion' },
    { what: { kind: 'other', what: 'dose', said: 'le he dado el apiretal' }, path: '/medicacion' },
    { what: { kind: 'other', what: 'allergy', said: 'es alérgica al huevo' }, path: '/ficha' },
    { what: { kind: 'other', what: 'paper', said: 'ha llegado la tarjeta sanitaria' }, path: '/papeles' },
    { what: { kind: 'other', what: 'procedure', said: 'hemos pedido la ayuda' }, path: '/papeles' },
    { what: { kind: 'other', what: 'unknown', said: 'qué día más largo' }, path: '/' },
  ]
  for (const o of OTHERS) {
    it(`${o.what.what} («${o.what.said}») → ${o.path}, sin fila`, () => {
      const p = propose([o.what])
      expect(p.rows).toEqual([])
      expect(p.redirects).toHaveLength(1)
      expect(p.redirects[0]).toMatchObject({ what: o.what.what, path: o.path })
      expect(p.redirects[0].text).toMatch(/no se apunta hablando|no es algo que se apunte/)
    })
  }

  it('«se ha dormido» (sin fin), sin sueño en curso: a Hoy, no crea un sueño', () => {
    const p = propose([{ kind: 'sleep', start: { time: '5:15' } }])
    expect(p.rows).toEqual([])
    expect(p.redirects).toEqual([{ what: 'sleep_start', text: expect.stringMatching(/Hoy/), path: '/' }])
  })

  it('«se ha despertado» (sin inicio), con un sueño en curso: no lo cierra, lleva a Hoy y lo dice', () => {
    const running = { ...base.sleeps[0], id: 'running', data: { ...base.sleeps[0].data, start: new Date('2026-11-12T16:40:00').toISOString(), end: null } } as Entry<'sleep'>
    const p = propose([{ kind: 'sleep', end: { time: '5:20' } }], { sleeps: [...base.sleeps, running], runningSleep: true })
    expect(p.rows).toEqual([])
    expect(p.redirects).toEqual([{ what: 'sleep_end', text: 'Vera duerme desde las 16:40. Lo que está en curso no se cambia hablando: se para en Hoy.', path: '/' }])
  })

  it('«se ha dormido», con un sueño en curso: el mismo aviso', () => {
    const running = { ...base.sleeps[0], id: 'running', data: { ...base.sleeps[0].data, start: new Date('2026-11-12T16:40:00').toISOString(), end: null } } as Entry<'sleep'>
    const p = propose([{ kind: 'sleep', start: {} }], { sleeps: [...base.sleeps, running], runningSleep: true })
    expect(p.redirects).toEqual([{ what: 'sleep_start', text: 'Vera duerme desde las 16:40. Lo que está en curso no se cambia hablando: se para en Hoy.', path: '/' }])
  })

  it('lo que se apunta y lo que no, juntos', () => {
    const p = propose([{ kind: 'other', what: 'vaccine', said: 'la vacuna' }, { kind: 'word', word: 'agua' }])
    expect(p.rows.map((r) => r.type)).toEqual(['word'])
    expect(p.redirects.map((r) => r.what)).toEqual(['vaccine'])
  })
})

describe('antes de nacer (`born: false`)', () => {
  it('ninguna fila: todo a lo que no se apunta', async () => {
    const unborn = await testNotebook(await memoryStore(), { born: false })
    const p = propose(
      [
        { kind: 'note', text: 'Se mueve mucho' },
        { kind: 'measurement', weight: { value: 3.1 } },
        { kind: 'other', what: 'appointment', said: 'la ecografía del jueves' },
      ],
      { child: unborn.child, sleeps: [], words: [] },
    )
    expect(p.rows).toEqual([])
    expect(p.redirects.map((r) => r.what)).toEqual(['unknown', 'appointment'])
    expect(p.redirects[0].text).toMatch(/aún no ha nacido/)
  })
})

describe('de la revisión de P1: lo que podía salir mal en silencio', () => {
  it('«ayer a las diez» (sin mañana ni tarde): las 22:00, como manda el plan, pero la fila lo dice', () => {
    const r = only([{ kind: 'food', name: 'pan', at: { day: 'yesterday', time: '10:00' } }])
    expect(r.line).toBe('Ayer, mié 11 nov · 22:00 · Alérgeno')
    expect(r.note).toBe('No habéis dicho si era de la mañana o de la tarde: pongo las 22:00. Revisadla.')
  })

  it('«ayer de diez a doce»: la noche sale con la misma nota', () => {
    const r = only([{ kind: 'sleep', start: { day: 'yesterday', time: '10:00' }, end: { time: '12:00' } }])
    expect(r.note).toBe('No habéis dicho si era de la mañana o de la tarde: pongo las 22:00. Revisadla.')
  })

  it('con la parte del día dicha, sin nota', () => {
    expect(only([{ kind: 'food', name: 'pan', at: { day: 'yesterday', part: 'morning', time: '10:00' } }]).note).toBeUndefined()
  })

  it('el mismo alimento a dos horas distintas son dos tomas; a la misma hora, una', () => {
    expect(propose([{ kind: 'food', name: 'plátano', at: { time: '10:00' } }, { kind: 'food', name: 'plátano', at: { time: '4:00' } }]).rows).toHaveLength(2)
    expect(propose([{ kind: 'food', name: 'plátano', at: { time: '4:00' } }, { kind: 'food', name: 'Plátano', at: { time: '16:00' }, reaction: 'none' }]).rows).toHaveLength(1)
  })

  it('dos sueños dichos a la vez que se pisan: el segundo, con su aviso y desmarcado', () => {
    const p = propose([
      { kind: 'sleep', start: { time: '9:00' }, end: { time: '10:30' } },
      { kind: 'sleep', start: { time: '10:00' }, end: { time: '11:00' } },
    ])
    expect(p.rows.map((r) => r.checked)).toEqual([true, false])
    expect(p.rows[1].problem).toEqual({ code: 'overlap', text: 'Se solapa con otro sueño de esta misma lista: revisad las horas.' })
  })

  it('un alimento sin nombre no sale con un título vacío', () => {
    const r = only([{ kind: 'food', name: '  ' }])
    expect(r.title).toBe('Alimento')
    expect(r.problem).toEqual({ code: 'unknown_food', text: 'No habéis dicho qué alimento.', fix: 'pick_food' })
    expect(r.checked).toBe(false)
  })
})

describe('030: lo que salía mal sin decirlo', () => {
  it('«por la noche, de once a siete»: el día y la parte valen para el inicio, y el fin es la mañana siguiente', () => {
    const r = only([{ kind: 'sleep', start: { day: 'yesterday', part: 'night', time: '11:00' }, end: { day: 'yesterday', part: 'night', time: '7:00' } }])
    expect(r.title).toBe('Noche · 8 h')
    expect(r.problem).toBeUndefined()
    expect(only([{ kind: 'sleep', start: { day: 'yesterday', part: 'afternoon', time: '4:00' }, end: { day: 'yesterday', part: 'afternoon', time: '7:00' } }]).title).toBe('Siesta · 3 h')
    expect(only([{ kind: 'sleep', start: { day: 'yesterday', part: 'morning', time: '11:30' }, end: { day: 'yesterday', part: 'morning', time: '1:00' } }]).title).toBe('Siesta · 1 h 30 min')
  })

  it('el mismo alimento por la mañana y por la tarde, o ayer y hoy, son dos', () => {
    expect(propose([{ kind: 'food', name: 'plátano', at: { part: 'morning' } }, { kind: 'food', name: 'plátano', at: { part: 'afternoon' } }]).rows).toHaveLength(2)
    expect(propose([{ kind: 'food', name: 'plátano', at: { day: 'yesterday' } }, { kind: 'food', name: 'plátano' }]).rows).toHaveLength(2)
  })

  it('«anoche» sin hora es la noche de ayer, no la hora de ahora', () => {
    expect(only([{ kind: 'food', name: 'calabacín', at: { day: 'last_night' } }]).line).toContain('Ayer, mié 11 nov · 22:00')
  })

  it.each([['fresas', 'Fresa'], ['nueces', 'Nuez'], ['uvas', 'Uva'], ['gambas', 'Gamba']])('«%s» encuentra el del catálogo, que va en singular', (said, title) => {
    const r = only([{ kind: 'food', name: said }])
    expect(r.title.startsWith(title) || r.problem?.code === 'ambiguous_food').toBe(true)
    expect(r.problem?.code).not.toBe('unknown_food')
  })

  it('el peso se enseña con los gramos que se han dicho', () => {
    expect(only([{ kind: 'measurement', weight: { value: 3255, unit: 'g' } }]).title).toContain('3,255 kg')
  })

  it('la noche que empieza antes de las siete se titula como la leerá el Diario', () => {
    expect(only([{ kind: 'sleep', start: { day: 'yesterday', time: '18:30' }, end: { day: 'today', time: '6:30' } }]).title).toBe('Noche · 12 h')
  })
})
