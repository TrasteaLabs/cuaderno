import { describe, expect, it } from 'vitest'
import development from './development.json'

/** Todos los textos de «Su desarrollo», vengan en la clave que vengan. */
const texts = (o: unknown): string[] => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(texts) : [])

/** «cuando le hablas», «si le enseñas», «mientras se lo sujetas», «que escondes», «para que le cojas». */
const TU = /\b(?:cuando|si|mientras|que)(?: se)?(?: l[aeo]s?)? (?!las\b|los\b|es\b|más\b|tres\b|dos\b|sus\b|unas\b|otras\b)\p{L}+[ae]s(?![\p{L}])|\b(?:tu|tus|contigo|te)\b/iu

describe('Su desarrollo, con la voz de la casa (028)', () => {
  it('habla de «vosotros», nunca de «tú»', () => {
    for (const s of ['Sonríe cuando le hablas', 'Dibuja un círculo si le enseñas cómo', 'Bebe mientras se lo sujetas', 'Busca cosas que escondes', 'para que le cojas', 'cuando intentas']) expect(s).toMatch(TU)
    for (const s of ['Sonríe cuando le habláis', 'mientras se lo sujetáis', 'Señala lo que ve']) expect(s).not.toMatch(TU)
    expect(texts(development).filter((t) => TU.test(t))).toEqual([])
  })
})
