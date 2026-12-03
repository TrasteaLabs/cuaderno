import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { reachable, runtimeImports, short, sources, SRC } from '../../test/imports'

/**
 * `TYPE_MODULES` lee cada módulo al cargarse. Si un módulo de tipo cargara, aunque fuera de lejos, algo que a
 * su vez carga el registro (el editor, el guardado…), habría un ciclo, y según quién cargara antes, un
 * formulario o una tabla sin inicializar.
 */
const TYPES = join(SRC, 'app', 'types')

describe('Los módulos de tipo', { timeout: 30_000 }, () => {
  it('no llegan a nada que cargue el registro de tipos', () => {
    const registry = join(TYPES, 'registry')
    const loadsRegistry = new Set(sources(SRC).filter((f) => runtimeImports(f).includes(registry)))
    const modules = sources(TYPES).filter((f) => !f.endsWith('registry.ts') && !f.endsWith('fixtures.ts'))
    const wrong = modules.flatMap((f) => [...reachable(f)].filter((n) => loadsRegistry.has(n) || n === `${registry}.ts`).map((n) => `${short(f)} → … → ${short(n)}`))
    expect(wrong).toEqual([])
  })
})
