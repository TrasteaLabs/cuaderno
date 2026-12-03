import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

/**
 * Calendario de Andalucía 2026 (Instrucción DGSPyOF-1/2026 y cartel de Andavac, enero de 2026), verificado el
 * 2026-10-08 y otra vez el 2026-11-30 (`docs/investigacion/vacunas-comunidades/andalucia.md`: coincide dosis a dosis).
 * Ids fijos: hay vacunas apuntadas que los llevan. El 2026-11-30 se añadieron, de la misma investigación, la cohorte del
 * rotavirus (se empezó a poner en febrero de 2026, con rescate de los nacidos desde el 1/10/2025), la nota de la
 * hepatitis B al nacer y, en la del VRS, que los nacidos en la privada van a su centro de salud sin cita.
 */
export const ANDALUCIA: VaccinePlan = {
  id: 'andalucia',
  title: 'Calendario de Andalucía 2026',
  authority: 'Junta de Andalucía',
  source: {
    title: 'Junta de Andalucía (Andavac) · Calendario Sistemático de Vacunaciones e Inmunizaciones 2026',
    url: 'https://www.andavac.es/wp-content/uploads/calendario/Calendario-Vacunaciones-2026-Andalucia-leyenda.pdf',
  },
  reviewedAt: '2026-11-30',
  groupNotes: ['Hepatitis B al nacer, solo si la madre es portadora o no se sabe y no hay resultado en 24 horas: con inmunoglobulina, y pauta 0-2-4-11 meses.'],
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS. Nacidos de abril a septiembre: en el centro de salud al empezar la temporada; nacidos de octubre a marzo: en la maternidad. Si no se la pusieron al nacer (por ejemplo, en un hospital privado), en vuestro centro de salud.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica', doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 1 },
    { id: 'rv-1', ageMonths: 2, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 1, bornFrom: '2025-10-01' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica', doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 2 },
    { id: 'menacwy-1', ageMonths: 4, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, name: 'Rotavirus (oral)', covers: 'Rotavirus', doseNumber: 2, bornFrom: '2025-10-01' },
    { id: 'vnc-3', ageMonths: 6, name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica', doseNumber: 3 },
    GRIPE,
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica', doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 1 },
    { id: 'menacwy-2', ageMonths: 12, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 2 },
    { id: 'menb-3', ageMonths: 15, name: 'Meningococo B', covers: 'Meningococo B', doseNumber: 3 },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 24, name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas', doseNumber: 2 },
    { id: 'vvz-2', ageMonths: 24, name: 'Varicela', covers: 'Varicela', doseNumber: 2 },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1 },
    { id: 'menacwy-12', ageMonths: 144, name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y', doseNumber: 3 },
    { id: 'tdpa-14', ageMonths: 168, name: 'Tdpa', covers: 'Tétanos, difteria y tos ferina', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Del 21 de septiembre de 2026 al 31 de marzo de 2027. Nacidos del 1 de abril al 30 de septiembre de 2026: os llaman para ponérsela en vuestro centro de salud. Nacidos del 1 de octubre de 2026 al 31 de marzo de 2027: en la maternidad antes del alta; si nace en una clínica privada, en vuestro centro de salud, sin cita.',
      source: { title: 'Andavac · Campaña de prevención de la bronquiolitis por VRS 2026', url: 'https://www.andavac.es/arranca-la-campana-de-prevencion-de-la-bronquiolitis-por-vrs-2026/' },
    },
    flu: {
      text: 'Desde el 1 de octubre de 2026. De 6 a 35 meses, en vuestro centro de salud (intranasal desde los 24 meses); de 3 y 4 años, intranasal, sobre todo en el colegio.',
      source: { title: 'Andavac · Campaña de vacunación frente a la gripe', url: 'https://www.andavac.es/campanas/gripe/' },
    },
  },
}
