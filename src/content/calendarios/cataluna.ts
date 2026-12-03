import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const SEXTO = '6.º de Primaria (11-12 años)'
const RV_RANGE = 'Entre los 2 y los 6 meses'

/**
 * Cataluña: el calendario de 2025 (Ordre SLT/261/2024, cartel de enero de 2025), que el Departament de Salut declara
 * vigente en 2026 en Canal Salut («Calendari vigent el 2026»). Transcrito de
 * `docs/investigacion/vacunas-comunidades/cataluna.md` (leído el 2026-11-30); las fuentes están en catalán.
 *
 * - Rotavirus: nacidos desde el 1/1/2025; la 1.ª a los 2 meses y el resto entre los 2 y los 6, según la vacuna
 *   (el cartel no dice cuál ni cuántas dosis: la 3.ª va como opcional, como en el común).
 * - Neumococo 2-4-11 sin valencia (el cartel no la dice). MenC a los 4 meses; MenACWY a los 12, con el id del hueco
 *   de los 12 meses (`menacwy-2`, ver `base.ts`).
 * - Hepatitis A a los 15 meses y a los 6 años. A los 11-12 años, en la escuela (6.º de Primaria): dTpa (en lugar de la
 *   Td de los 14), MenACWY y VPH. Los rescates (varicela, hepatitis A, MenACWY, VPH, dTpa) no entran.
 */
export const CATALUNA: VaccinePlan = {
  id: 'cataluna',
  title: 'Calendario de Cataluña',
  authority: 'Generalitat de Catalunya',
  source: {
    title: 'Departament de Salut (Canal Salut) · Calendari de vacunacions i immunitzacions sistemàtiques 2025, vigent el 2026',
    url: 'https://canalsalut.gencat.cat/ca/salut-a-z/v/vacunacions/calendari/',
  },
  reviewedAt: '2026-11-30',
  documentYear: 2025,
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS, según su peso.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, name: 'Neumococo', covers: 'Enfermedad neumocócica', doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 1, bornFrom: '2025-01-01' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, name: 'Neumococo', covers: 'Enfermedad neumocócica', doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 2 },
    { id: 'menc-1', ageMonths: 4, name: 'Meningococo C', covers: 'Meningococo C', doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 2, bornFrom: '2025-01-01', when: RV_RANGE, note: 'Según la vacuna.' },
    { id: 'rv-3', ageMonths: 4, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 3, bornFrom: '2025-01-01', when: RV_RANGE, optional: true, note: 'Solo si la vacuna usada es de 3 dosis.' },
    GRIPE,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-3', ageMonths: 11, name: 'Neumococo', covers: 'Enfermedad neumocócica', doseNumber: 3 },
    { id: 'tv-1', ageMonths: 12, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 1 },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'ha-1', ageMonths: 15, name: 'Hepatitis A', covers: 'Hepatitis A', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 2 },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2 },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'ha-2', ageMonths: 72, name: 'Hepatitis A', covers: 'Hepatitis A', doseNumber: 2 },
    { id: 'tdpa-12', ageMonths: 132, name: 'dTpa', covers: 'Tétanos, difteria y tos ferina', doseNumber: 5, when: SEXTO, note: 'En la escuela.' },
    { id: 'menacwy-12', ageMonths: 132, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 2, when: SEXTO, note: 'En la escuela, si no tiene ninguna dosis desde los 10 años.' },
    { id: 'vph', ageMonths: 132, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, when: SEXTO, note: 'En la escuela. Una dosis, chicas y chicos.' },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Nacidos de abril a agosto de 2026: en su CAP desde el 1 de septiembre. Nacidos de septiembre de 2026 a marzo de 2027: en el hospital antes del alta.',
      source: { title: 'Canal Salut · Immunització contra les infeccions pel virus respiratori sincicial (VRS) en infants', url: 'https://canalsalut.gencat.cat/ca/salut-a-z/v/vacunacions/infantil/vrs/' },
    },
    flu: {
      text: 'Desde el 26 de octubre de 2026 (para algunos grupos, niños incluidos, desde el 5 de octubre). De 6 meses a 4 años; de 5 a 18 años, solo con riesgo. Intranasal desde los 24 meses.',
      source: { title: 'Canal Salut · Campanya de vacunació de la tardor 2026-2027', url: 'https://canalsalut.gencat.cat/ca/salut-a-z/v/vacunacions/tardor/' },
    },
  },
}
