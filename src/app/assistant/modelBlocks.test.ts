import { describe, expect, it } from 'vitest'
import { modelBlocks, plainModelText } from './modelBlocks'

/**
 * 005, arreglos tras H31: el texto del modelo se pinta con un subconjunto mínimo que pone la app (negrita y listas). Nada
 * de HTML ni de enlaces: lo demás de Markdown se queda en su texto, sin las marcas a la vista (H17).
 */
describe('modelBlocks: el Markdown mínimo del texto del modelo', () => {
  it('**negrita** es negrita, sin los asteriscos', () => {
    expect(modelBlocks('Ha probado **30 alimentos** en total.')).toEqual([
      { kind: 'p', lines: [[{ text: 'Ha probado ' }, { text: '30 alimentos', strong: true }, { text: ' en total.' }]] },
    ])
  })

  it('las líneas con guion, asterisco, punto o número son una lista', () => {
    expect(modelBlocks('Probados:\n- Pera\n* Kiwi\n• Mango\n\n1. Uno\n2) Dos')).toEqual([
      { kind: 'p', lines: [[{ text: 'Probados:' }]] },
      { kind: 'ul', items: [[{ text: 'Pera' }], [{ text: 'Kiwi' }], [{ text: 'Mango' }]] },
      { kind: 'ol', items: [[{ text: 'Uno' }], [{ text: 'Dos' }]] },
    ])
  })

  it('una lista numerada partida por una línea en blanco sigue contando', () => {
    expect(modelBlocks('1. Uno\n\n2. Dos')).toEqual([
      { kind: 'ol', items: [[{ text: 'Uno' }]] },
      { kind: 'ol', items: [[{ text: 'Dos' }]], start: 2 },
    ])
  })

  it('los párrafos se separan por una línea en blanco y las líneas seguidas se quedan juntas', () => {
    expect(modelBlocks('Uno\ndos\n\nTres')).toEqual([
      { kind: 'p', lines: [[{ text: 'Uno' }], [{ text: 'dos' }]] },
      { kind: 'p', lines: [[{ text: 'Tres' }]] },
    ])
  })

  it('títulos, separadores, cursiva y código: el texto sin sus marcas', () => {
    expect(plainModelText('## Sueño\n---\nDurmió *bien* y `13 h`.')).toBe('Sueño\nDurmió bien y 13 h.')
  })

  it('una marca sin cerrar (la respuesta aún llegando) no se ve', () => {
    expect(modelBlocks('Ha dormido **13 h 8')).toEqual([{ kind: 'p', lines: [[{ text: 'Ha dormido 13 h 8' }]] }])
  })

  it('un enlace del modelo es texto: su nombre y la dirección entre paréntesis, nunca un enlace (H17)', () => {
    expect(plainModelText('Mirad [aquí](https://malo.example/x).')).toBe('Mirad aquí (https://malo.example/x).')
  })

  it('el HTML se queda como texto, tal cual', () => {
    expect(plainModelText('<b>Hola</b> <img src=x>')).toBe('<b>Hola</b> <img src=x>')
  })

  it('un guion dentro de una frase no es una lista', () => {
    expect(modelBlocks('Entre las 7 - 8 de la mañana')).toEqual([{ kind: 'p', lines: [[{ text: 'Entre las 7 - 8 de la mañana' }]] }])
  })
})
