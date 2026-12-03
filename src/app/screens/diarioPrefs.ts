import { CATEGORY_LABEL, type Category } from '../../domain/kinds'
import { readChildItem, writeChildItem, type ChildSlot } from '../childStorage'

/** Cómo se dejó el Diario en este móvil: el filtro y si se ve sin el sueño. Solo de este móvil, no viaja, y de cada niño (017). */
export interface DiarioPrefs {
  filter: Category | null
  hideSleep: boolean
}

const KEY = 'cuaderno.diario'
const DEFAULTS: DiarioPrefs = { filter: null, hideSleep: false }

export function readDiarioPrefs(child: ChildSlot): DiarioPrefs {
  try {
    const raw = JSON.parse(readChildItem(KEY, child) ?? 'null') as Partial<DiarioPrefs> | null
    if (!raw || typeof raw !== 'object') return DEFAULTS
    const filter = typeof raw.filter === 'string' && raw.filter in CATEGORY_LABEL ? raw.filter : null
    return { filter, hideSleep: raw.hideSleep === true }
  } catch {
    return DEFAULTS
  }
}

export function writeDiarioPrefs(child: ChildSlot, p: DiarioPrefs): void {
  try {
    writeChildItem(KEY, child, JSON.stringify(p))
  } catch {
    /* sin almacenamiento: el Diario vuelve a «Todo» la próxima vez */
  }
}
