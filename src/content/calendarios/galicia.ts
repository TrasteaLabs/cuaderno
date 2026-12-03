import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }

/**
 * Galicia: Instrucción 1/2026 del Programa gallego de vacunación, en vigor desde el 01/06/2026 (sustituye a la de
 * 01/10/2023). Transcrito de `docs/investigacion/vacunas-comunidades/galicia.md` (leído el 2026-11-30).
 *
 * Cohortes:
 * - Rotavirus: nacidos desde el 1/8/2023.
 * - MenACWY de los 4 meses: nacidos desde el 1/6/2023 según la tabla (la nota del anexo II dice 1/7/2023; el documento
 *   se contradice y se toma la tabla). A los 12 meses: nacidos desde el 1/11/2021.
 * - 2.ª de triple vírica y varicela a los 2 años: nacidos desde el 1/1/2024 (desde el 1/5/2026). La cohorte de 2023 la
 *   recibe durante 2026, con 3 años. De los nacidos antes de 2023 el documento no dice nada: no se pinta.
 * - MenB a los 12 años: nacidos desde el 1/1/2014.
 * Lo «NO VERIFICADO» (qué vacuna de gripe a cada edad) no entra.
 */
export const GALICIA: VaccinePlan = {
  id: 'galicia',
  title: 'Calendario de Galicia 2026',
  authority: 'Xunta de Galicia',
  source: {
    title: 'Xunta de Galicia (Sergas) · Calendario de inmunización a lo largo de toda la vida. Instrucción 1/2026',
    url: 'https://extranet.sergas.es/catpb/Docs/cas/Publicaciones/Docs/SaludPublica/PDF-3364-es.pdf',
  },
  reviewedAt: '2026-11-30',
  since: '2026-06-01',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora o no se sabe: en las primeras 24 horas, con inmunoglobulina, y pauta 0-2-4-11 meses.'],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 1, bornFrom: '2023-08-01', note: 'Dos dosis. Mejor antes de las 16 semanas; la pauta acaba a las 24.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 1, bornFrom: '2023-06-01' },
    { id: 'rv-2', ageMonths: 4, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 2, bornFrom: '2023-08-01' },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3, note: 'Hasta antes de cumplir 7 meses; si ya los tiene, se pasa a la de los 11.' },
    { ...GRIPE, note: 'Una dosis en cada campaña de otoño-invierno entre los 6 meses y los 11 años.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 2, bornFrom: '2021-11-01' },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 24, ...TV, doseNumber: 2, bornFrom: '2024-01-01', note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 24, name: 'Varicela', covers: 'Varicela', doseNumber: 2, bornFrom: '2024-01-01', note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2, bornFrom: '2023-01-01', bornUntil: '2023-12-31', note: 'Los nacidos en 2023 la reciben durante 2026, junto con la varicela (tetravírica).' },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2, bornFrom: '2023-01-01', bornUntil: '2023-12-31', note: 'Los nacidos en 2023 la reciben durante 2026, junto con la triple vírica (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1 },
    { id: 'menacwy-12', ageMonths: 144, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 3 },
    { id: 'menb-12', ageMonths: 144, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 4, bornFrom: '2014-01-01', note: 'Una dosis si tuvo alguna antes de los 10 años; dos, separadas un mes, si no tiene ninguna.' },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Nacidos del 21 de septiembre de 2026 al 31 de marzo de 2027: en el hospital, público o privado, antes del alta. Nacidos desde el 1 de abril de 2026: cita por SMS desde el 28 de septiembre en el hospital público de referencia (también los nacidos en la privada); a finales de octubre, los que falten, en su centro de salud.',
      source: { title: 'Sergas · Campaña de inmunización frente al VRS. Instrucción 4/2026', url: 'https://www.sergas.gal/Saude-publica/INMUNIZACION-FRONTE-AO-VIRUS-RESPIRATORIO-SINCITIAL' },
    },
    flu: {
      text: 'Del 28 de septiembre al 31 de diciembre de 2026. Niños de 6 meses a 11 años, desde el 13 de octubre en su centro de salud, que los cita.',
      source: { title: 'Sergas · Información básica de la campaña 2026 de vacunación frente a la gripe y la covid-19', url: 'https://gripe.sergas.es/Contidos/DocumentosCP/Infor_Basica_Campan%CC%83a_2026_(Es)_Rev.Ling.DEFINITIVA.pdf' },
    },
  },
}
