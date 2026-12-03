import { describe, expect, it } from 'vitest'
import { CATALOG, foodAvailability } from './food'
import { FOOD_RULES } from '../content/foodRules'
import { ALLERGEN_LIST, earlyOffer, foodGuide, hasPrepCaution, matchesAllergen, storageGuide } from './foodPrep'
import feeding from '../content/feeding.json'
import prep from '../content/feedingPrep.json'

describe('Cómo ofrecérselo (A1/A2)', () => {
  it('cada motivo es un fragmento literal de su cautela verificada: no se añade nada', () => {
    for (const [id, lines] of Object.entries(prep.motives)) {
      const caution = (feeding.foods.find((f) => f.id === id) as { caution?: string } | undefined)?.caution ?? ''
      for (const { text } of lines) expect(caution.toLowerCase(), `${id}: ${text}`).toContain(text.toLowerCase().replace(/[.\s]+$/, ''))
    }
  })

  it('todos los textos de preparación tienen fuente', () => {
    for (const t of Object.values(prep.types)) {
      if (t.prepare) expect(t.prepare.sources.length).toBeGreaterThan(0)
      for (const f of Object.values(t.forms)) expect((f as { sources: string[] }).sources.length).toBeGreaterThan(0)
    }
  })

  it('«con cuidado al prepararlo» es solo para lo que tiene una línea de forma o de preparación', () => {
    for (const [id, rule] of Object.entries(FOOD_RULES)) {
      if (rule.level === 'preparar' || rule.then === 'preparar') expect(hasPrepCaution(id), id).toBe(true)
    }
  })

  it('lo que tiene riesgo de atragantamiento nunca sale como «puede probarlo» sin más', () => {
    for (const f of CATALOG) {
      if (foodGuide(f).safety.length) expect(['cuidado', 'todavia'], f.id).toContain(foodAvailability(f, 7).status)
    }
  })

  it('el pan ya no está «con cuidado» por el gluten, sino por las semillas; el yogur, sin cuidado', () => {
    expect(foodGuide({ id: 'pan' }).safety[0].text).toMatch(/semillas/)
    expect(foodGuide({ id: 'pan' }).more.find((m) => m.motive === 'alergeno')).toBeDefined()
    expect(foodAvailability({ id: 'yogur-natural' }, 10).status).toBe('puede')
  })

  it('zanahoria: tres formas, con su línea de atragantamiento', () => {
    const g = foodGuide({ id: 'zanahoria' })
    expect(g.forms.map((f) => f.id)).toEqual(['pure', 'mano', 'trocitos'])
    expect(g.safety).toHaveLength(1)
    expect(g.forms.find((f) => f.id === 'mano')!.picto).toBe('tira')
  })

  it('marisco: sin forma «para la mano», porque no hay indicación verificada', () => {
    expect(foodGuide({ id: 'gamba' }).forms.map((f) => f.id)).toEqual(['pure', 'trocitos'])
  })

  it('los fragmentos que empiezan a media frase se muestran con mayúscula y punto', () => {
    const cantidad = foodGuide({ id: 'acelgas' }).more.find((m) => m.motive === 'cantidad')!
    expect(cantidad.lines[0].text).toBe('De 1 a 3 años, como máximo 1 ración al día.')
  })

  it('conservación: el pollo crudo, 1–2 días; la fruta cruda, sin plazos', () => {
    expect(storageGuide(foodGuide({ id: 'pollo' }).storage)!.raw!.fridge).toBe('1–2 días')
    expect(storageGuide(foodGuide({ id: 'platano' }).storage)!.raw).toBeNull()
    expect(storageGuide(foodGuide({ id: 'arroz' }).storage)!.rice).toHaveLength(1)
  })

  it('alérgenos: el pan cuenta como gluten y las lentejas como legumbres', () => {
    const gluten = ALLERGEN_LIST.find((a) => a.id === 'gluten')!
    const leg = ALLERGEN_LIST.find((a) => a.id === 'legumbres')!
    expect(matchesAllergen(gluten, CATALOG.find((f) => f.id === 'pan')!)).toBe(true)
    expect(matchesAllergen(leg, CATALOG.find((f) => f.id === 'lentejas')!)).toBe(true)
  })

  it('aviso al apuntar antes de tiempo: con el motivo, y nada si ya puede (D26)', () => {
    expect(earlyOffer('miel', 8)).toEqual({ from: '2 años', reason: 'Botulismo del lactante.' })
    expect(earlyOffer('miel', 15)!.reason).toMatch(/^Caries/)
    expect(earlyOffer('calabacin', 4)).toEqual({ from: '6 meses', reason: 'Hasta los ~6 meses, solo leche.' })
    expect(earlyOffer('calabacin', 7)).toBeNull()
    expect(earlyOffer('pez-espada', 30)!.reason).toMatch(/mercurio/)
  })
})
