import { describe, expect, it } from 'vitest'
import { captureRows, captureTiles, TILE_OF_TYPE, TILE_ORDER, type CaptureKind } from './capture'

const born = { born: true, sleepRunning: false }
const kindsOf = (groups: { kinds: CaptureKind[] }[]) => groups.flatMap((g) => g.kinds)

describe('Las losetas de «+»', () => {
  it('la foto siempre; con un mes de siestas el sueño sigue a la derecha', () =>
    expect(captureTiles({ sleep: 150, milestone: 2 }, born)).toEqual(['photo', 'milestone', 'sleep']))

  it('con un mes de siestas y alguna visita, el sueño también sigue a la derecha', () =>
    expect(captureTiles({ sleep: 69, visit: 1, measurement: 1 }, born)).toEqual(['photo', 'visit', 'sleep']))

  it('cuando lo más apuntado son medidas y visitas, las losetas cambian pero en orden fijo', () =>
    expect(captureTiles({ visit: 6, measurement: 5, sleep: 1 }, born)).toEqual(['photo', 'visit', 'measurement']))

  it('sin datos, las de siempre', () => {
    expect(captureTiles({}, born)).toEqual(['photo', 'milestone', 'sleep'])
    expect(captureTiles({}, { born: false, sleepRunning: false })).toEqual(['photo', 'milestone', 'letter'])
  })

  it('con el cronómetro en marcha, el sueño es loseta aunque no se apunte', () => {
    const tiles = captureTiles({ visit: 6, measurement: 5 }, { born: true, sleepRunning: true })
    expect(tiles).toContain('sleep')
    // Sale la menos apuntada de las dos, y el sueño va a la derecha, como siempre.
    expect(tiles).toEqual(['photo', 'visit', 'sleep'])
  })

  it('cuando el sueño se fue (a los 2 años, sin sueño en 40 días) y sin cuentas, el sueño no gana el desempate', () =>
    expect(captureTiles({}, { ...born, sleepAlive: false, ageMonths: 24 })).toEqual(['photo', 'milestone', 'food']))
  it('sin sueño vivo pero con alguno apuntado en el mes, entra por lo que se apunta', () =>
    expect(captureTiles({ sleep: 3, visit: 1 }, { ...born, sleepAlive: false, ageMonths: 24 })).toEqual(['photo', 'visit', 'sleep']))
  it('sin sueño vivo antes de los 5 meses, el desempate no saca el alimento', () =>
    expect(captureTiles({}, { ...born, sleepAlive: false, ageMonths: 3 })).toEqual(['photo', 'milestone', 'visit']))
  it('antes de nacer, ni sueño ni alimento aunque haya cuentas', () =>
    expect(captureTiles({ sleep: 3, food: 2 }, { born: false, sleepRunning: false })).toEqual(['photo', 'milestone', 'letter']))

  it('cada tipo cuenta para su loseta', () => {
    expect(TILE_OF_TYPE).toEqual({ note: 'photo', milestone: 'milestone', sleep: 'sleep', food_try: 'food', health: 'visit', measurement: 'measurement' })
    // Se pintan con la foto a la izquierda y el sueño a la derecha, donde el dedo lo busca desde octubre.
    expect(TILE_ORDER[0]).toBe('photo')
    expect(TILE_ORDER.at(-1)).toBe('sleep')
  })
})

describe('Las filas de «+»', () => {
  it('a los 2 meses no hay fila de alimento; a los 5 sí', () => {
    expect(kindsOf(captureRows(2, true, ['photo', 'milestone', 'sleep']))).not.toContain('food')
    expect(kindsOf(captureRows(5, true, ['photo', 'milestone', 'sleep']))).toContain('food')
  })

  it('toda acción posible para su etapa está en una loseta o en una fila, y ninguna en las dos', () => {
    for (const tiles of [['photo', 'milestone', 'sleep'], ['photo', 'visit', 'measurement'], ['photo', 'sleep', 'food']] as const) {
      const rows = kindsOf(captureRows(20, true, [...tiles]))
      const all = new Set([...tiles, ...rows])
      for (const k of ['milestone', 'sleep', 'food', 'visit', 'measurement', 'appointment', 'medication', 'vaccine', 'fact', 'monthly', 'letter', 'voice', 'document', 'procedure', 'past-sleep', 'word']) expect(all.has(k as CaptureKind), k).toBe(true)
      expect(rows.filter((k) => (tiles as readonly string[]).includes(k))).toEqual([])
    }
  })

  it('a los 3 años ya no hay foto del mes', () => {
    expect(kindsOf(captureRows(36, true, ['photo', 'milestone', 'sleep']))).toContain('monthly')
    expect(kindsOf(captureRows(37, true, ['photo', 'milestone', 'sleep']))).not.toContain('monthly')
  })

  it('antes de nacer: sin el día a día ni su voz, y la carta, que es loseta, no se repite', () => {
    const groups = captureRows(0, false, ['photo', 'milestone', 'letter'])
    expect(groups.map((g) => g.label)).toEqual(['Salud y crecimiento', 'Recuerdos y papeles'])
    const rows = kindsOf(groups)
    for (const k of ['sleep', 'past-sleep', 'food', 'voice', 'letter', 'milestone']) expect(rows, k).not.toContain(k)
    expect(rows).toContain('monthly')
  })

  it('los grupos, en su orden y con sus filas en el suyo', () =>
    expect(captureRows(20, true, ['photo', 'visit', 'measurement'])).toEqual([
      { label: 'Salud y crecimiento', kinds: ['appointment', 'medication', 'vaccine', 'fact'] },
      { label: 'Día a día', kinds: ['food', 'sleep', 'past-sleep'] },
      { label: 'Recuerdos y papeles', kinds: ['milestone', 'monthly', 'letter', 'voice', 'word', 'document', 'procedure'] },
    ]))

  it('«Palabra nueva» desde los 9 meses, y nunca antes de nacer', () => {
    expect(kindsOf(captureRows(8, true, ['photo', 'milestone', 'sleep']))).not.toContain('word')
    expect(kindsOf(captureRows(9, true, ['photo', 'milestone', 'sleep']))).toContain('word')
    expect(kindsOf(captureRows(0, false, ['photo', 'milestone', 'letter']))).not.toContain('word')
  })
})
