import { COMUN } from './comun'
import type { VaccinePlan } from './base'

/**
 * Ceuta: su Consejería solo tiene publicado el calendario de 2025, que además se contradice (MenB a los 12 años en el
 * cuadro y no en la nota; MenACWY a los 2-4 o a los 4-12 meses), e INGESA no publica uno propio
 * (`docs/investigacion/vacunas-comunidades/ceuta.md`, leído el 2026-11-30). Decisión del plan 018: Ceuta enseña el
 * calendario común con un aviso que lo dice y enlaza la página de su Consejería. La campaña de gripe 2026-27 sí está
 * publicada; la de VRS, no («NO VERIFICADO»).
 */
export const CEUTA: VaccinePlan = {
  ...COMUN,
  id: 'ceuta',
  // La fecha de lectura de la investigación de Ceuta (la del común es la suya).
  reviewedAt: '2026-11-30',
  warning: {
    text: 'Ceuta solo tiene publicado el calendario de 2025. Mientras tanto veis el común; vuestro centro de salud os dirá el de Ceuta.',
    url: 'https://www.ceuta.es/ceuta/programas/calendario-vacunaciones',
  },
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: null,
    flu: {
      text: 'Desde el 30 de octubre de 2026. Niños de 6 meses a 4 años, en el Hospital Militar (sin cita), en los centros de salud de INGESA y en centros privados autorizados.',
      source: { title: 'Ciudad Autónoma de Ceuta · Campañas de vacunación frente a la gripe y la COVID-19, temporada 2026-2027', url: 'https://www.ceuta.es/ceuta/campanas/6222-vacunacion-gripe-covid-2026' },
    },
  },
}
