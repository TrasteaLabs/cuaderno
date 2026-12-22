import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BUBBLE_IDS, BUBBLE_STORAGE, bubbleById, bubbleLine, markShown, shownToday, type BubbleFacts } from './bubbleRules'
import { TURTLE_SCREENS, type TurtleScreen } from './turtleRules'

const NOW = new Date(2026, 10, 12, 10, 0)
const base: BubbleFacts = { resting: false, sleepEndedMinAgo: null, upcomingToday: false, monthsBirthdayToday: null, entriesToday: 0, photoAnniversary: null, hasMeasurements: false, name: 'Lucía' }
const f = (o: Partial<BubbleFacts> = {}): BubbleFacts => ({ ...base, ...o })
const line = (screen: TurtleScreen, o: Partial<BubbleFacts> = {}, shown: string[] = []) => bubbleLine(screen, f(o), NOW, shown)

/** Todas las frases que pueden salir, con los datos más largos (nombre largo, cuentas de dos cifras). */
function everyLine(name = 'Lucía') {
  const out = BUBBLE_IDS.map((id) => bubbleById(id, name)!.line)
  out.push(line('hoy', { monthsBirthdayToday: { n: 11, unit: 'mes' }, name })!)
  out.push(line('hoy', { monthsBirthdayToday: { n: 3, unit: 'semana' }, name })!)
  out.push(line('hoy', { monthsBirthdayToday: { n: 1, unit: 'mes' }, name })!)
  out.push(line('diario', { entriesToday: 12 })!)
  out.push(line('recuerdos', { photoAnniversary: 'year' })!)
  return out
}

