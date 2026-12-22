import { describe, expect, it } from 'vitest'
import { assess, curve, DAYS_PER_MONTH, formatPercentile, growthSpan, lmsAt, percentileFromZ, valueAtZ, whoSource, zScore } from './growth'

// Valores publicados por la OMS (tablas de percentiles de niñas), verificados en docs/investigacion/who-crecimiento.md
describe('curvas OMS (niñas)', () => {
  it('la mediana al nacer es la publicada', () => {
    expect(lmsAt('weight', 0, 'f')?.M).toBeCloseTo(3.2322, 4)
    expect(lmsAt('length', 0, 'f')?.M).toBeCloseTo(49.1477, 4)
    expect(lmsAt('head', 0, 'f')?.M).toBeCloseTo(33.8787, 4)
  })

  it('reproduce P3 y P97 publicados', () => {
    // Peso al nacer: P3 2,4 kg · P97 4,2 kg
    expect(valueAtZ(lmsAt('weight', 0, 'f')!, -1.880794)).toBeCloseTo(2.4, 1)
    expect(valueAtZ(lmsAt('weight', 0, 'f')!, 1.880794)).toBeCloseTo(4.2, 1)
    // Longitud a los 12 meses: P3 69,2 · P97 78,9
    const days12 = 12 * DAYS_PER_MONTH
    expect(valueAtZ(lmsAt('length', days12, 'f')!, -1.880794)).toBeCloseTo(69.2, 1)
    expect(valueAtZ(lmsAt('length', days12, 'f')!, 1.880794)).toBeCloseTo(78.9, 1)
    // Perímetro craneal a los 24 meses: P3 44,6 · P97 49,8
    const days24 = 24 * DAYS_PER_MONTH
    expect(valueAtZ(lmsAt('head', days24, 'f')!, -1.880794)).toBeCloseTo(44.6, 1)
    expect(valueAtZ(lmsAt('head', days24, 'f')!, 1.880794)).toBeCloseTo(49.8, 1)
  })

  it('la mediana da z = 0 y percentil 50', () => {
    const lms = lmsAt('weight', 180, 'f')!
    const z = zScore('weight', 180, lms.M, 'f')!
    expect(z).toBeCloseTo(0, 6)
    expect(percentileFromZ(z)).toBeCloseTo(50, 3)
  })

  it('z y valor son inversos dentro de ±3', () => {
    for (const ind of ['weight', 'length', 'head', 'bmi'] as const) {
      for (const days of [3, 40, 91, 200, 700, 1500]) {
        const lms = lmsAt(ind, days, 'f')!
        for (const z of [-2.5, -1, 0.3, 2.2]) {
          expect(zScore(ind, days, valueAtZ(lms, z), 'f')).toBeCloseTo(z, 5)
        }
      }
    }
  })

  it('aplica la corrección de colas en peso más allá de +3', () => {
    const lms = lmsAt('weight', 365, 'f')!
    const sd3 = valueAtZ(lms, 3)
    const sd2 = valueAtZ(lms, 2)
    expect(zScore('weight', 365, sd3 + (sd3 - sd2), 'f')).toBeCloseTo(4, 6)
  })

  it('fuera de rango no inventa nada', () => {
    expect(lmsAt('weight', -1, 'f')).toBeNull()
    expect(lmsAt('weight', 61 * DAYS_PER_MONTH, 'f')).toBeNull()
    expect(zScore('weight', 100, 0, 'f')).toBeNull()
  })

  it('percentiles con la normal estándar', () => {
    expect(percentileFromZ(-1.880794)).toBeCloseTo(3, 2)
    expect(percentileFromZ(1.036433)).toBeCloseTo(85, 2)
  })
})

// Filas de las tablas diarias de la OMS (paquete `anthro`, docs/investigacion/raw-who/anthro-github), copiadas tal cual. Son
// días que el contenido no guarda (028) o los del salto de los 24 meses: comprueban la interpolación, no la copia.
describe('día a día, como la tabla diaria de la OMS (028)', () => {
  const cases: ['f' | 'm', Parameters<typeof lmsAt>[0], number, [number, number, number]][] = [
    ['f', 'weight', 2, [0.3101, 3.2104, 0.14637]], // en los primeros días se pierde peso: la semana no va en línea recta
    ['f', 'weight', 107, [0.0158, 6.1582, 0.12493]],
    ['f', 'length', 715, [1, 85.9621, 0.03722]],
    ['f', 'length', 730, [1, 86.4008, 0.03733]], // el último día tumbada
    ['f', 'length', 731, [1, 85.7299, 0.03764]], // el primero de pie, 0,7 cm menos
    ['f', 'head', 106, [1, 40.063, 0.03129]],
    ['f', 'weight', 1460, [-0.3361, 16.0638, 0.13882]],
    ['m', 'bmi', 107, [-0.0365, 17.0544, 0.08429]],
    ['m', 'bmi', 730, [-0.6473, 15.7356, 0.07771]],
    ['m', 'bmi', 731, [-0.6187, 16.0189, 0.07785]],
  ]
  for (const [sex, ind, day, [L, M, S]] of cases) {
    it(`${ind} ${sex} el día ${day}`, () => {
      const published = { L, M, S }
      for (const z of [-1.880794, -0.5, 0, 1.036433, 1.880794]) {
        // Quien mide justo ese percentil en la tabla de la OMS sale con ese percentil en la app, a menos de una décima.
        const p = percentileFromZ(zScore(ind, day, valueAtZ(published, z), sex)!)
        expect(Math.abs(p - percentileFromZ(z))).toBeLessThan(0.1)
      }
    })
  }

  it('llega al último día de los 60 meses y no más', () => {
    expect(lmsAt('weight', 1826, 'f')).not.toBeNull()
    expect(lmsAt('weight', 1827, 'f')).toBeNull()
  })
})

