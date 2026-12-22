import { describe, expect, it } from 'vitest'
import { ROUTES } from '../routes'
import { NO_TURTLE_ROUTES, TURTLE_ROUTES, TURTLE_SCREENS, turtleVisible, type TurtleScreen } from './turtleRules'

/**
 * Dónde se ve la tortuga (plan del 005, «Dónde se ve la tortuga»): las cuatro pestañas y cinco pantallas de
 * consulta. Una ruta nueva obliga a decidir: o lleva tortuga o está en la lista de las que no.
 */
describe('turtleRules', () => {
  it('cada ruta de ROUTES está en NO_TURTLE_ROUTES o es la de una pantalla con tortuga', () => {
    const withTurtle = new Set(Object.values(TURTLE_ROUTES))
    const unclassified = ROUTES.map((r) => r.path).filter((p) => !NO_TURTLE_ROUTES.includes(p) && !withTurtle.has(p))
    expect(unclassified).toEqual([])
    // Y ninguna está en las dos listas.
    expect(NO_TURTLE_ROUTES.filter((p) => withTurtle.has(p))).toEqual([])
  })

  it('las de consulta tienen su ruta; las pestañas no son rutas', () => {
    expect(TURTLE_ROUTES).toEqual({ vacunas: '/vacunas', crecimiento: '/crecimiento', sueno: '/sueno', alimentacion: '/alimentacion', dudas: '/dudas', pediatra: '/pediatra' })
    // 006 P6: «Para el pediatra» es de consulta.
    for (const p of ['/vacunas', '/crecimiento', '/sueno', '/alimentacion', '/dudas', '/pediatra']) expect(ROUTES.some((r) => r.path === p), p).toBe(true)
    expect(NO_TURTLE_ROUTES).toContain('/asistente')
    expect(NO_TURTLE_ROUTES).toContain('/ajustes')
    expect(NO_TURTLE_ROUTES).toContain('/sueno/guia')
    // P7: Ajustes › Asistente y su aviso son de Ajustes, sin tortuga (la de Ajustes › Asistente apagado es un dibujo).
    expect(NO_TURTLE_ROUTES).toContain('/ajustes/asistente')
    expect(NO_TURTLE_ROUTES).toContain('/ajustes/asistente/aviso/:provider')
  })

  it('las cuatro pestañas y las seis de consulta (con «Para el pediatra», 006 P6); Lucía a la izquierda y la burbuja solo en las pestañas', () => {
    const tabs: TurtleScreen[] = ['hoy', 'diario', 'recuerdos', 'expediente']
    const lookup: TurtleScreen[] = ['vacunas', 'crecimiento', 'sueno', 'alimentacion', 'dudas', 'pediatra', 'recuerdo']
    // 007 P1: 'recuerdo' es el borrador dentro de un formulario: sin ruta (sigue en NO_TURTLE_ROUTES) y sin burbuja.
    expect(Object.keys(TURTLE_SCREENS).sort()).toEqual([...tabs, ...lookup].sort())
    expect(TURTLE_ROUTES.recuerdo).toBeUndefined()
    for (const s of [...tabs, ...lookup]) expect(TURTLE_SCREENS[s].side, s).toBe(s === 'expediente' ? 'start' : 'end')
    for (const s of tabs) expect(TURTLE_SCREENS[s].bubble, s).toBe(true)
    for (const s of lookup) expect(TURTLE_SCREENS[s].bubble, s).toBe(false)
  })

  it('se ve solo con el asistente activado y la tortuga a la vista (H6, H9)', () => {
    expect(turtleVisible(null)).toBe(false)
    expect(turtleVisible({ enabled: false, turtle: true })).toBe(false)
    expect(turtleVisible({ enabled: true, turtle: false })).toBe(false)
    expect(turtleVisible({ enabled: false, turtle: false })).toBe(false)
    expect(turtleVisible({ enabled: true, turtle: true })).toBe(true)
  })
})
