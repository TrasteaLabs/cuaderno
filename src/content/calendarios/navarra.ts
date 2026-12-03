import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }

/**
 * Navarra: «Calendario de vacunaciones e inmunizaciones a lo largo de toda la vida. Navarra, 2026» (tabla resumen del
 * Instituto de Salud Pública y Laboral, marzo de 2026). Transcrito de `docs/investigacion/vacunas-comunidades/navarra.md`
 * (leído el 2026-11-30). No se encontró la orden foral que lo aprueba: la fuente es la tabla del Instituto.
 *
 * - MenC a los 4 meses y MenACWY a los 12 (id `menacwy-2`, ver `base.ts`). Neumococo 2-4-11 sin valencia (la tabla no la
 *   dice). Rotavirus de 2 dosis.
 * - 2.ª de triple vírica y varicela a los 3 años, en dos vacunas aparte (la tabla no dice si es tetravírica).
 * - Hepatitis A: solo hijos de familias de origen magrebí de 12 meses a 14 años, así que va como nota de grupo.
 * - Los rescates de VPH, MenACWY y hepatitis B no entran.
 */
export const NAVARRA: VaccinePlan = {
  id: 'navarra',
  title: 'Calendario de Navarra 2026',
  authority: 'Gobierno de Navarra',
  source: {
    title: 'Gobierno de Navarra (ISPLN) · Calendario de vacunaciones e inmunizaciones a lo largo de toda la vida. Navarra, 2026',
    url: 'https://portalsalud.navarra.es/documents/11746728/58599564/2026-03.+Calendario+de+vacunaciones+Navarra+2026.+Tabla+Resumen+(1).pdf/72193058-b02a-04c9-1587-c995b1ca730c?t=1775045782515',
  },
  reviewedAt: '2026-11-30',
  groupNotes: [
    'Hepatitis B al nacer, solo si la madre es portadora (HBsAg+) o no tiene la vacuna y no hay cribado: en las primeras 24 horas, con inmunoglobulina, y pauta 0-2-4-11 meses.',
    'Hepatitis A: una dosis, solo para hijos de familias de origen magrebí, entre los 12 meses y los 14 años.',
  ],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS, al nacer en el hospital.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1, note: 'La tabla pide ponerla en su fecha, a los 2 y a los 4 meses, y no cambiar la pauta.' },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, note: 'Dos dosis.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2 },
    { id: 'menc-1', ageMonths: 4, name: 'Meningococo C', covers: 'Meningococo C', doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2 },
    GRIPE,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-3', ageMonths: 11, ...VNC, doseNumber: 3 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 1 },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2 },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2 },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, note: 'Refuerzo. Si siguió la pauta 2, 4, 6 y 18 meses, es dTpa sin polio.' },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, note: 'Una dosis, chicas y chicos.' },
    { id: 'menacwy-12', ageMonths: 144, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 2 },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5, note: 'Refuerzo.' },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'La campaña empezó el 1 de septiembre de 2026. Nacidos del 1 de julio al 31 de agosto de 2026: en su centro de salud durante septiembre. Nacidos del 1 de septiembre de 2026 al 31 de enero de 2027: en las primeras 24-48 horas, en el centro donde nacen (HUN, HRS, HGO, CUN o CSM); los nacidos en otro sitio o en casa, en su centro de salud cuanto antes. Los nacidos antes del 1 de julio de 2026 sin riesgo no entran.',
      source: { title: 'ISPLN · Inmunización con nirsevimab (Beyfortus) en la temporada 2026-2027', url: 'https://portalsalud.navarra.es/documents/11746728/58599564/2026-08.+Inmunizacion+con+Nirsevimab+temporada+2026-2027.pdf/98bf662e-0c61-5f71-585a-908c0396bb8d?t=1787817139362' },
    },
    flu: {
      text: 'Niños de 6 a 59 meses. Cita desde el 12 de octubre y vacunación desde el 19 de octubre de 2026; fin previsto el 15 de diciembre. Cita por la Carpeta Personal de Salud, por teléfono o en persona; puntos sin cita del 3 al 14 de noviembre.',
      source: { title: 'Gobierno de Navarra · Portal de Salud · Vacúnate', url: 'https://portalsalud.navarra.es/es/vacunate' },
    },
  },
}
