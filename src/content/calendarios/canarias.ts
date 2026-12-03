import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }

/**
 * Canarias: Orden de 22 de junio de 2026 (BOC nº 140, de 14/7/2026), en vigor desde el día siguiente a su publicación;
 * deroga la de 24 de mayo de 2024. La página del Servicio Canario de la Salud dice «20 de junio»: manda el BOC.
 * Transcrito de `docs/investigacion/vacunas-comunidades/canarias.md` (leído el 2026-11-30).
 *
 * Rotavirus: 2 o 3 dosis según el producto (la orden no lo nombra): la 3.ª va como opcional.
 * Fuera: el rescate de VPH (13 a 20 años), MenACWY, hepatitis B, VPI, MenB, neumococo y Hib en menores de 5, el Td o
 * Tdpa «para completar» de los 15 a los 18 años y el embarazo.
 */
export const CANARIAS: VaccinePlan = {
  id: 'canarias',
  title: 'Calendario de Canarias 2026',
  authority: 'Gobierno de Canarias',
  source: {
    title: 'Consejería de Sanidad · Orden de 22 de junio de 2026 por la que se aprueba el calendario de vacunaciones e inmunizaciones de Canarias (BOC nº 140)',
    url: 'https://sede.gobiernodecanarias.org/boc/boc-a-2026-140-2482.pdf',
  },
  reviewedAt: '2026-11-30',
  since: '2026-07-15',
  groupNotes: [
    'Hepatitis B al nacer, solo a hijos de madre portadora o con estado desconocido: en las primeras 12-24 horas, con inmunoglobulina.',
    'Hepatitis A, de 12 meses a 18 años, solo para quien viaja a una zona endémica: 2 dosis separadas al menos 6 meses.',
  ],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1 },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2 },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3, optional: true, note: 'Solo si la vacuna usada es de 3 dosis.' },
    { ...GRIPE, note: 'Una dosis en cada campaña de otoño-invierno, de los 6 meses a los 5 años.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2, note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2, note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1 },
    { id: 'menacwy-12', ageMonths: 144, ...MENACWY, doseNumber: 3 },
    { id: 'tdpa-14', ageMonths: 168, name: 'Tdpa', covers: 'Tétanos, difteria y tos ferina', doseNumber: 5, note: 'Sustituye a la Td.' },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Del 21 de septiembre de 2026 al 31 de marzo de 2027 (en el hospital, desde el 1 de octubre). Nacidos del 1 de abril al 30 de septiembre de 2026: en atención primaria. Nacidos del 1 de octubre de 2026 al 31 de marzo de 2027: antes del alta de la maternidad.',
      source: { title: 'Dirección General de Salud Pública · Recomendaciones de inmunización infantil frente al VRS con nirsevimab 2026-27', url: 'https://www3.gobiernodecanarias.org/sanidad/scs/content/bbe5d2a8-c24c-11f1-ac5f-2db5d5923956/RecomendacionesVRS_Infantil_NIRSEVIMAB.pdf' },
    },
    flu: {
      text: 'Niños de 6 meses a 5 años. De 2 a 5 años, intranasal; de 6 a 23 meses, inyectada. Vacunación escolar (3 a 5 años) desde el 5 de octubre; el resto, desde el 19 de octubre.',
      source: { title: 'Dirección General de Salud Pública · Recomendaciones de vacunación frente a la gripe 2026-27', url: 'https://www3.gobiernodecanarias.org/sanidad/scs/content/d51e311f-ba58-11f1-a38c-b3f8d30d91f2/RecomendacionesVacunacionGRIPE.pdf' },
    },
  },
}
