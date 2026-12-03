/**
 * Calendarios de vacunación (información general, no de ella): el común y los de las 17 comunidades, Ceuta y Melilla
 * (018, D104). Investigación: docs/investigacion/vacunas.md y docs/investigacion/vacunas-comunidades/ (leída el
 * 2026-11-30). Cada enero se revisan todos (`REVISION.md`).
 */

import type { PlanId, VaccinePlan } from './calendarios/base'
import { COMUN } from './calendarios/comun'
import { ANDALUCIA } from './calendarios/andalucia'
import { ARAGON } from './calendarios/aragon'
import { ASTURIAS } from './calendarios/asturias'
import { BALEARES } from './calendarios/baleares'
import { CANARIAS } from './calendarios/canarias'
import { CANTABRIA } from './calendarios/cantabria'
import { CASTILLA_LA_MANCHA } from './calendarios/castilla-la-mancha'
import { CASTILLA_Y_LEON } from './calendarios/castilla-y-leon'
import { CATALUNA } from './calendarios/cataluna'
import { COMUNITAT_VALENCIANA } from './calendarios/comunitat-valenciana'
import { EXTREMADURA } from './calendarios/extremadura'
import { GALICIA } from './calendarios/galicia'
import { LA_RIOJA } from './calendarios/la-rioja'
import { MADRID } from './calendarios/madrid'
import { MURCIA } from './calendarios/murcia'
import { NAVARRA } from './calendarios/navarra'
import { PAIS_VASCO } from './calendarios/pais-vasco'
import { CEUTA } from './calendarios/ceuta'
import { MELILLA } from './calendarios/melilla'

export { CAMPAIGN_ASK, GRIPE, VRS } from './calendarios/base'
export { REGIONS, type PlanId, type PlannedDose, type Region, type SeasonCampaign, type VaccinePlan } from './calendarios/base'

/**
 * Todos los calendarios (018): el común del Ministerio y el de cada territorio, cada uno en su fichero de `calendarios/`
 * con su fuente y su fecha. Los ids del común y de Andalucía no cambian (`calendarios.test.ts`).
 */
export const VACCINE_PLANS: Record<PlanId, VaccinePlan> = {
  comun: COMUN,
  andalucia: ANDALUCIA,
  aragon: ARAGON,
  asturias: ASTURIAS,
  baleares: BALEARES,
  canarias: CANARIAS,
  cantabria: CANTABRIA,
  'castilla-la-mancha': CASTILLA_LA_MANCHA,
  'castilla-y-leon': CASTILLA_Y_LEON,
  cataluna: CATALUNA,
  'comunitat-valenciana': COMUNITAT_VALENCIANA,
  extremadura: EXTREMADURA,
  galicia: GALICIA,
  'la-rioja': LA_RIOJA,
  madrid: MADRID,
  murcia: MURCIA,
  navarra: NAVARRA,
  'pais-vasco': PAIS_VASCO,
  ceuta: CEUTA,
  melilla: MELILLA,
}

export const VACCINE_DISCLAIMER =
  'Calendario oficial orientativo. Las fechas exactas y cualquier cambio los decide vuestro centro de salud; manda siempre el calendario vigente de vuestra comunidad.'
