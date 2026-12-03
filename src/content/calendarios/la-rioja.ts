import { HEXA, VRS, type PlannedDose, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }
const VVZ = { name: 'Varicela', covers: 'Varicela' }
const PRIMERO = '1.º de Primaria (6-7 años)'
const SEXTO = '6.º de Primaria (11-12 años)'

const GRIPE_LR: PlannedDose = {
  id: 'gripe',
  ageMonths: 6,
  name: 'Gripe',
  covers: 'Gripe estacional',
  doseNumber: 1,
  seasonal: true,
  note: 'Una dosis en la campaña de otoño-invierno 2026-27 entre los 6 meses y los 13 años. De 6 a 23 meses, inyectable; desde los 24 meses, intranasal; de 3 a 13 años, también en el colegio.',
}

/**
 * La Rioja: el cartel de junio de 2024 («Calendario de inmunización a lo largo de toda la vida de La Rioja»), que
 * Rioja Salud sigue dando como vigente en 2026; no existe uno «2026». Lo completan el documento de cohortes de julio de
 * 2026 y los protocolos de VRS, gripe, VPH y vacunación escolar de 2026-27. Transcrito de
 * `docs/investigacion/vacunas-comunidades/la-rioja.md` (leído el 2026-11-30).
 *
 * Cohortes (documento de julio de 2026): MenACWY a los 4 meses, desde marzo de 2024; a los 12 meses, desde marzo de
 * 2022 (el documento no da el día: se toma el 1); MenB desde el 1/1/2023; rotavirus desde el 1/5/2024. El neumococo
 * de 15 valencias, desde el 1/3/2024, va en la nota (la dosis es la misma para todos).
 * - Rotavirus de 2 dosis (Rotarix). Neumococo 2-4-11. MenACWY a los 4 y 12 meses.
 * - Segunda dosis de triple vírica y varicela a los 3 años. Las dosis escolares van por curso.
 * - Fuera: la varicela de los 11-12 años (solo a quien no la pasó ni está vacunado) y los rescates de VPH.
 */
export const LA_RIOJA: VaccinePlan = {
  id: 'la-rioja',
  title: 'Calendario de La Rioja',
  authority: 'Gobierno de La Rioja',
  source: {
    title: 'Rioja Salud · Calendario de inmunización a lo largo de toda la vida de La Rioja (cartel de junio de 2024, vigente en 2026)',
    url: 'https://www.riojasalud.es/salud-publica-consumo/epidemiologia/vacunaciones/calendario-de-inmunizacion-de-la-rioja',
  },
  reviewedAt: '2026-11-30',
  documentYear: 2024,
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora: en las primeras 24 horas, con inmunoglobulina.'],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1, note: 'Vacuna de 15 valencias para los nacidos desde el 1 de marzo de 2024.' },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1, bornFrom: '2023-01-01' },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, bornFrom: '2024-05-01', note: 'Dos dosis.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2, bornFrom: '2023-01-01' },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1, bornFrom: '2024-03-01' },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2, bornFrom: '2024-05-01' },
    GRIPE_LR,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-3', ageMonths: 11, ...VNC, doseNumber: 3 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3, bornFrom: '2023-01-01' },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2, bornFrom: '2022-03-01' },
    { id: 'vvz-1', ageMonths: 15, ...VVZ, doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2 },
    { id: 'vvz-2', ageMonths: 36, ...VVZ, doseNumber: 2 },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, when: PRIMERO },
    { id: 'vph', ageMonths: 132, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, when: SEXTO, note: 'Una dosis, chicas y chicos.' },
    { id: 'menacwy-12', ageMonths: 132, ...MENACWY, doseNumber: 3, when: SEXTO },
    { id: 'td-14', ageMonths: 156, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5, when: '2.º de ESO (13-14 años)' },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Nacidos del 1 de abril de 2026 al 31 de marzo de 2027. Nacidos del 1 de octubre de 2026 al 31 de marzo de 2027: en el hospital, en las primeras 24-48 horas y antes del alta. Nacidos del 1 de abril al 30 de septiembre de 2026: en atención primaria, en octubre de 2026.',
      source: { title: 'Gobierno de La Rioja · Inmunización frente al VRS en población infantil en La Rioja. Campaña 2026-2027', url: 'https://www.riojasalud.es/files/content/salud-publica-consumo/epidemiologia/vacunaciones/Protocolo%20NIRSEVIMAB%202026-2027.pdf' },
    },
    flu: {
      text: 'Niños de 6 meses a 13 años (nacidos en 2013 o después). En el colegio, de los 3 a los 13 años, desde la última semana de septiembre; los menores de 3 años, desde la primera semana de octubre.',
      source: { title: 'Gobierno de La Rioja · Protocolo Campaña de vacunación Gripe 2026-2027', url: 'https://www.riojasalud.es/salud-publica-consumo/epidemiologia/vacunaciones/campana-de-vacunacion-frente-a-gripe' },
    },
  },
}