describe('bubbleLine: la frase por reglas fijas (H7)', () => {
  it('Hoy: cada regla con sus datos da su frase y su pregunta', () => {
    expect(line('hoy', { sleepEndedMinAgo: 12 })).toEqual({ id: 'hoy-desperto', text: 'Ya se despertó. ¿Os cuento su sueño?', question: '¿Cómo ha dormido hoy?' })
    expect(line('hoy', { upcomingToday: true })).toEqual({ id: 'hoy-proximo', text: '¿Os cuento lo que tenéis hoy?', question: '¿Qué tenemos hoy?' })
    expect(line('hoy', { monthsBirthdayToday: { n: 2, unit: 'mes' } })).toEqual({ id: 'hoy-cumple', text: 'Hoy cumple 2 meses. ¿Repasamos su mes?', question: '¿Qué hemos apuntado este mes?' })
    expect(line('hoy', { monthsBirthdayToday: { n: 1, unit: 'mes' } })?.text).toBe('Hoy cumple 1 mes. ¿Repasamos su mes?')
    expect(line('hoy', { monthsBirthdayToday: { n: 1, unit: 'semana' } })).toEqual({ id: 'hoy-cumple', text: 'Hoy cumple 1 semana. ¿Repasamos su semana?', question: '¿Qué hemos apuntado esta semana?' })
    expect(line('hoy')).toEqual({ id: 'hoy', text: '¿Qué queréis saber de Lucía?', question: '' })
  })

  it('el sueño, solo si acabó hace menos de 30 minutos', () => {
    expect(line('hoy', { sleepEndedMinAgo: 29 })?.id).toBe('hoy-desperto')
    expect(line('hoy', { sleepEndedMinAgo: 30 })?.id).toBe('hoy')
    expect(line('hoy', { sleepEndedMinAgo: null })?.id).toBe('hoy')
  })

  it('Diario, Recuerdos y Lucía: cada regla y su «por defecto»', () => {
    expect(line('diario', { entriesToday: 6 })).toEqual({ id: 'diario-resumen', text: 'Hoy lleváis 6 apuntes. ¿Os hago el resumen?', question: 'Resúmeme lo apuntado hoy' })
    expect(line('diario', { entriesToday: 2 })).toEqual({ id: 'diario', text: '¿Busco algo de lo apuntado?', question: '' })
    expect(line('recuerdos', { photoAnniversary: 'month' })).toEqual({ id: 'recuerdos-foto', text: 'Hoy hace un mes de una foto suya. ¿La veis?', question: 'Enséñame la foto de hace un mes' })
    expect(line('recuerdos', { photoAnniversary: 'year' })).toEqual({ id: 'recuerdos-foto', text: 'Hoy hace un año de una foto suya. ¿La veis?', question: 'Enséñame la foto de hace un año' })
    expect(line('recuerdos', { photoAnniversary: 'year', photoYearsAgo: 2 })).toEqual({ id: 'recuerdos-foto', text: 'Hoy hace 2 años de una foto suya. ¿La veis?', question: 'Enséñame la foto de hace 2 años' })
    expect(line('recuerdos')).toEqual({ id: 'recuerdos', text: '¿Busco alguna foto suya?', question: '' })
    expect(line('expediente', { hasMeasurements: true })).toEqual({ id: 'expediente-medidas', text: '¿Os busco alguna de sus medidas?', question: '¿Cuáles son sus últimas medidas?' })
    // Lucía no tiene «por defecto» en la tabla: sin medidas, no habla.
    expect(line('expediente')).toBeNull()
  })

  it('el orden: sale la primera que se cumple', () => {
    const all = { sleepEndedMinAgo: 3, upcomingToday: true, monthsBirthdayToday: { n: 2, unit: 'mes' as const } }
    expect(line('hoy', all)?.id).toBe('hoy-desperto')
    expect(line('hoy', { ...all, sleepEndedMinAgo: null })?.id).toBe('hoy-proximo')
    expect(line('hoy', { ...all, sleepEndedMinAgo: null, upcomingToday: false })?.id).toBe('hoy-cumple')
  })

  it('una frase que ya salió hoy no repite: sale la siguiente; la de «por defecto», una vez al día', () => {
    const all = { sleepEndedMinAgo: 3, upcomingToday: true }
    expect(line('hoy', all, ['hoy-desperto'])?.id).toBe('hoy-proximo')
    expect(line('hoy', all, ['hoy-desperto', 'hoy-proximo'])?.id).toBe('hoy')
    expect(line('hoy', all, ['hoy-desperto', 'hoy-proximo', 'hoy'])).toBeNull()
    expect(line('diario', {}, ['diario'])).toBeNull()
    expect(line('recuerdos', {}, ['recuerdos'])).toBeNull()
  })

  it('null en las seis de consulta (con «Para el pediatra», 006 P6) y con la tortuga descansando', () => {
    const lookup = (Object.keys(TURTLE_SCREENS) as TurtleScreen[]).filter((s) => !TURTLE_SCREENS[s].bubble)
    expect(lookup).toEqual(['vacunas', 'crecimiento', 'sueno', 'alimentacion', 'dudas', 'pediatra', 'recuerdo'])
    const rich = { sleepEndedMinAgo: 3, upcomingToday: true, entriesToday: 9, photoAnniversary: 'month' as const, hasMeasurements: true }
    for (const s of lookup) expect(line(s, rich), s).toBeNull()
    for (const s of ['hoy', 'diario', 'recuerdos', 'expediente'] as const) expect(line(s, { ...rich, resting: true }), s).toBeNull()
  })

  it('ninguna frase pasa de 40 caracteres (con el nombre dentro), salvo tres de la tabla que ya pasaban, con tope en 44', () => {
    // Decidido por la coordinación: «Hoy lleváis 6 apuntes. ¿Os hago el resumen?» y «Hoy hace un mes de una foto
    // suya. ¿La veis?» son de la tabla del diseño y tienen 43; con cuentas de dos cifras, 44. Se quedan tal cual (la
    // tabla manda en las frases) y, si no caben en dos líneas, no salen. Igual «Hoy cumple 3 semanas. ¿Repasamos su
    // mes?» (41), la forma del primer mes. Las demás, 40 como mucho.
    const LONGER = new Set(['diario-resumen', 'recuerdos-foto', 'hoy-cumple'])
    for (const l of everyLine()) {
      expect(l.text.length, l.text).toBeLessThanOrEqual(LONGER.has(l.id) ? 44 : 40)
      expect(l.question.length, l.question).toBeLessThanOrEqual(60)
    }
    // Los nombres del cuaderno de prueba: «Lucía» (`__seed`) y el más largo, «Bebé de prueba» (el que pone al abrirlo).
    for (const name of ['Lucía', 'Bebé de prueba']) for (const l of everyLine(name)) expect(l.text.length, l.text).toBeLessThanOrEqual(LONGER.has(l.id) ? 44 : 40)
    // Los meses, en su forma más larga, dentro de 40; solo «3 semanas» llega a 41.
    expect(line('hoy', { monthsBirthdayToday: { n: 23, unit: 'mes' } })!.text.length).toBeLessThanOrEqual(40)
  })

  it('ninguna frase ni pregunta lleva palabras de la lista prohibida: nada que prediga ni nada médico', () => {
    const banned = ['siesta', 'próxima', 'próximo', 'se acerca', 'toma', 'diente', 'fiebre', 'síntoma', 'medicación', 'medicina', 'vacuna', 'percentil', 'normal', 'desarrollo', 'racha', 'ya toca', 'deberíais', 'tarde']
    for (const l of everyLine()) {
      const t = `${l.text} ${l.question}`.toLowerCase()
      for (const w of banned) expect(t.includes(w), `${w} en «${t}»`).toBe(false)
    }
  })

  it('el fichero no usa fetch ni importa de providers/ ni tools/', () => {
    const src = readFileSync(join(__dirname, 'bubbleRules.ts'), 'utf8')
    expect(src).not.toMatch(/\bfetch\s*\(/)
    expect(src).not.toMatch(/XMLHttpRequest|WebSocket|sendBeacon/)
    const specs = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])
    expect(specs.filter((s) => /assistant\/(providers|tools)|\/ask$/.test(s))).toEqual([])
    expect(specs).toEqual(['./turtleRules'])
  })

  it('bubbleById: cada id de la lista tiene su frase', () => {
    for (const id of BUBBLE_IDS) expect(bubbleById(id, 'Lucía')?.line.id, id).toBe(id)
    expect(bubbleById('no-existe', 'Lucía')).toBeNull()
  })
})

