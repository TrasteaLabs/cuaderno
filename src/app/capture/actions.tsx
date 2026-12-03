import type { IconName } from '../../ui/icons/names'
import { TYPE_MODULES } from '../types/registry'
import type { CaptureKind } from '../../domain/capture'
import type { Category } from '../../domain/kinds'
import type { IsoDate } from '../../domain/types'
import type { Path } from '../../domain/paths'

/** Lo que una acción necesita saber de la niña y del día para decir adónde va. */
export interface CaptureCtx {
  born: boolean
  ageMonths: number
  day: IsoDate
}

/** Adónde lleva una acción: una pantalla, o la hoja del sueño (empezar o parar el cronómetro, o uno pasado). */
export type CaptureTarget = Path | { sleep: 'toggle' | 'past' }

export interface CaptureAction {
  /** El icono (Material Symbols): la loseta y la fila lo pintan a 24 px. */
  icon: IconName
  label: string
  /** El de la loseta, con guiones blandos (U+00AD) donde puede partirse: con la letra grande, tres columnas siguen cabiendo. */
  tileLabel?: string
  sub?: string | ((c: CaptureCtx) => string | undefined)
  cat: Category
  target: (c: CaptureCtx) => CaptureTarget
}

/**
 * Textos, iconos, categoría y destino de cada cosa que se apunta desde «+»: los dice el módulo de su tipo
 * (`capture`, casando con las filas de `spec.capture`). `captureTiles` no depende de esta tabla.
 */
export const CAPTURE_ACTIONS = Object.assign({}, ...Object.values(TYPE_MODULES).map((m) => m.capture ?? {})) as Record<CaptureKind, CaptureAction>

/** El nombre del interruptor del sueño (lo da `sleepActions`) en su loseta, con sus guiones blandos. */
export function sleepTileLabel(label: string): string {
  return label.replace('despertado', 'des­per­tado').replace('dormido', 'dor­mido')
}

/** El texto de debajo de una acción, si lo tiene. */
export function captureSub(a: Pick<CaptureAction, 'sub'>, c: CaptureCtx): string | undefined {
  return typeof a.sub === 'function' ? a.sub(c) : a.sub
}
