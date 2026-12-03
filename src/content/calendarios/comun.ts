import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

/**
 * Calendario común del Consejo Interterritorial 2026 (aprobado el 12/12/2025), verificado el 2026-10-08 contra el PDF
 * del Ministerio y otra vez el 2026-11-30 (`docs/investigacion/vacunas-comunidades/comun.md`: sigue vigente y coincide
 * dosis a dosis). Ids fijos: hay vacunas apuntadas que los llevan.
 */
export const COMUN: VaccinePlan = {
  id: 'comun',
  title: 'Calendario común (Consejo Interterritorial) 2026',
  authority: 'Ministerio de Sanidad',
  source: {
    title: 'Ministerio de Sanidad · Calendario común de vacunación e inmunización 2026',
    url: 'https://www.sanidad.gob.es/areas/promocionPrevencion/vacunaciones/calendario/docs/CalendarioVacunacion_Todalavida.pdf',
  },
  reviewedAt: '2026-11-30',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora, o no tiene la vacuna y no se cribó: con inmunoglobulina en las primeras 24 horas, y pauta 0-2-4-11 meses.'],
  doses: [
    VRS,
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, name: 'Neumococo', covers: 'Enfermedad neumocócica', doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 1, note: 'Desde las 6 semanas de vida; número de dosis según la vacuna usada.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, name: 'Neumococo', covers: 'Enfermedad neumocócica', doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 2 },
    { id: 'menc-1', ageMonths: 4, name: 'Meningococo C', covers: 'Meningococo C', doseNumber: 1, note: 'Algunas comunidades ponen MenACWY en su lugar.' },
    { id: 'rv-2', ageMonths: 4, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 2 },
    { id: 'rv-3', ageMonths: 6, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 3, optional: true, note: 'Solo si la vacuna usada es de 3 dosis.' },
    GRIPE,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-3', ageMonths: 11, name: 'Neumococo', covers: 'Enfermedad neumocócica', doseNumber: 3 },
    { id: 'tv-1', ageMonths: 12, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 3 },
    { id: 'menc-2', ageMonths: 12, name: 'Meningococo C', covers: 'Meningococo C', doseNumber: 2, note: 'Algunas comunidades ponen MenACWY en su lugar.' },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 2, note: 'Entre los 3 y los 4 años.' },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2, note: 'Entre los 3 y los 4 años.' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1 },
    { id: 'menacwy-12', ageMonths: 144, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 1 },
    { id: 'td-14', ageMonths: 168, name: 'Td', covers: 'Tétanos y difteria', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    // VRS: el común remite cada temporada a su documento propio, que no se ha leído; manda el de cada comunidad.
    vrs: null,
    flu: {
      text: 'La campaña 2026-27 mantiene a los niños de 6 a 59 meses.',
      source: {
        title: 'Ministerio de Sanidad · Recomendaciones de vacunación frente a la gripe 2026-2027',
        url: 'https://www.sanidad.gob.es/fr/areas/promocionPrevencion/vacunaciones/gripe_covid19/docs/recomendacionesVacunacionGripe_2026_2027.pdf',
      },
    },
  },
}
