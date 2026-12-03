import { Capacitor } from '@capacitor/core'
import type { Notebook, Services } from '../app/services'
import { seedDemo } from '../app/demo/demoData'

export interface SeedOptions {
  /** Vacía antes el cuaderno de prueba, como «rehacer» en Ajustes › Cuaderno de prueba. */
  reset?: boolean
  /** Un bebé que dejó de apuntar el sueño a los 20 meses (Hoy sin siestas, a los dos años). */
  noSleep?: boolean
  /** Niña (por defecto), niño o sin decirlo (`null`); el nombre va con él (`SEED_NAMES`). */
  sex?: 'f' | 'm' | null
  /** Dos hijos (017): un hermano del otro sexo diez meses menor, o gemelos. */
  family?: 'hermanos' | 'gemelos'
}

/** Los nombres inventados del bebé de ejemplo, según su sexo. */
export const SEED_NAMES = { f: 'Lucía', m: 'Hugo', none: 'Alex' } as const

export function seedName(sex: SeedOptions['sex']): string {
  return SEED_NAMES[sex === undefined ? 'f' : (sex ?? 'none')]
}

/** Por qué no se puede vaciar este cuaderno desde la consola, o `null` si se puede: solo el de prueba, y nunca en el móvil. */
export function emptyRefusal(notebook: Notebook, native: boolean): string | null {
  if (native) return 'En el móvil no se vacía desde la consola: el cuaderno de prueba se rehace en Ajustes › Cuaderno de prueba.'
  if (notebook !== 'prueba') return 'Solo se vacía el cuaderno de prueba: abridlo en Ajustes › Cuaderno de prueba.'
  return null
}

/**
 * Solo en desarrollo: `await __seed()` (o `__seed(460)`) en la consola del navegador añade un bebé de ejemplo (niña salvo `{ sex }`)
 * con fotos al cuaderno abierto. `__seed(730, { reset: true, noSleep: true })` vacía antes el de prueba con
 * `empty` (el vaciado de `resetDemo`) y se niega con el real o en el móvil.
 */
export async function seed(services: Services, empty: () => Promise<void>, ageDays = 150, opts: SeedOptions = {}) {
  if (opts.reset) {
    const refusal = emptyRefusal(services.notebook, Capacitor.isNativePlatform())
    if (refusal) throw new Error(refusal)
    await empty()
  }
  return seedDemo(services.store, { name: seedName(opts.sex), sex: opts.sex, ageDays, stage: opts.family, ...(opts.noSleep ? { sleepUntilMonths: 20 } : {}) }, services.files)
}
