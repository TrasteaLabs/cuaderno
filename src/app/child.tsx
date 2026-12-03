import { createContext, useContext, type ReactNode } from 'react'
import type { Entry } from '../domain/types'
import { listChildren, META_ACTIVE_CHILD, pickActive } from '../domain/children'
import { useLive } from './services'
import { gendered } from '../domain/gender'

/** El niño activo y sus hermanos (017): lo puro (orden, el activo, el tope) está en `domain/children.ts`. */
export { byCreation, listChildren, MAX_CHILDREN, META_ACTIVE_CHILD, pickActive, readActiveChild } from '../domain/children'

const ChildContext = createContext<Entry<'child'> | null>(null)

export function useChild(): Entry<'child'> {
  const c = useContext(ChildContext)
  if (!c) throw new Error('Sin perfil')
  return c
}

export interface Siblings {
  /** Todos, por orden de alta; el activo incluido. */
  children: Entry<'child'>[]
  /** Abre a otro niño: Hoy, sin pantallas del anterior en la pila. */
  switchTo(id: string): void
}

const SiblingsContext = createContext<Siblings>({ children: [], switchTo: () => undefined })

/** Los hermanos y cómo pasar de uno a otro (la hoja de la foto, 017). Sin proveedor, una lista vacía. */
export function useSiblings(): Siblings {
  return useContext(SiblingsContext)
}

/**
 * Los niños y el activo, al día. `version` se sube al cambiar de niño desde la app (la clave de `meta` no avisa al
 * almacén): con ella se vuelve a leer.
 */
export function useChildrenLive(version = 0) {
  return useLive(
    async ({ store }) => {
      const [children, id] = await Promise.all([listChildren(store), store.getMeta(META_ACTIVE_CHILD)])
      return { children, active: pickActive(children, id) }
    },
    [version],
    ['child'],
  )
}

export function ChildProvider({ child, siblings, children }: { child: Entry<'child'>; siblings?: Siblings; children: ReactNode }) {
  const inner = <ChildContext.Provider value={child}>{children}</ChildContext.Provider>
  return siblings ? <SiblingsContext.Provider value={siblings}>{inner}</SiblingsContext.Provider> : inner
}

/** Los textos con marca de género (`gendered`, 016) dichos para el bebé activo: `const g = useGendered()`, `g('{ella|él|el bebé}')`. */
export function useGendered(): (text: string) => string {
  const sex = useChild().data.sex
  return (text) => gendered(text, sex)
}
