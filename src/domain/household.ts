import type { AnyEntry, RecordType } from './types'

/**
 * Lo que es de la casa y no de un niño (017): los contactos (el pediatra, los centros, la guardería), lo que la familia
 * le ha contado al asistente (`family_fact`) y el catálogo de alimentos propios. Llevan el `childId` de quien los creó,
 * pero se ven con todos los hermanos. Lo demás (también los trámites, las ayudas, los documentos y las dudas) es de
 * cada niño. Los ajustes globales (quién apunta, la ubicación, el tema) están en `meta`, no en registros.
 */
export const HOUSE_TYPES: readonly RecordType[] = ['contact', 'family_fact', 'food']

export const isHouseType = (type: RecordType): boolean => HOUSE_TYPES.includes(type)

/** Lo de un niño y lo de la casa, de una lista de registros de todo el cuaderno. */
export function ofChild<T extends AnyEntry>(records: T[], childId: string): T[] {
  return records.filter((r) => r.childId === childId || isHouseType(r.type))
}
