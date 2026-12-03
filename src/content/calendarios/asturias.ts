import { GRIPE, HEXA, VRS, type VaccinePlan } from './base'

const VNC = { name: 'Neumococo (VNC20)', covers: 'Enfermedad neumocócica' }
const MENB = { name: 'Meningococo B', covers: 'Meningococo B' }
const MENACWY = { name: 'Meningococo ACWY', covers: 'Meningococo A, C, W e Y' }
const RV = { name: 'Rotavirus (oral)', covers: 'Rotavirus' }
const TV = { name: 'Triple vírica', covers: 'Sarampión, rubeola y paperas' }

/**
 * Asturias: Resolución de 19 de febrero de 2025 (BOPA de 4/3/2025), que la página de Astursalud, editada en septiembre
 * de 2026, mantiene vigente; la Circular 6/2026 la actualiza desde octubre de 2026 (gripe, neumococo, VPH). Transcrito
 * de `docs/investigacion/vacunas-comunidades/asturias.md` (leído el 2026-11-30).
 *
 * Dos fuentes oficiales se contradicen en el neumococo a los 6 meses: la tabla del BOPA no lo pone; el cartel y la
 * Circular 01/2025 sí, y la Circular 6/2026 mantiene la pauta 3+1. Manda la más reciente: VNC20 a los 2, 4, 6 y 11
 * meses, para nacidos desde el 1/3/2024. De los nacidos antes la investigación no dice nada: no se pintan.
 *
 * Cohortes: MenB, nacidos desde el 1/11/2022; rotavirus (RotaTeq, 3 dosis), nacidos desde el 1/1/2025.
 * La Tdpa de los 13 años lleva el id del hueco de los 14 (`tdpa-14`) y la MenACWY de los 13, el de `menacwy-12`.
 * Fuera: el rescate de VPH y de MenACWY, el embarazo y la vacuna de VRS de adultos. La campaña de VRS infantil 2026-27
 * no está verificada, y de la de gripe solo están las edades y los productos, no las fechas.
 */
export const ASTURIAS: VaccinePlan = {
  id: 'asturias',
  title: 'Calendario de Asturias',
  authority: 'Principado de Asturias',
  source: {
    title: 'Consejería de Salud · Calendario de Vacunación del Principado de Asturias 2025 (Resolución de 19 de febrero de 2025, BOPA)',
    url: 'https://sede.asturias.es/bopa/2025/03/04/2025-01434.pdf',
  },
  reviewedAt: '2026-11-30',
  documentYear: 2025,
  doses: [
    { ...VRS, note: 'Nirsevimab. Una dosis en su primera temporada de VRS.' },
    { id: 'hexa-1', ageMonths: 2, ...HEXA, doseNumber: 1 },
    { id: 'vnc-1', ageMonths: 2, ...VNC, doseNumber: 1, bornFrom: '2024-03-01' },
    { id: 'menb-1', ageMonths: 2, ...MENB, doseNumber: 1, bornFrom: '2022-11-01' },
    { id: 'rv-1', ageMonths: 2, ...RV, doseNumber: 1, bornFrom: '2025-01-01' },
    { id: 'hexa-2', ageMonths: 4, ...HEXA, doseNumber: 2 },
    { id: 'vnc-2', ageMonths: 4, ...VNC, doseNumber: 2, bornFrom: '2024-03-01' },
    { id: 'menb-2', ageMonths: 4, ...MENB, doseNumber: 2, bornFrom: '2022-11-01' },
    { id: 'menacwy-1', ageMonths: 4, ...MENACWY, doseNumber: 1 },
    { id: 'rv-2', ageMonths: 4, ...RV, doseNumber: 2, bornFrom: '2025-01-01' },
    { id: 'vnc-3', ageMonths: 6, ...VNC, doseNumber: 3, bornFrom: '2024-03-01' },
    { id: 'rv-3', ageMonths: 6, ...RV, doseNumber: 3, bornFrom: '2025-01-01' },
    { ...GRIPE, note: 'Una dosis en cada campaña de otoño-invierno. Desde la de 2026-27, entre los 6 meses y los 13 años.' },
    { id: 'hexa-3', ageMonths: 11, ...HEXA, doseNumber: 3 },
    { id: 'vnc-4', ageMonths: 11, ...VNC, doseNumber: 4, bornFrom: '2024-03-01' },
    { id: 'tv-1', ageMonths: 12, ...TV, doseNumber: 1 },
    { id: 'menb-3', ageMonths: 12, ...MENB, doseNumber: 3, bornFrom: '2022-11-01' },
    { id: 'menacwy-2', ageMonths: 12, ...MENACWY, doseNumber: 2 },
    { id: 'vvz-1', ageMonths: 15, name: 'Varicela', covers: 'Varicela', doseNumber: 1 },
    { id: 'tv-2', ageMonths: 36, ...TV, doseNumber: 2 },
    { id: 'vvz-2', ageMonths: 36, name: 'Varicela', covers: 'Varicela', doseNumber: 2 },
    { id: 'dtpa-vpi-6', ageMonths: 72, name: 'Tdpa-VPI', covers: 'Difteria, tétanos, tos ferina y polio', doseNumber: 4, note: 'Con carga baja de difteria y tos ferina, más polio.' },
    { id: 'vph', ageMonths: 120, name: 'Virus del papiloma humano', covers: 'VPH', doseNumber: 1, note: 'Chicas y chicos.' },
    { id: 'tdpa-14', ageMonths: 156, name: 'Tdpa', covers: 'Tétanos, difteria y tos ferina', doseNumber: 5 },
    { id: 'menacwy-12', ageMonths: 156, ...MENACWY, doseNumber: 3, note: 'Solo si no tiene ninguna dosis desde los 10 años.' },
  ],
  campaign: {
    season: '2026-27',
    reviewedAt: '2026-11-30',
    vrs: null,
    flu: {
      text: 'Niños de 6 meses a 13 años, desde esta temporada. Intranasal de los 2 a los 13 años; de 6 a 23 meses, inyectada.',
      source: {
        title: 'Dirección General de Salud Pública · Circular 6/2026, de 11 de septiembre (actualiza gripe, neumococo, VPH y VRS)',
        url: 'https://www.astursalud.es/documents/35439/39198/Circular+6_26_Actualiza_Vacunas_Gripe-Neumo-VPH-VRS.pdf/6b2da511-506e-9019-6802-391403240593?t=1789128730825',
      },
    },
  },
}
