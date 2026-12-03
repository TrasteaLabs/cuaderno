import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const ACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const HA = { name: 'Hepatitis A', covers: 'Hepatitis A' }

/**
 * Melilla: Orden n.º 3567, de 9 de diciembre de 2025, de actualización del calendario vacunal 2026, con su Anexo I
 * (BOME n.º 6335, de 12/12/2025). Transcrito de `docs/investigacion/vacunas-comunidades/melilla.md` (leído el
 * 2026-11-30).
 *
 * - Neumococo 3+1 (2, 4, 6 y 11 meses). MenACWY a los 4 y a los 12 meses, en lugar de MenC. Hepatitis A a los 15 y 24
 *   meses. Rotavirus: la 3.ª solo si la vacuna es de 3 dosis.
 * - 2.ª de triple vírica y varicela a los 3 años, como tetravírica (novedad de 2026).
 * - VPH a los 12 años: el cuadro no dice cuántas dosis; va una. La varicela a los 12 años, solo si no la pasó ni está
 *   vacunado, es un rescate y no entra.
 * - Campaña: la orden no tiene documento de VRS 2026-27 y la nota del cuadro es ambigua, y las fechas de la gripe no
 *   están publicadas («NO VERIFICADO»): las dos partes van a `null`.
 */
export const MELILLA: VaccinePlan = {
  id: 'melilla',
  title: 'Calendario de Melilla 2026',
  authority: 'Ciudad Autónoma de Melilla',
  source: {
    title: 'Ciudad Autónoma de Melilla · Orden n.º 3567 de actualización del calendario vacunal 2026, Anexo I (BOME n.º 6335)',
    url: 'https://www.melilla.es/melillaPortal/RecursosWeb/DOCUMENTOS/1/4_32473_1.pdf',
  },
  reviewedAt: '2026-11-30',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora: pauta 0, 1 y 6 meses.'],
  doses: [
    // La nota (e) del cuadro sobre el VRS es ambigua (edad o fecha de nacimiento): queda la general del común.
    VRS,
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1 },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, ...ACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2 },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3, optional: true, note: 'Solo si la vacuna usada es de 3 dosis.' },
    { ...GRIPE, note: 'Una dosis por temporada, de los 6 meses a los 17 años: intramuscular de 6 a 24 meses; intranasal o intramuscular de 24 meses a 17 años.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, ...ACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'ha-1', ageMonths: 15, ...HA, doseNumber: 1 },
    { id: 'ha-2', ageMonths: 24, ...HA, doseNumber: 2 },
    { id: 'tv-2', ageMonths: 36, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 2, note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2, note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1 },
    { id: 'menacwy-12', ageMonths: 144, ...ACWY, doseNumber: 3 },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: null,
    flu: null,
  },
}
