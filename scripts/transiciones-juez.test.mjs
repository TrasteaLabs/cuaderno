// El juez del inventario de transiciones (014): que caza lo que promete y no marca lo que está bien.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { judge } from './transiciones-juez.mjs'

const L = (id, seen, extra = {}) => ({ id, label: `capa ${id}`, kind: 'screen', seen, text: 100, empty: false, notFound: false, saves: 0, ...extra })
const root = (seen) => L(1, seen, { kind: 'root', label: 'pestaña hoy' })
const frame = (...layers) => ({ t: 1, layers })

test('pantalla sobre pantalla: la pestaña que asoma en el hueco del eje X se marca', () => {
  const before = [root(0), L(2, 1)]
  const after = [root(0), L(2, 0), L(3, 1)]
  // A mitad: la de debajo ya apagada, la nueva aún sin verse, y la pestaña al descubierto.
  const issues = judge(before, [frame(root(1), L(2, 0), L(3, 0))], after)
  assert.deepEqual(issues.map((i) => [i.kind, i.label]), [['asoma', 'pestaña hoy']])
})

test('lo que se va y lo que llega no se marca, ni la de arriba que vuelve a medio entrar', () => {
  const before = [root(0), L(2, 1)]
  const after = [root(0), L(2, 1)]
  assert.deepEqual(judge(before, [frame(root(0), L(2, 0.4), L(3, 0.2))], after), [])
})

test('una pantalla vacía o a medias al verse se marca; con esqueleto, no', () => {
  const before = [root(1)]
  const after = [root(0), L(2, 1, { text: 300 })]
  assert.equal(judge(before, [frame(root(0.5), L(2, 0.5, { empty: true, text: 0 }))], after)[0].kind, 'vacia')
  assert.equal(judge(before, [frame(root(0.5), L(2, 0.5, { text: 20 }))], after)[0].kind, 'a-medias')
  assert.deepEqual(judge(before, [frame(root(0.5), L(2, 0.5, { text: 0, skel: 3 }))], after), [])
})

test('«Aquí no hay nada» y dos «Guardar» se marcan', () => {
  const issues = judge([root(1)], [], [root(0), L(2, 1, { notFound: true, saves: 2 })])
  assert.deepEqual(issues.map((i) => i.kind).sort(), ['dos-guardar', 'no-encontrada'])
})
