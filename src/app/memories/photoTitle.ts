import { monthLabel } from '../../domain/memories'

/** Título de la foto de un mes o de un día: «Foto de sus 3 meses», pero «Foto de los primeros días», no «de sus Primeros días». */
export function photoTitle(month: number, day: number | null): string {
  if (day != null) return `Foto del día ${day}`
  if (month < 0) return 'Foto de antes de nacer'
  if (month === 0) return 'Foto de los primeros días'
  if (month === 1) return 'Foto de su primer mes'
  return `Foto de sus ${monthLabel(month)}`
}
