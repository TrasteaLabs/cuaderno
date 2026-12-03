import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }
const VVZ = { name: 'Varicela', covers: 'Varicela' }

/**
 * Castilla-La Mancha: calendario 2026 (Resolución de 14/11/2025 de la Dirección General de Salud Pública, DOCM de
 * 24/11/2025, con efectos desde el 1 de enero de 2026, y documento técnico de diciembre de 2025). Transcrito de
 * `docs/investigacion/vacunas-comunidades/castilla-la-mancha.md` (leído el 2026-11-30).
 *
 * - Rotavirus: tres dosis fijas (2, 4 y 6 meses). Neumococo 2-4-6-11. MenACWY a los 4 y 12 meses.
 * - Segunda dosis de triple vírica y varicela a los 4 años (puede ser tetravírica).
 * - Fuera: la varicela de los 12 años (captación de quien no la pasó) y los rescates de VPH, MenACWY, hepatitis B,
 *   triple vírica y varicela. El refuerzo de los 6 años (DTPa-VPI) puede ser dTpa sin VPI para quien llevó la
 *   pauta 2-4-6-18 meses: va en su nota, como en Aragón.
 * - La campaña de VRS 2026-27 no está verificada (las instrucciones no se encontraron): sin parte de VRS.
 */
export const CASTILLA_LA_MANCHA: VaccinePlan = {
  id: 'castilla-la-mancha',
  title: 'Calendario de Castilla-La Mancha 2026',
  authority: 'Gobierno de Castilla-La Mancha',
  source: {
    title: 'Consejería de Sanidad (SESCAM) · Calendario de Vacunaciones de Castilla-La Mancha 2026',
    url: 'https://sanidad.castillalamancha.es/ciudadanos/vacunacion/calendario-vacunaciones',
  },
  reviewedAt: '2026-11-30',
  since: '2026-01-01',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora o no se sabe: en las primeras 24 horas, con inmunoglobulina, y pauta final de 4 dosis.'],
  doses: [
    { ...VRS, note: 'Anticuerpo monoclonal. Una dosis en su primera temporada de VRS; cada año se publican las instrucciones.' },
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
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3 },
    GRIPE,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, ...VVZ, doseNumber: 1 },
    { id: 'tv-2', ageMonths: 48, ...TV, doseNumber: 2, note: 'Puede ponerse junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 48, ...VVZ, doseNumber: 2, note: 'Puede ponerse junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, note: 'dTpa sin polio para quien llevó la pauta de 2, 4, 6 y 18 meses.' },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, note: 'Una dosis, chicas y chicos.' },
    { id: 'menacwy-12', ageMonths: 144, ...MENACWY, doseNumber: 3, note: 'Una dosis si no ha recibido ninguna ACWY después de los 10 años.' },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: null,
    flu: {
      text: 'Desde el 1 de octubre de 2026 hasta el 31 de marzo de 2027. Niños de 6 meses a 7 años, ambos incluidos; de 24 meses a 7 años, con vacuna intranasal.',
      source: { title: 'Consejería de Sanidad · Frente a la gripe VACÚNATE. Campaña de vacunación 2026/2027', url: 'https://sanidad.castillalamancha.es/ciudadanos/protege-tu-salud/frente-la-gripe-protegete/campana-de-vacunacion-frente-a-la-gripe' },
    },
  },
}
