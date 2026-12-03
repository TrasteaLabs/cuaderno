import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica', bornFrom: '2024-03-01' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B', bornFrom: '2023-01-01' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const ACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const SEXTO = '6.º de Primaria (11-12 años)'

/**
 * Región de Murcia: Orden de 21 de septiembre de 2026 de la Consejería de Salud (BORM n.º 225, de 29/09/2026), en vigor
 * desde el 30/09/2026; hasta entonces rigió el de 2025. Transcrito de `docs/investigacion/vacunas-comunidades/murcia.md`
 * (leído el 2026-11-30).
 *
 * - Neumococo VNC20 con 4 dosis (2, 4, 6 y 11 meses) para nacidos desde el 1/3/2024; MenB, para nacidos desde el
 *   1/1/2023. La orden no dice qué pauta llevan los nacidos antes: no se pinta.
 * - Rotavirus: 3 dosis fijas (2, 4 y 6 meses). MenACWY a los 4 y a los 12 meses (id `menacwy-2` en la segunda).
 * - 2.ª de triple vírica y varicela a los 4 años, como tetravírica.
 * - A los 11-12 años, en el colegio (6.º de Primaria): MenACWY y VPH. Td a los 13-14 años.
 * - Campaña: la orden solo dice que se sigue ofreciendo nirsevimab (sin fechas ni cohorte; el detalle de Murciasalud
 *   es «NO VERIFICADO»), así que el VRS va a `null`. De la gripe, solo lo que dice la orden.
 */
export const MURCIA: VaccinePlan = {
  id: 'murcia',
  title: 'Calendario de Murcia 2026',
  authority: 'Región de Murcia',
  source: {
    title: 'Consejería de Salud de la Región de Murcia · Orden de 21 de septiembre de 2026 (calendario de vacunaciones e inmunizaciones 2026), BORM n.º 225',
    url: 'https://www.borm.es/services/anuncio/ano/2026/numero/4705/pdf?id=845387',
  },
  reviewedAt: '2026-11-30',
  since: '2026-09-30',
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, note: 'Tres dosis: a los 2, 4 y 6 meses.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, ...ACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2 },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3 },
    { ...GRIPE, note: 'Una dosis en cada campaña de otoño-invierno, de los 6 meses a los 11 años (nacidos en 2015 o después). Los escolares, desde los 2 años, en el colegio.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, ...ACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 48, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 2, note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 48, name: 'Varicela', covers: 'Varicela', doseNumber: 2, note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, note: 'Refuerzo.' },
    { id: 'menacwy-12', ageMonths: 132, ...ACWY, doseNumber: 3, when: SEXTO, note: 'En el colegio.' },
    { id: 'vph', ageMonths: 132, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, when: SEXTO, note: 'En el colegio. En el curso 2026-27, los nacidos en 2015, en el segundo trimestre del curso.' },
    { id: 'td-14', ageMonths: 156, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5, when: 'Entre los 13 y los 14 años', note: 'Refuerzo.' },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: null,
    flu: {
      text: 'Se mantiene la vacunación en el colegio desde los 2 años y se amplía hasta los 11 años inclusive (nacidos desde 2015), con más de 6 meses de edad.',
      source: {
        title: 'Consejería de Salud de la Región de Murcia · Orden de 21 de septiembre de 2026, BORM n.º 225',
        url: 'https://www.borm.es/services/anuncio/ano/2026/numero/4705/pdf?id=845387',
      },
    },
  },
}
