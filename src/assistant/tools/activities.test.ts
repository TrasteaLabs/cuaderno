import { describe, expect, it } from 'vitest'
import { memoryStore } from '../../test/memoryStore'
import { callTool, TEST_BIRTH, testNotebook } from '../testNotebook'
import { PLAY_SOURCES } from '../../domain/play'
import { addMonths } from '../../domain/dates'

describe('suggest_activity (H13, H18, H21)', () => {
  it('con 7 meses: la lista de desarrollo de su edad y las ideas de su etapa, con la fuente', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'suggest_activity')
    const checkpoint = data.checkpoint as { label: string; items: { area: string; text: string }[] }
    expect(checkpoint.label).toBe('9 meses')
    expect(checkpoint.items.length).toBeGreaterThan(3)
    // En femenino, sin «/a».
    expect(JSON.stringify(checkpoint)).not.toMatch(/o\/a\b/)
    expect(data.source).toMatchObject({ url: expect.stringMatching(/^https:\/\//) })
    expect(String(data.note)).toMatch(/no (es|son) una prueba|no describen/i)
    const origin = result.output!.origin!
    expect(origin.kind).toBe('guide')
    if (origin.kind === 'guide') expect(origin.title).toBe('Ideas para jugar a su edad')
    expect(data.source).toMatchObject({ url: expect.stringMatching(/cdc\.gov/) })
  })

  it('las ideas no valoran ni recetan', async () => {
    const nb = await testNotebook(await memoryStore())
    const { result } = await callTool(nb, 'suggest_activity')
    expect(result.content).not.toMatch(/retraso|deber[ií]a|normal|preocupante|dosis/i)
  })

  it('antes de nacer, sin edades ni sugerencias (H21)', async () => {
    const nb = await testNotebook(await memoryStore(), { born: false })
    const { data } = await callTool(nb, 'suggest_activity')
    expect(data.notBorn).toBe(true)
    expect(data.checkpoint).toBeUndefined()
    expect(JSON.stringify(data)).not.toMatch(/meses/)
  })
})

describe('suggest_activity: ideas de juego del tramo de su edad (H9–H11)', () => {
  type Play = { label: string; ideas: { text: string; strength: string; source: string }[] }
  const at = (months: number, extraDays = 0) => {
    const d = new Date(`${addMonths(TEST_BIRTH, months)}T10:00:00`)
    d.setDate(d.getDate() + extraDays)
    return d
  }

  it.each([
    [1, 'de 0 a 2 meses'],
    [15, 'de 15 a 18 meses'],
    [35, 'de 30 meses a 3 años'],
  ])('con %i meses: las ideas de su tramo, cada una con texto, solidez y fuente', async (months, label) => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'suggest_activity', {}, at(months))
    const play = data.play as Play
    expect(play.label).toBe(label)
    expect(play.ideas.length).toBeGreaterThan(0)
    for (const i of play.ideas) {
      expect(i.text.length).toBeGreaterThan(5)
      expect(['consenso', 'recomendacion', 'orientativo']).toContain(i.strength)
      expect(i.source).toMatch(/\S: \S/)
    }
    const origin = result.output!.origin!
    expect(origin.kind).toBe('guide')
    if (origin.kind === 'guide') {
      expect(origin.title).toBe('Ideas para jugar a su edad')
      expect(origin.url).toMatch(/^https:\/\//)
      expect(PLAY_SOURCES.map((s) => s.url)).toContain(origin.url)
    }
    // La lista de los CDC de la edad siguiente sigue en el contenido, con su fuente.
    expect(data.source).toMatchObject({ url: expect.stringMatching(/cdc\.gov/) })
    expect(String(data.note)).toMatch(/usa solo las ideas/i)
    expect(String(data.note)).toMatch(/no añadas otras/i)
    expect(data.playNote).toBeUndefined()
    expect(JSON.stringify(data)).not.toMatch(/o\/a\b/)
  })

  it('la descripción pide proponer solo las ideas que devuelve', async () => {
    const { suggestActivityTool } = await import('./activities')
    expect(suggestActivityTool.def.description).toContain('Propón solo las ideas que devuelve')
    expect(suggestActivityTool.def.description).not.toMatch(/propón juegos que acompañen/i)
  })

  it('el día que cumple 2 meses sale el tramo nuevo', async () => {
    const nb = await testNotebook(await memoryStore())
    expect(((await callTool(nb, 'suggest_activity', {}, at(2, -1))).data.play as Play).label).toBe('de 0 a 2 meses')
    expect(((await callTool(nb, 'suggest_activity', {}, at(2))).data.play as Play).label).toBe('de 2 a 4 meses')
  })

  it.each([36, 40])('con %i meses: sin ideas de juego, lo dice y deja el origen de los CDC', async (months) => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'suggest_activity', {}, at(months))
    expect(data.play).toBeUndefined()
    expect(String(data.playNote)).toContain('hasta los 3 años')
    expect(String(data.note)).not.toMatch(/usa solo las ideas/i)
    const origin = result.output!.origin!
    if (origin.kind === 'guide') expect(origin.url).toMatch(/cdc\.gov/)
    else throw new Error('origen inesperado')
  })

  it('antes de nacer, como siempre: sin ideas de juego', async () => {
    const nb = await testNotebook(await memoryStore(), { born: false })
    const { data } = await callTool(nb, 'suggest_activity')
    expect(data.play).toBeUndefined()
    expect(data.playNote).toBeUndefined()
  })
})

