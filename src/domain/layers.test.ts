import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { inside, reachable, runtimeImports, short, sources, SRC } from '../test/imports'

/**
 * El dominio es puro (C1): no importa pantallas ni piezas de interfaz, para que `headless.html` no cargue
 * React y los 24 archivos que leen `kinds.ts` no arrastren formularios. Y la descripción de cada tipo
 * (`types/<tipo>.ts`) no lee lo que deriva de ella (`kinds.ts`, `capture.ts`): sería un ciclo, y según quién
 * cargara antes, una tabla sin inicializar. Los tests sí pueden importar lo que necesiten.
 */
const DOMAIN = join(SRC, 'domain')

describe('Las capas', () => {
  it('ningún archivo del dominio importa de src/app ni de src/ui', () => {
    const wrong = sources(DOMAIN).flatMap((f) => runtimeImports(f).filter((p) => inside(p, join(SRC, 'app')) || inside(p, join(SRC, 'ui'))).map((p) => `${short(f)} → ${short(p)}`))
    expect(wrong).toEqual([])
  })

  it('la descripción de un tipo no lee lo que deriva de ella (kinds.ts, capture.ts), ni de lejos', () => {
    const derived = [join(DOMAIN, 'kinds.ts'), join(DOMAIN, 'capture.ts')]
    const wrong = sources(join(DOMAIN, 'types')).flatMap((f) => [...reachable(f, (n) => inside(n, DOMAIN))].filter((n) => derived.includes(n)).map((n) => `${short(f)} → … → ${short(n)}`))
    expect(wrong).toEqual([])
  })
})