it('el percentil se escribe siempre con P mayúscula', () => {
  expect([0.4, 45.2, 99.7].map(formatPercentile)).toEqual(['<P1', 'P45', '>P99'])
})

// Valores publicados por la OMS en sus tablas de PERCENTILES de niños (tab_*_boys_p_*.xlsx, 1 decimal), distintos de las
// LMS de las tablas de z con las que se escribió who-boys.json (016; cómo, en docs/investigacion/who-crecimiento.md).
describe('curvas OMS (niños, 016)', () => {
  const M = (months: number) => months * DAYS_PER_MONTH
  const p = (ind: Parameters<typeof lmsAt>[0], days: number, z: number) => valueAtZ(lmsAt(ind, days, 'm')!, z)
  const P3 = -1.880794
  const P15 = -1.036433
  const P97 = 1.880794

  it('las medianas al nacer son las de los niños, no las de las niñas', () => {
    expect(lmsAt('weight', 0, 'm')?.M).toBeCloseTo(3.3464, 4)
    expect(lmsAt('length', 0, 'm')?.M).toBeCloseTo(49.8842, 4)
    expect(lmsAt('head', 0, 'm')?.M).toBeCloseTo(34.4618, 4)
    expect(lmsAt('weight', 0, 'm')!.M).not.toBeCloseTo(lmsAt('weight', 0, 'f')!.M, 2)
  })

  it('reproduce P3, P15, P50 y P97 publicados a varias edades', () => {
    const cases: [Parameters<typeof lmsAt>[0], number, [number, number, number, number]][] = [
      ['weight', 0, [2.5, 2.9, 3.3, 4.3]],
      ['weight', 4 * 7, [3.4, 3.8, 4.4, 5.6]], // semana 4 (tabla semanal)
      ['weight', M(6), [6.4, 7.1, 7.9, 9.7]],
      ['weight', M(36), [11.4, 12.7, 14.3, 18.0]],
      ['length', M(12), [71.3, 73.3, 75.7, 80.2]],
      ['length', M(48), [95.4, 99.0, 103.3, 111.2]], // talla de pie
      ['head', M(24), [45.7, 46.8, 48.3, 50.8]],
      ['bmi', M(36), [13.5, 14.4, 15.6, 18.2]],
    ]
    for (const [ind, days, [p3, p15, p50, p97]] of cases) {
      expect(p(ind, days, P3), `${ind} ${days} P3`).toBeCloseTo(p3, 1)
      expect(p(ind, days, P15), `${ind} ${days} P15`).toBeCloseTo(p15, 1)
      expect(p(ind, days, 0), `${ind} ${days} P50`).toBeCloseTo(p50, 1)
      expect(p(ind, days, P97), `${ind} ${days} P97`).toBeCloseTo(p97, 1)
    }
  })

  it('el mismo peso da otro percentil a un niño que a una niña', () => {
    const a = assess('weight', '2026-01-01', '2026-07-01', 7.3, 'f')!
    const b = assess('weight', '2026-01-01', '2026-07-01', 7.3, 'm')!
    expect(a.percentile).toBeGreaterThan(b.percentile + 10)
  })
})

describe('sin sexo (016): no hay curva', () => {
  it('ni LMS, ni z, ni percentil, ni rango, ni curva que dibujar', () => {
    for (const sex of [null, undefined]) {
      expect(lmsAt('weight', 100, sex)).toBeNull()
      expect(zScore('weight', 100, 6, sex)).toBeNull()
      expect(assess('weight', '2026-01-01', '2026-04-01', 6, sex)).toBeNull()
      expect(growthSpan('weight', '2026-01-01', [{ date: '2026-01-01', value: 3.3 }, { date: '2026-04-01', value: 6 }], sex)!.percentiles).toBeNull()
      expect(curve('weight', sex, 0, 0, 12)).toEqual([])
    }
  })

  it('la fuente es la de cada sexo y, sin él, la de los patrones', () => {
    expect(whoSource('f').title).toMatch(/niñas/)
    expect(whoSource('m').title).toMatch(/niños/)
    expect(whoSource(null).title).not.toMatch(/niñ/)
  })
})

describe('growthSpan: del primero al último (005, H31 pregunta 2)', () => {
  const birth = '2026-03-03'
  const points = [
    { date: '2026-04-03', value: 54 },
    { date: '2026-03-03', value: 49 },
    { date: '2026-09-04', value: 66 },
    { date: '2026-05-05', value: 57.5 },
  ] as const

  it('la diferencia entre la primera y la última medida, aunque lleguen desordenadas', () => {
    const s = growthSpan('length', birth, [...points], 'f')!
    expect(s.first).toEqual({ date: '2026-03-03', value: 49 })
    expect(s.last).toEqual({ date: '2026-09-04', value: 66 })
    expect(s.change).toBeCloseTo(17, 6)
    expect(s.atBirth).toBe(true)
  })

  it('el rango de percentiles sale de assess en cada medida, no de una cuenta aparte', () => {
    const s = growthSpan('length', birth, [...points], 'f')!
    const ps = points.map((p) => assess('length', birth, p.date, p.value, 'f')!.percentile)
    expect(s.percentiles).toEqual({ min: formatPercentile(Math.min(...ps)), max: formatPercentile(Math.max(...ps)) })
  })

  it('si la primera no es del día que nació, lo dice; con una sola medida o ninguna, nada', () => {
    expect(growthSpan('length', birth, [points[0], points[2]], 'f')!.atBirth).toBe(false)
    expect(growthSpan('length', birth, [points[0]], 'f')).toBeNull()
    expect(growthSpan('length', birth, [], 'f')).toBeNull()
  })
})
