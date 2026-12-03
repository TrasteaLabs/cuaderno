import development from './development.json'
import feeding from './feeding.json'
import play from './play.json'
import prep from './feedingPrep.json'
import sleep from './sleep.json'
import who from './who-girls.json'
import { AID_TERRITORIES, ESTADO } from './aids'
import { ALARMS_REVIEWED_AT } from './alarms'
import type { Region } from './calendarios/base'
import { PROCEDURES_REVIEWED_AT } from './procedures'
import { VACCINE_PLANS, type PlanId } from './vaccines'

/**
 * El contenido que caduca (C5, D77): cada bloque de información general con la fecha de su módulo
 * (nunca copiada a mano) y cuándo se revisa. Los de «enero» cambian con el año (el calendario de
 * vacunas, las ayudas y los trámites de cada territorio); los de «septiembre», las campañas de VRS y gripe de
 * cada territorio; los demás, al año de su fecha. El calendario para leer es REVISION.md, aquí al lado;
 * un test exige que diga lo mismo.
 */
export type ContentBlockId = `vacunas-${PlanId}` | `campana-${PlanId}` | 'ayudas-estado' | `ayudas-${Region}` | 'desarrollo' | 'crecimiento' | 'alimentacion' | 'sueno' | 'tramites-estado' | `tramites-${Region}` | 'alarmas' | 'juego'

export interface ContentBlock {
  id: ContentBlockId
  /** En minúscula, para ir dentro de una frase: «vacunas y sueño». */
  label: string
  /** Fecha ISO (AAAA-MM-DD). */
  reviewedAt: string
  every: 'enero' | 'septiembre' | 'anual'
}

const PLAN_IDS = Object.keys(VACCINE_PLANS) as PlanId[]
const AID_REGIONS = Object.keys(AID_TERRITORIES) as Region[]

export const CONTENT_BLOCKS: ContentBlock[] = [
  // Un calendario y una campaña por cada territorio (018, D104), en el orden de VACCINE_PLANS.
  ...PLAN_IDS.map((id): ContentBlock => ({ id: `vacunas-${id}`, label: 'vacunas', reviewedAt: VACCINE_PLANS[id].reviewedAt, every: 'enero' })),
  ...PLAN_IDS.map((id): ContentBlock => ({ id: `campana-${id}`, label: 'campañas de vacunas', reviewedAt: VACCINE_PLANS[id].campaign!.reviewedAt, every: 'septiembre' })),
  // Las ayudas del Estado y las de cada territorio (019, D105).
  { id: 'ayudas-estado', label: 'ayudas', reviewedAt: ESTADO.aidsReviewedAt, every: 'enero' },
  ...AID_REGIONS.map((r): ContentBlock => ({ id: `ayudas-${r}`, label: 'ayudas', reviewedAt: AID_TERRITORIES[r].aidsReviewedAt, every: 'enero' })),
  { id: 'desarrollo', label: 'desarrollo', reviewedAt: development.reviewedAt, every: 'anual' },
  // Las tablas de la OMS no cambian: la fecha es la de la consulta.
  { id: 'crecimiento', label: 'crecimiento', reviewedAt: who.source.retrievedAt, every: 'anual' },
  // Dos JSON (las etapas y la preparación): cuenta el más antiguo.
  { id: 'alimentacion', label: 'alimentación', reviewedAt: [feeding.reviewedAt, prep.reviewedAt].sort()[0], every: 'anual' },
  { id: 'sueno', label: 'sueño', reviewedAt: sleep.reviewedAt, every: 'anual' },
  // Los trámites del Estado y la versión de cada territorio (019, D105).
  { id: 'tramites-estado', label: 'trámites', reviewedAt: PROCEDURES_REVIEWED_AT, every: 'enero' },
  ...AID_REGIONS.map((r): ContentBlock => ({ id: `tramites-${r}`, label: 'trámites', reviewedAt: AID_TERRITORIES[r].proceduresReviewedAt, every: 'enero' })),
  // Las señales de alarma del asistente (005, D89), desde la investigación de la fiebre: no son una guía (D79).
  { id: 'alarmas', label: 'señales de alarma', reviewedAt: ALARMS_REVIEWED_AT, every: 'anual' },
  // Las ideas de juego de 0 a 36 meses (010): la investigación está en docs/investigacion/juego.*.
  { id: 'juego', label: 'ideas de juego', reviewedAt: play.reviewedAt, every: 'anual' },
]

/** El mes de la próxima revisión, «2027-01»: el enero o el septiembre siguientes, o el mismo mes del año siguiente. */
export function nextReview(b: Pick<ContentBlock, 'reviewedAt' | 'every'>): string {
  const [y, m] = b.reviewedAt.split('-')
  if (b.every === 'enero') return `${Number(y) + 1}-01`
  if (b.every === 'septiembre') return `${Number(m) < 9 ? Number(y) : Number(y) + 1}-09`
  return `${Number(y) + 1}-${m}`
}