describe('suggest_activity por otra edad (015: «¿a qué puedo jugar con un niño de dos años?»)', () => {
  type Play = { label: string; ideas: { text: string; strength: string; source: string }[] }

  it('la herramienta acepta la edad preguntada, y la descripción dice cuándo pasarla', async () => {
    const { suggestActivityTool } = await import('./activities')
    expect(suggestActivityTool.def.parameters.properties).toHaveProperty('months')
    expect(suggestActivityTool.def.description).toMatch(/otra edad.*months/)
  })

  it('con months 24 (ella tiene 7 meses): las ideas de 2 años con su fuente, y dice que no son de su edad', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data, result } = await callTool(nb, 'suggest_activity', { months: 24 })
    const play = data.play as Play
    expect(play.label).toBe('de 2 años a 30 meses')
    expect(play.ideas.length).toBeGreaterThan(0)
    for (const i of play.ideas) expect(i.source).toMatch(/\S: \S/)
    expect(data.askedAbout).toBe('2 años')
    expect(data.herAge).toBe('7 meses')
    expect(String(data.note)).toMatch(/para 2 años, no para su edad/)
    // Las de su etapa (comer, la foto del mes…) son de ella: no se mezclan.
    expect(data.ideas).toBeUndefined()
    expect(result.output!.origin!.kind).toBe('guide')
    // La nota no pega las frases («valoración.Información…»).
    expect(String(data.note)).not.toMatch(/\.[A-ZÁÉÍÓÚ]/)
    // Puede ser otro niño: lo de los CDC no se pasa a su sexo («contento/a» sigue así).
    const items = (data.checkpoint as { items: { text: string }[] }).items.map((i) => i.text).join(' ')
    const own = ((await callTool(nb, 'suggest_activity')).data.checkpoint as { items: { text: string }[] }).items.map((i) => i.text).join(' ')
    expect(own).not.toMatch(/o\/a\b/)
    expect(items).toMatch(/o\/a\b/)
  })

  it('sin months o con la suya, lo de siempre', async () => {
    const nb = await testNotebook(await memoryStore())
    const own = await callTool(nb, 'suggest_activity', { months: 7 })
    expect(own.data.askedAbout).toBeUndefined()
    expect((own.data.play as Play).label).toBe((await callTool(nb, 'suggest_activity')).data.play && ((await callTool(nb, 'suggest_activity')).data.play as Play).label)
  })

  it('con months de más de 3 años: lo dice, sin inventar ideas', async () => {
    const nb = await testNotebook(await memoryStore())
    const { data } = await callTool(nb, 'suggest_activity', { months: 48 })
    expect(data.play).toBeUndefined()
    expect(String(data.playNote)).toContain('hasta los 3 años')
    expect(data.askedAbout).toBe('4 años')
  })
})
