import { HEXA, VRS, type PlannedDose, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }
const VVZ = { name: 'Varicela', covers: 'Varicela' }

const GRIPE_CV: PlannedDose = {
  id: 'gripe',
  ageMonths: 6,
  name: 'Gripe',
  covers: 'Gripe estacional',
  doseNumber: 1,
  seasonal: true,
  note: 'Una dosis en cada campaña de otoño-invierno entre los 6 y los 71 meses. De 6 a 23 meses, inyectable; de 24 a 71 meses, preferentemente intranasal.',
}

/**
 * Comunitat Valenciana: calendario 2026. Cambió dos veces en el año: la Resolución de 13/03/2026 (DOGV de 24/3, en
 * vigor el 25/3) trajo MenACWY en lugar de MenC y la tetravírica entre los 2 y los 4 años; la de 6/10/2026 (DOGV de
 * 27/10, en vigor el 28/10) añadió el refuerzo de MenB a los 12 años. `since` es la primera. Transcrito de
 * `docs/investigacion/vacunas-comunidades/comunitat-valenciana.md` (leído el 2026-11-30).
 *
 * - Rotavirus: 2 o 3 dosis según la vacuna usada (la 3.ª, opcional). Neumococo 2-4-6-11. MenACWY a los 4 y 12 meses.
 * - Rangos: 2.ª de triple vírica y varicela entre los 2 y los 4 años; DTPa-VPI entre los 5 y los 6.
 * - Fuera: las captaciones (MenACWY de 13 a 18 años, VPH de 13 a 25, hepatitis B, triple vírica y varicela).
 * - Sin fecha de inicio verificada de la campaña de gripe ni del producto del anticuerpo de VRS: no entran.
 */
export const COMUNITAT_VALENCIANA: VaccinePlan = {
  id: 'comunitat-valenciana',
  title: 'Calendario de la Comunitat Valenciana 2026',
  authority: 'Generalitat Valenciana',
  source: {
    title: 'Conselleria de Sanidad · Calendario recomendado 2026 de la Comunitat Valenciana (resoluciones de 13/03/2026 y 6/10/2026)',
    url: 'https://vacunaciones.san.gva.es/es/calendario-vacunaciones',
  },
  reviewedAt: '2026-11-30',
  since: '2026-03-25',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora o no se sabe: en las primeras 24 horas, con inmunoglobulina.'],
  doses: [
    { ...VRS, note: 'Anticuerpo monoclonal. Una dosis en su primera temporada de VRS, según la pauta de cada temporada.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1 },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2 },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3, optional: true, note: 'Solo si la vacuna usada es de 3 dosis.' },
    GRIPE_CV,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3 },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, ...VVZ, doseNumber: 1 },
    { id: 'tv-2', ageMonths: 24, ...TV, doseNumber: 2, when: 'Entre los 2 y los 4 años', note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 24, ...VVZ, doseNumber: 2, when: 'Entre los 2 y los 4 años', note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 60, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, when: 'Entre los 5 y los 6 años' },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, note: 'Una dosis, chicas y chicos.' },
    { id: 'menacwy-12', ageMonths: 144, ...MENACWY, doseNumber: 3 },
    { id: 'menb-12', ageMonths: 144, ...MENB, doseNumber: 4, note: 'Un refuerzo si se vacunó de pequeño. Si no, la pauta la marca el protocolo de Salud Pública.' },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Anticuerpo monoclonal a los nacidos entre el 1 de abril de 2026 y el 31 de marzo de 2027. También a los prematuros de 35 semanas o menos nacidos entre octubre de 2025 y marzo de 2026 que no han cumplido 12 meses, y a los niños con condiciones de alto riesgo que no han cumplido 24 meses.',
      source: { title: 'Conselleria de Sanidad · Campaña de vacunación otoño-invierno 2026-2027', url: 'https://vacunaciones.san.gva.es/es/campa%C3%B1a-de-vacunaci%C3%B3n-oto%C3%B1o-invierno-2026-2027' },
    },
    flu: {
      text: 'Desde los 6 meses, si nació en 2021 o después. La vacuna intranasal se ofrece en los colegios a los nacidos en 2021, 2022 y 2023 (de 1.º a 3.º de Infantil).',
      source: { title: 'Conselleria de Sanidad · Campaña de vacunación otoño-invierno 2026-2027', url: 'https://vacunaciones.san.gva.es/es/campa%C3%B1a-de-vacunaci%C3%B3n-oto%C3%B1o-invierno-2026-2027' },
    },
  },
}
