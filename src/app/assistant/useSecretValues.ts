import { secretValues } from '../../assistant/ficha'
import { useChild } from '../child'
import { useLive } from '../services'

/** Los números que no salen del móvil (H28), para tapar lo que se va a mandar a redactar; `undefined` hasta leerlos. */
export function useSecretValues(): string[] | undefined {
  const child = useChild()
  const { data } = useLive(
    async ({ store }) => secretValues(store, child, await store.list<'procedure'>({ types: ['procedure'], childId: child.id })),
    [child],
    ['procedure', 'document'],
  )
  return data
}
