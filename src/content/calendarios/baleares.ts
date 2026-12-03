import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }

/**
 * Illes Balears: «Calendario sistemático de vacunaciones e inmunizaciones a lo largo de toda la vida. Illes Balears –
 * 2026» (V2, marzo de 2026), de la Conselleria de Salut. No hay orden en el BOIB: lo publica como documento.
 * Transcrito de `docs/investigacion/vacunas-comunidades/baleares.md` (leído el 2026-11-30).
 *
 * Cohorte: MenB, nacidos desde el 1/1/2023. Rotavirus: RotaTeq, 3 dosis a los 2, 4 y 6 meses (sin fecha de corte).
 * Fuera: el rescate de MenACWY, VPH, hepatitis B, triple vírica y varicela hasta los 18 años, y el embarazo.
 * Las fuentes de las campañas son guías PDF del portal de vacunaciones; se enlaza el portal, que es la dirección que
 * da la investigación.
 */
export const BALEARES: VaccinePlan = {
  id: 'baleares',
  title: 'Calendario de las Illes Balears 2026',
  authority: 'Govern de les Illes Balears',
  source: {
    title: 'Conselleria de Salut · Calendario sistemático de vacunaciones e inmunizaciones a lo largo de toda la vida. Illes Balears 2026',
    url: 'https://www.caib.es/sites/vacunacions/es/calendario_sistematico_vacunacion_inuminzacions_largo_toda_vida/',
  },
  reviewedAt: '2026-11-30',
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1 },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1, bornFrom: '2023-01-01' },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, note: 'Tres dosis. La 1.ª, desde las 6 semanas y como tarde a las 12.' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2 },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2, bornFrom: '2023-01-01' },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2 },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3 },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3, note: 'Antes de las 32 semanas de vida.' },
    { ...GRIPE, note: 'Una dosis en cada campaña de otoño-invierno. En la de 2026-27, entre los 6 meses y los 10 años.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4 },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3, bornFrom: '2023-01-01' },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2, note: 'Junto con la varicela, en una sola vacuna (tetravírica).' },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2, note: 'Junto con la triple vírica, en una sola vacuna (tetravírica).' },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'DTPa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4 },
    { id: 'vph', ageMonths: 144, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1 },
    { id: 'menacwy-12', ageMonths: 144, ...MENACWY, doseNumber: 3 },
    { id: 'tdpa-14', ageMonths: 168, name: 'dTpa', covers: 'Tétanos, difteria y tos ferina', doseNumber: 5 },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: {
      text: 'Nacidos del 1 de octubre de 2026 al 31 de marzo de 2027: en el hospital, en las primeras 24-48 horas. Nacidos del 1 de abril al 30 de septiembre de 2026: en el centro de salud desde el 1 de octubre; cumplir 6 meses no les deja fuera.',
      source: { title: 'Conselleria de Salut · Guía de inmunización frente al VRS 2026-27 (portal de vacunaciones)', url: 'https://www.caib.es/sites/vacunacions' },
    },
    flu: {
      text: 'Niños de 6 meses a 10 años, preferentemente de 6 a 59 meses. Empieza el 5 de octubre con la vacunación escolar (segundo ciclo de Infantil) y está abierta a todos desde el 19 de octubre. Intranasal desde los 24 meses.',
      source: { title: 'Conselleria de Salut · Guía técnica de gripe 2026-2027 (portal de vacunaciones)', url: 'https://www.caib.es/sites/vacunacions' },
    },
  },
}
