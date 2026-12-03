import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const ACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }

/**
 * País Vasco: calendario vacunal infantil de Euskadi 2026 (Departamento de Salud, 5.ª edición de noviembre de 2025).
 * Transcrito de `docs/investigacion/vacunas-comunidades/pais-vasco.md` (leído el 2026-11-30).
 *
 * - MenACWY a los 4 y a los 12 meses, en lugar de MenC (cambio de 2026): ids `menacwy-1` y `menacwy-2`.
 * - Rotavirus: 3 dosis fijas (2, 4 y 6 meses). El calendario no dice la valencia del neumococo ni el producto del MenB.
 * - 2.ª de triple vírica y varicela a los 4 años, en dos vacunas.
 * - A los 16 años, dTpa en la vacunación escolar (desde el 1/1/2026; antes, Td): id `tdpa-14`, el de la dTpa del
 *   refuerzo de adolescente (el calendario no tiene id propio para los 16).
 * - Hepatitis A (familias de países de alta endemia): nota de grupo. BCG y los rescates de VPH no entran.
 * - Campaña: la de VRS está en el documento 2026-27. De la gripe infantil solo consta la edad (6-59 meses), sin
 *   fechas («NO VERIFICADO»): `null`.
 */
export const PAIS_VASCO: VaccinePlan = {
  id: 'pais-vasco',
  title: 'Calendario del País Vasco 2026',
  authority: 'Gobierno Vasco',
  source: {
    title: 'Gobierno Vasco (Departamento de Salud) · Calendario vacunal infantil de Euskadi 2026',
    url: 'https://www.euskadi.eus/contenidos/informacion/salud_infancia_vacunacion/es_def/adjuntos/2026/Calendario-vacunal-infantil-2026.pdf',
  },
  reviewedAt: '2026-11-30',
  groupNotes: ['Hepatitis A: la reciben de forma sistemática los niños de familias procedentes de países de alta endemia, hayan nacido en Euskadi o no.'],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, note: 'Tres dosis: a los 2, 4 y 6 meses.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, ...ACWY, doseNumber: 1, note: 'Vacuna conjugada tetravalente.' },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3 },
    GRIPE,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-3', ageMonths: 11, ...VNC, doseNumber: 3 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, ...ACWY, doseNumber: 2, note: 'Vacuna conjugada tetravalente.' },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 48, ...TV, doseNumber: 2 },
    { id: 'vvz-2', ageMonths: 48, name: 'Varicela', covers: 'Varicela', doseNumber: 2 },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, note: 'Una dosis, chicas y chicos. En 6.º de Primaria.' },
    { id: 'menacwy-12', ageMonths: 144, ...ACWY, doseNumber: 3 },
    { id: 'tdpa-14', ageMonths: 192, name: 'dTpa', covers: 'Tétanos, difteria y tos ferina', doseNumber: 5, note: 'A los 16 años, en la vacunación escolar. Desde el 1 de enero de 2026 sustituye a la Td.' },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'La campaña va del 14 de septiembre de 2026 al 31 de marzo de 2027. Nacidos del 14 de septiembre de 2026 al 31 de marzo de 2027: una dosis tras nacer. Nacidos del 1 de julio al 13 de septiembre de 2026: una dosis al inicio de la campaña. Se pone en centros públicos (hospital y atención primaria) y en privados autorizados.',
      source: { title: 'Gobierno Vasco · Inmunización frente al VRS en población infantil. Temporada 2026-2027', url: 'https://www.euskadi.eus/contenidos/informacion/vacunas_info_profesionales/es_def/adjuntos/2026/temporada20262027_-VRS.pdf' },
    },
    flu: null,
  },
}
