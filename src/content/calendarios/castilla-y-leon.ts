import { HEXA, VRS, type PlannedDose, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }
const VVZ = { name: 'Varicela', covers: 'Varicela' }

const GRIPE_CYL: PlannedDose = {
  id: 'gripe',
  ageMonths: 6,
  name: 'Gripe',
  covers: 'Gripe estacional',
  doseNumber: 1,
  seasonal: true,
  note: 'Una dosis en cada campaña de otoño-invierno entre los 6 meses y los 11 años. De 2 a 11 años, preferentemente intranasal.',
}

/**
 * Castilla y León: calendario 2026 (Orden SAN/209/2026, BOCyL de 6/3/2026, con efectos desde el 1 de abril de 2026).
 * Transcrito de `docs/investigacion/vacunas-comunidades/castilla-y-leon.md` (leído el 2026-11-30).
 *
 * - Rotavirus a los 2, 3 y 4 meses; la 3.ª, a los 4, va como opcional («pauta de dos o tres dosis en función de la
 *   vacuna»). Neumococo 2-4-6-11. MenACWY a los 4 y 12 meses.
 * - Segunda dosis de triple vírica y varicela a los 3 años (tetravírica).
 * - Fuera: la varicela de los 12 años (solo a quien no la pasó ni está vacunado) y el rescate de VPH de los 14 a los 18.
 */
export const CASTILLA_Y_LEON: VaccinePlan = {
  id: 'castilla-y-leon',
  title: 'Calendario de Castilla y León 2026',
  authority: 'Junta de Castilla y León',
  source: {
    title: 'Consejería de Sanidad · Calendario de vacunaciones e inmunizaciones para toda la vida, Castilla y León 2026 (Orden SAN/209/2026)',
    url: 'https://www.saludcastillayleon.es/profesionales/es/vacunaciones/nuevo-calendario-vacunaciones-inmunizaciones-toda-vida-cast',
  },
  reviewedAt: '2026-11-30',
  since: '2026-04-01',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora: en las primeras 24 horas, con inmunoglobulina, y pauta final 0-2-4-11 meses.'],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS, a los nacidos del 1 de abril al 31 de marzo siguiente.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 3, ...RV, doseNumber: 2 },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1 },
    { id: 'rv-3', ageMonths: 4, ...RV, doseNumber: 3, optional: true, note: 'Solo si la vacuna usada es de 3 dosis.' },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    GRIPE_CYL,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, ...VVZ, doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2, note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 36, ...VVZ, doseNumber: 2, note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, note: 'Una dosis, chicas y chicos.' },
    { id: 'menacwy-12', ageMonths: 144, ...MENACWY, doseNumber: 3 },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Desde el 1 de octubre de 2026. Nacidos del 1 de octubre de 2026 al 31 de marzo de 2027: en el hospital, al nacer. Nacidos de abril a septiembre de 2026: en el centro de salud, preferiblemente en octubre.',
      source: { title: 'Junta de Castilla y León · Inmunización frente a VRS. Campaña 2026-2027. Resumen para profesionales sanitarios', url: 'https://www.saludcastillayleon.es/profesionales/es/vacunaciones/campana-inmunizacion-frente-vrs-nirsevimab-poblacion-17dc04.ficheros/3440247-Resumen%20Profesionales%20VRS%20ni%C3%B1os%202026-27_V2.pdf' },
    },
    flu: {
      text: 'Desde el 1 de octubre de 2026. Niños de 6 meses a 11 años, ambos incluidos; de 2 a 11 años, preferentemente con vacuna intranasal.',
      source: { title: 'Junta de Castilla y León · Instrucción conjunta sobre las campañas frente a gripe, COVID-19 y VRS en población infantil, 2026-2027', url: 'https://www.saludcastillayleon.es/profesionales/es/vacunaciones/campana-vacunacion-frente-gripe-covid-19-temporada-2026-202.ficheros/3423311-Instruccion%20CONJUNTA%20campa%C3%B1a%20virus%20respiratorios_GRIPE-COVID-NIRSE%202026-2027_sin%20metadata.pdf' },
    },
  },
}