describe('Una vez al día en este móvil', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('guarda los id de hoy y olvida los de otro día', () => {
    const mem = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) })
    markShown('2026-11-12', 'hoy')
    markShown('2026-11-12', 'hoy-proximo')
    markShown('2026-11-12', 'hoy')
    expect(shownToday('2026-11-12')).toEqual(['hoy', 'hoy-proximo'])
    expect(JSON.parse(mem.get(BUBBLE_STORAGE)!)).toEqual({ day: '2026-11-12', ids: ['hoy', 'hoy-proximo'] })
    expect(shownToday('2026-11-13')).toEqual([])
    markShown('2026-11-13', 'diario')
    expect(shownToday('2026-11-13')).toEqual(['diario'])
  })

  it('con localStorage que lanza o con basura dentro, no se rompe', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      },
    })
    expect(shownToday('2026-11-12')).toEqual([])
    expect(() => markShown('2026-11-12', 'hoy')).not.toThrow()
    vi.stubGlobal('localStorage', { getItem: () => '{"day":"2026-11-12","ids":[1,"hoy"]}', setItem: () => undefined })
    expect(shownToday('2026-11-12')).toEqual(['hoy'])
    vi.stubGlobal('localStorage', { getItem: () => 'no es json', setItem: () => undefined })
    expect(shownToday('2026-11-12')).toEqual([])
  })
})
