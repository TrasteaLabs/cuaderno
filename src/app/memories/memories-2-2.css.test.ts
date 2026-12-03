import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const words = read('./words.css')

describe('Sus palabras (revisión de la 2.2.0)', () => {
  // Encargo 001 (P5): responde con la capa de estado de todo lo que se toca (011); no lleva su propio efecto de pulsar.
  it('el botón de la voz responde al tocarlo, como los demás botones redondos', () => {
    expect(words).toMatch(/\.words-voice\s*\{/)
    expect(words).not.toMatch(/\.words-voice:active/)
  })
})
