import type { Region } from '../calendarios/base'
import type { ProcedureTemplate } from '../procedures'

/**
 * Ayudas y trámites por territorio (019): el Estado y cada comunidad o ciudad autónoma, un fichero cada uno, como los
 * calendarios de vacunas (018). Detalle y fuentes en `docs/investigacion/ayudas-comunidades/`. Solo entra lo
 * comprobado en la fuente oficial; la app no dice si os toca: pone los requisitos publicados.
 *
 * Cada ayuda que la familia decide pedir se guarda como un trámite (`procedure`) con `templateId` = id de la ayuda:
 * así tiene estado, notas, archivos, plazo y avisos, y se sincroniza. Por eso los ids no cambian nunca y son únicos
 * entre todos los territorios (una familia que se muda conserva lo apuntado).
 */

/** De quién es una ficha: del Estado o de un territorio (el nivel municipal ya no existe, 019). */
type AidLevel = 'espana' | Region

/** Territorio histórico del País Vasco: el IRPF y sus deducciones son de cada Diputación Foral. */
export const TERRITORIES = ['alava', 'bizkaia', 'gipuzkoa'] as const
export type Territory = (typeof TERRITORIES)[number]
export const TERRITORY_NAMES: Record<Territory, string> = { alava: 'Álava', bizkaia: 'Bizkaia', gipuzkoa: 'Gipuzkoa' }

/** Comunidades con IRPF propio: allí no valen las fichas fiscales del Estado marcadas `notForal`. */
export const FORAL_REGIONS: readonly Region[] = ['pais-vasco', 'navarra']

export type AidWho = 'madre' | 'padre' | 'ambos' | 'familia'
export type AidGroup = 'nacer' | 'mes' | 'renta' | 'trabajo' | 'salud' | 'autonomos' | 'casos'

export interface Source {
  title: string
  url: string
}

export interface AidGuide {
  id: string
  title: string
  group: AidGroup
  level: AidLevel
  /** Solo en un territorio histórico del País Vasco (deducciones forales de su Diputación). */
  territory?: Territory
  who: AidWho
  /** La cifra, corta: «500 € una vez», «de 300 a 720 € al año». */
  amount: string
  /**
   * Si la cuantía depende de algo (orden del hijo, renta, tamaño del municipio): los tramos tal como los publica la
   * fuente, uno por línea («Primer hijo: 300 €»). La app no calcula cuál os toca.
   */
  amounts?: string[]
  /**
   * Si la cifra cambia con la fecha de nacimiento (el permiso por nacimiento: 19 o 20 semanas desde el 26/11/2026):
   * la que vale en cada periodo, con los dos extremos incluidos. La app enseña la de su fecha (`amountFor`).
   */
  byBirth?: { from?: string; to?: string; amount: string }[]
  /** Qué es, en dos o tres frases. */
  what: string
  /** Requisitos publicados, para valorar si os toca. */
  requirements: string[]
  /** Cómo se pide, paso a paso. */
  how: string[]
  documents?: string[]
  /** Cuándo: plazo o momento. */
  when: string
  /** Plazo fijo (convocatorias). */
  deadline?: string
  /** Plazo en días desde el nacimiento. */
  deadlineDays?: number
  /** Pasado ese plazo se puede pedir igual, cobrando menos (028). */
  lateOk?: boolean
  /** Desde qué edad (meses) se puede pedir. */
  fromMonths?: number
  /** Solo para los nacidos en este periodo (ambos incluidos). */
  birthWindow?: { from: string; to: string }
  /** Compatibilidades, incompatibilidades, impuestos, años que se repite, permanencia y avisos. */
  notes?: string[]
  /** Convocatoria cerrada o pendiente, con su año a la vista: «Abre cada año; la de 2026, cerrada». */
  closed?: string
  /** Cerrada en plazo ordinario pero con otro abierto: el último día en que aún se puede pedir. */
  stillOpen?: string
  /** Quién la da, si no es la administración de su nivel (las municipales retiradas). */
  authority?: string
  /** Ficha fiscal del Estado que no se aplica con IRPF foral (País Vasco y Navarra). */
  notForal?: boolean
  /** Ya no se propone (municipal, extinguida): solo pinta el trámite de quien la apuntó. Dice por qué. */
  retired?: string
  /** Enlace directo a la tramitación. */
  applyUrl?: string
  applyLabel?: string
  /** Página oficial con la información. */
  infoUrl: string
  sources: Source[]
}

/** Cómo se hace un trámite general en un territorio: lo que cambia respecto a la plantilla general. */
type ProcedureOverride = Partial<Pick<ProcedureTemplate, 'title' | 'when' | 'where' | 'documents' | 'notes' | 'url' | 'source' | 'deadlineDays'>>

export interface AidNote {
  title: string
  text: string
}

/** Las ayudas de un nivel (el Estado o un territorio), con su fecha de revisión. */
export interface AidSet {
  level: AidLevel
  /** Quién las da, para la etiqueta de cada fila: «Estado», «Junta de Andalucía», «Gobierno Vasco»… */
  authority: string
  aidsReviewedAt: string
  aids: AidGuide[]
  /** Lo que conviene saber de todas las de este nivel. */
  notes?: AidNote[]
}

/** Un territorio: sus ayudas y cómo se hacen allí los trámites generales. */
export interface TerritoryContent extends AidSet {
  level: Region
  /** País Vasco: el organismo de cada territorio histórico (las deducciones forales). */
  territoryAuthority?: Record<Territory, string>
  proceduresReviewedAt: string
  /** Por id de plantilla general (`procedures.ts`): cómo se hace aquí. */
  procedures?: Record<string, ProcedureOverride>
  /**
   * El servicio de salud del territorio, si su página está verificada: los trámites de salud sin versión propia
   * enlazan aquí («lo organiza vuestro servicio de salud»), sin inventar plazos.
   */
  healthService?: Source
}
