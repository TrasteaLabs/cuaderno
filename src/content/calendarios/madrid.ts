import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC15)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }

/**
 * Comunidad de Madrid: documento técnico «Calendario de vacunación e inmunización para toda la vida 2026» de la
 * Dirección General de Salud Pública, vigente desde el 01/01/2026. Transcrito de
 * `docs/investigacion/vacunas-comunidades/madrid.md` (leído el 2026-11-30).
 *
 * - MenB: nacidos desde el 1/11/2022. Rotavirus (2 dosis): nacidos desde el 1/8/2024.
 * - MenC a los 4 meses y MenACWY a los 12 (desde el 1/1/2026 sustituye a MenC; id `menacwy-2`, ver `base.ts`).
 * - 2.ª de triple vírica y varicela a los 3 años, como tetravírica (desde el 1/1/2025; antes, a los 4). La
 *   investigación no da fecha de corte por nacimiento: no se pinta cohorte.
 * - A los 14 años, dTpa en lugar de Td (desde el 1/1/2025): id `tdpa-14`.
 * - La hepatitis A no es rutinaria (solo grupos de riesgo): no entra. Los rescates tampoco.
 */
export const MADRID: VaccinePlan = {
  id: 'madrid',
  title: 'Calendario de Madrid 2026',
  authority: 'Comunidad de Madrid',
  source: {
    title: 'Comunidad de Madrid · Calendario de vacunación e inmunización para toda la vida 2026 (Documento técnico)',
    url: 'https://gestiona3.madrid.org/bvirtual/BVCM051747.pdf',
  },
  reviewedAt: '2026-11-30',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora (AgHBs+) o no se sabe: en las primeras 24 horas, con inmunoglobulina.'],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1, bornFrom: '2022-11-01' },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, bornFrom: '2024-08-01', note: 'Dos dosis. La primera, mejor entre las 6 y las 12 semanas de vida.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2, bornFrom: '2022-11-01', note: 'A los 4 meses son 4 inyecciones, dos en cada muslo.' },
    { id: 'menc-1', ageMonths: 4, name: 'Meningococo C', covers: 'Meningococo C', doseNumber: 1, note: 'Una única dosis de MenC.' },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2, bornFrom: '2024-08-01' },
    { ...GRIPE, note: 'Una dosis en cada campaña de otoño-invierno desde los 6 meses. En la campaña 2026-27, hasta los 7 años.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-3', ageMonths: 11, ...VNC, doseNumber: 3 },
    { id: 'tv-1', ageMonths: 12, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3, bornFrom: '2022-11-01' },
    // «Desde el 1/1/2026 sustituye a MenC» es fecha de vacunación: la reciben quienes cumplen 12 meses desde entonces.
    { id: 'menacwy-2', ageMonths: 12, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 1, bornFrom: '2025-01-01', note: 'Desde el 1 de enero de 2026 sustituye a la MenC de esta edad. Quien ya recibió MenC a partir de los 12 meses no necesita otra dosis.' },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 2, note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2, note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, note: 'Refuerzo. Si siguió la pauta 3+1, es dTpa.' },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1 },
    { id: 'menacwy-12', ageMonths: 144, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 2 },
    { id: 'tdpa-14', ageMonths: 168, name: 'dTpa', covers: 'Tétanos, difteria y tos ferina', doseNumber: 5, note: 'Refuerzo. Desde el 1 de enero de 2025 sustituye a la Td.' },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Del 1 de octubre de 2026 al 31 de marzo de 2027. Nacidos del 1 de abril al 30 de septiembre de 2026: con autocita en 9 hospitales (12 de Octubre, Niño Jesús, Gregorio Marañón, La Paz, Puerta de Hierro, Móstoles, Sureste, Henares e Infanta Cristina), con días sin cita hasta el 15 de noviembre. Nacidos del 1 de octubre de 2026 al 31 de marzo de 2027: en el hospital donde nacen, antes del alta, o después con autocita. Ayuda: 900 102 112.',
      source: { title: 'Comunidad de Madrid · Virus respiratorio sincitial (VRS)', url: 'https://www.comunidad.madrid/servicios/salud/virus-respiratorio-sincitial-vrs' },
    },
    flu: {
      text: 'Del 5 de octubre de 2026 al 31 de enero de 2027. Niños de 6 meses a 7 años inclusive, en centros de salud, hospitales, centros municipales y centros privados acreditados.',
      source: { title: 'Comunidad de Madrid · Gripe', url: 'https://www.comunidad.madrid/servicios/salud/gripe' },
    },
  },
}
