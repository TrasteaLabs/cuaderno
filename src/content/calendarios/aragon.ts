import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }

/**
 * Aragón: Orden SAN/1023/2024, de 2 de septiembre, en vigor desde el 14/09/2024. La página del Gobierno de Aragón,
 * actualizada el 06/08/2026, dice que sigue vigente (no hay orden de 2025 ni de 2026). Transcrito de
 * `docs/investigacion/vacunas-comunidades/aragon.md` (leído el 2026-11-30).
 *
 * Cohortes: rotavirus, nacidos desde el 1/8/2024; MenB, nacidos desde el 1/1/2023.
 * Rotavirus: 2 o 3 dosis según la vacuna (la tabla no nombra el producto): la 3.ª va como opcional.
 * Fuera: el rescate de MenACWY (hasta los 20 años) y de VPH en chicos, el embarazo y lo que el calendario no financia.
 */
export const ARAGON: VaccinePlan = {
  id: 'aragon',
  title: 'Calendario de Aragón',
  authority: 'Gobierno de Aragón',
  source: {
    title: 'Gobierno de Aragón · Calendario infantil unificado de vacunaciones (Orden SAN/1023/2024)',
    url: 'https://www.aragon.es/-/calendario-infantil-unificado-de-vacunaciones',
  },
  reviewedAt: '2026-11-30',
  documentYear: 2024,
  groupNotes: [
    'Hepatitis B al nacer, solo a hijos de madre portadora o sin análisis previo (se hace uno urgente): con inmunoglobulina.',
    'Hepatitis A, de 1 a 14 años, solo para nacidos en el Magreb o el África subsahariana o con un progenitor de allí: 2 dosis separadas al menos 6 meses.',
  ],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1, bornFrom: '2023-01-01' },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, bornFrom: '2024-08-01' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2, bornFrom: '2023-01-01' },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2, bornFrom: '2024-08-01' },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3, bornFrom: '2024-08-01', optional: true, note: 'Solo si la vacuna usada es de 3 dosis.' },
    { ...GRIPE, note: 'Una dosis en cada campaña de otoño-invierno. En la de 2026-27, entre los 6 meses y los 11 años.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3, bornFrom: '2023-01-01' },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2, note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2, note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, note: 'DTPa-VPI con la pauta 2+1; dTpa sin polio con la pauta 3+1.' },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, note: 'Chicas y chicos (los chicos, nacidos desde el 1 de enero de 2011).' },
    { id: 'menacwy-12', ageMonths: 144, ...MENACWY, doseNumber: 3, note: 'Si no ha recibido ninguna dosis después de los 10 años.' },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Desde el 1 de octubre de 2026. Nacidos del 1 de abril de 2026 al 31 de marzo de 2027. Nacidos del 1 de abril al 30 de septiembre de 2026: en el centro de salud. Nacidos desde el 1 de octubre de 2026: en el hospital. Cumplir 6 meses no les deja fuera.',
      source: { title: 'Gobierno de Aragón · VRS población infantil', url: 'https://www.aragon.es/salud-publica/vacunaciones/vrs-poblacion-infantil' },
    },
    flu: {
      text: 'Niños de 6 meses a 11 años (menores de 12 años a 1 de octubre de 2026). Intranasal desde los 24 meses. Vacunación escolar desde el 5 de octubre; centros de salud desde el 19 de octubre.',
      source: { title: 'Gobierno de Aragón · Gripe', url: 'https://www.aragon.es/salud-publica/vacunaciones/gripe' },
    },
  },
}
