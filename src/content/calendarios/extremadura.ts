import { HEXA, VRS, type PlannedDose, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }
const VVZ = { name: 'Varicela', covers: 'Varicela' }

const GRIPE_EX: PlannedDose = {
  id: 'gripe',
  ageMonths: 6,
  name: 'Gripe',
  covers: 'Gripe estacional',
  doseNumber: 1,
  seasonal: true,
  note: 'Una dosis en cada campaña de otoño-invierno entre los 6 meses y los 5 años. En la campaña 2026-27 la Junta amplía la edad hasta los 11 años.',
}

/**
 * Extremadura: calendario común de la Resolución de 20 de enero de 2026 (DOE n.º 18, de 28/1/2026, con efectos desde su
 * publicación). Transcrito de `docs/investigacion/vacunas-comunidades/extremadura.md` (leído el 2026-11-30). El cartel
 * del SES es de 2023 (todavía con MenC) y no se usa.
 *
 * - Rotavirus: tres dosis fijas (2, 4 y 6 meses). Neumococo 2-4-6-11, sin valencia (el DOE no la dice). MenACWY a los
 *   4 y 12 meses.
 * - Segunda dosis de triple vírica y varicela a los 4 años (tetravírica).
 * - Fuera: los rescates (VPH y MenACWY de 12 a 18 años, hepatitis B, varicela) y la hepatitis A (solo grupos de riesgo).
 * - Campaña 2026-27: solo hay nota de prensa. De VRS, el producto y las fechas; de gripe, las fechas y la edad.
 */
export const EXTREMADURA: VaccinePlan = {
  id: 'extremadura',
  title: 'Calendario de Extremadura 2026',
  authority: 'Junta de Extremadura',
  source: {
    title: 'Junta de Extremadura · Resolución de 20 de enero de 2026 por la que se actualiza el calendario de vacunaciones e inmunizaciones (DOE n.º 18, de 28/01/2026)',
    url: 'https://www.juntaex.es/documents/77055/44130806/28+enero+DOE+calendario+vacunas.pdf/51fcbacf-37dc-b599-543c-3f163048642f?t=1769599172498',
  },
  reviewedAt: '2026-11-30',
  since: '2026-01-28',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora, o no tiene la vacuna ni el cribado: en las primeras 24 horas, con inmunoglobulina, y pauta 0-2-4-11 meses.'],
  doses: [
    { ...VRS, note: 'Anticuerpo monoclonal. Una dosis en su primera temporada de VRS; los nacidos de octubre a marzo la reciben en las primeras 24-48 horas.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, note: 'Desde las 6 semanas.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2 },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3 },
    GRIPE_EX,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, ...VVZ, doseNumber: 1 },
    { id: 'tv-2', ageMonths: 48, ...TV, doseNumber: 2, note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 48, ...VVZ, doseNumber: 2, note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, note: 'Una dosis, chicas y chicos.' },
    { id: 'menacwy-12', ageMonths: 144, ...MENACWY, doseNumber: 3, note: 'Una dosis si no tiene ninguna ACWY después de los 10 años.' },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Nirsevimab (Beyfortus) a recién nacidos y lactantes, del 1 de octubre de 2026 al 31 de marzo de 2027.',
      source: { title: 'Junta de Extremadura · El SES comienza mañana la campaña de vacunación frente a los virus respiratorios en los centros de salud', url: 'https://www.juntaex.es/w/vacunas-gripe-y-covid?inheritRedirect=true' },
    },
    flu: {
      text: 'Del 15 de octubre de 2026 al 31 de enero de 2027 (se puede prorrogar a febrero), en centros de salud y consultorios. La edad recomendada se amplía hasta los 11 años, con vacuna intranasal infantil en los colegios.',
      source: { title: 'Junta de Extremadura · El SES comienza mañana la campaña de vacunación frente a los virus respiratorios en los centros de salud', url: 'https://www.juntaex.es/w/vacunas-gripe-y-covid?inheritRedirect=true' },
    },
  },
}
