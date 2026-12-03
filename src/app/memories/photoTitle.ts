import { monthLabel } from '../../domain/memories'
import { gendered, type Sex } from '../../domain/gender'

/** Título de la foto de un mes o de un día: «Foto de sus 3 meses», pero «Foto de recién nacida» (o «nacido», 016), no «de sus Recién nacida». */
export function photoTitle(month: number, day: number | null, sex: Sex | undefined): string {
  if (day != null) return `Foto del día ${day}`
  if (month < 0) return 'Foto de antes de nacer'
  if (month === 0) return gendered('Foto de recién {nacida|nacido|nacido}', sex)
  if (month === 1) return 'Foto de su primer mes'
  return `Foto de sus ${monthLabel(month)}`
}
