import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }
const ENTRE_3_Y_4 = 'Entre los 3 y los 4 años'

/**
 * Cantabria: «Calendario común de vacunación en Cantabria 2026» de la Consejería de Salud (presentación del portal de
 * vacunación, de febrero de 2026). No hay orden de boletín del calendario. Transcrito de
 * `docs/investigacion/vacunas-comunidades/cantabria.md` (leído el 2026-11-30). La página 2 de la presentación sigue
 * titulada «2025», pero no cambia ninguna pauta.
 *
 * Cohortes: MenB, nacidos desde el 1/1/2023; rotavirus (RotaTeq, 3 dosis), nacidos desde el 1/1/2025.
 * Fuera: el rescate hasta los 18 años (hepatitis B, varicela, triple vírica, MenACWY) y el embarazo. Las fuentes de las
 * campañas son instrucciones del Servicio Cántabro de Salud sin dirección propia en la investigación: se enlaza el
 * portal de vacunación.
 */
export const CANTABRIA: VaccinePlan = {
  id: 'cantabria',
  title: 'Calendario de Cantabria 2026',
  authority: 'Gobierno de Cantabria',
  source: {
    title: 'Consejería de Salud · Calendario común de vacunación en Cantabria 2026',
    url: 'https://view.genially.com/6981a6424032400e563879c4',
  },
  reviewedAt: '2026-11-30',
  groupNotes: ['Hepatitis B al nacer, solo a hijos de madre portadora, o sin vacuna y sin análisis previo: pauta 0-2-4-11 meses.'],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1, bornFrom: '2023-01-01' },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, bornFrom: '2025-01-01', note: 'Tres dosis. La 1.ª, como tarde a las 12 semanas y 6 días.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2, bornFrom: '2023-01-01' },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2, bornFrom: '2025-01-01' },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3, bornFrom: '2025-01-01', note: 'Antes de las 32 semanas de vida.' },
    { ...GRIPE, note: 'Una dosis en cada campaña de otoño-invierno. En la de 2026-27, entre los 6 meses y los 8 años.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3, bornFrom: '2023-01-01' },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2, when: ENTRE_3_Y_4 },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2, when: ENTRE_3_Y_4 },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, note: 'DTPa-VPI si se vacunó a los 2, 4 y 11 meses; dTpa sin polio si fue a los 2, 4, 6 y 18 meses.' },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1 },
    { id: 'menacwy-12', ageMonths: 144, ...MENACWY, doseNumber: 3, note: 'Si no tiene ninguna dosis desde los 10 años.' },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Del 1 de octubre de 2026 al 31 de marzo de 2027, para nacidos del 1 de abril de 2026 al 31 de marzo de 2027. Nacidos desde el 1 de octubre en Valdecilla o Laredo: en las primeras 48 horas. Nacidos de abril a septiembre: os llaman por teléfono para daros cita.',
      source: { title: 'Servicio Cántabro de Salud · Instrucción de inmunización frente al VRS 2026-27 (portal de vacunación)', url: 'https://www.saludcantabria.es/portal-de-vacunacion' },
    },
    flu: {
      text: 'Desde el 28 de septiembre de 2026. Niños de 6 meses a 8 años. Vacunación escolar del 5 al 23 de octubre (3, 4 y 5 años de Infantil y 1.º y 2.º de Primaria), intranasal. En el centro de salud: intranasal de 2 a 8 años e inyectada de 6 a 23 meses. Grupos diana, desde el 12 de octubre; población general, desde la semana del 24 de octubre.',
      source: { title: 'Servicio Cántabro de Salud · Protocolo de vacunación frente a la gripe 2026-27 (portal de vacunación)', url: 'https://www.saludcantabria.es/portal-de-vacunacion' },
    },
  },
}
