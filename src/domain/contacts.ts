import type { ContactData, Entry } from './types'

/**
 * Médicos y centros (MEJ-02). Se separa a las personas (su pediatra, la matrona…) de los
 * lugares (centro de salud, hospital…), y cada uno puede ser de la sanidad pública o privada.
 * El tipo es una lista corta con «Otro», donde se escribe lo que sea: nada obliga a encajar.
 * La escuela infantil (tarea 12 de la 2.2.0) se guarda aquí también, para tener su teléfono a mano,
 * pero no es sanitaria: va en su grupo y no sale en la Ficha ni como médico de una visita.
 */
export type ContactKind = 'persona' | 'centro' | 'escuela'
export type Sector = 'publica' | 'privada'

export const PERSON_ROLES = ['Pediatra', 'Enfermera de pediatría', 'Matrona', 'Especialista'] as const
export const CENTER_ROLES = ['Centro de salud', 'Hospital', 'Urgencias', 'Clínica o consulta'] as const

/** El rol de una escuela es fijo: no hay tipos de escuela que elegir. */
export const SCHOOL_ROLE = 'Escuela infantil'

export const SECTOR_LABEL: Record<Sector, string> = { publica: 'Sanidad pública', privada: 'Privada' }

/** Registros antiguos no tenían `kind`: se deduce de su tipo. */
export function contactKind(c: ContactData): ContactKind {
  if (c.kind) return c.kind
  return ['Centro de salud', 'Hospital', 'Urgencias', 'Clínica o consulta', 'Seguro'].includes(c.role) ? 'centro' : 'persona'
}

/** «Pediatra · Privada», «Especialista en dermatología · Sanidad pública»… */
export function contactLabel(c: ContactData, { sector = true }: { sector?: boolean } = {}): string {
  if (contactKind(c) === 'escuela') return SCHOOL_ROLE
  const role = c.role === 'Especialista' && c.specialty?.trim() ? `Especialista en ${c.specialty.trim().toLowerCase()}` : c.role
  return [role, sector && c.sector ? SECTOR_LABEL[c.sector] : null].filter(Boolean).join(' · ')
}

const isSchool = (c: { data: ContactData }) => contactKind(c.data) === 'escuela'

/** Los médicos y centros, sin la escuela: lo que se ofrece en una visita y sale en la Ficha. */
export function healthContacts<T extends { data: ContactData }>(contacts: T[]): T[] {
  return contacts.filter((c) => !isSchool(c))
}

/** Los nombres de las escuelas guardadas: «Dónde» los propone para las incidencias. */
export function schoolNames(contacts: { data: ContactData }[]): string[] {
  return contacts
    .filter(isSchool)
    .map((c) => c.data.name.trim())
    .filter(Boolean)
}

/**
 * Agrupa para la Ficha y la lista: primero la sanidad pública, luego la privada, luego lo que no
 * dice; dentro, primero las personas y después los centros. La escuela infantil, aparte y al final.
 */
export function groupContacts(contacts: Entry<'contact'>[]): { sector: Sector | null; kind?: 'escuela'; title: string; items: Entry<'contact'>[] }[] {
  const order = (c: Entry<'contact'>) => (contactKind(c.data) === 'persona' ? 0 : 1)
  const byName = (a: Entry<'contact'>, b: Entry<'contact'>) => a.data.name.localeCompare(b.data.name, 'es')
  const health = healthContacts(contacts)
  const groups: { sector: Sector | null; title: string }[] = [
    { sector: 'publica', title: SECTOR_LABEL.publica },
    { sector: 'privada', title: SECTOR_LABEL.privada },
    { sector: null, title: 'Sin indicar si es pública o privada' },
  ]
  return [
    ...groups.map((g) => ({
      ...g,
      items: health.filter((c) => (c.data.sector ?? null) === g.sector).sort((a, b) => order(a) - order(b) || byName(a, b)),
    })),
    { sector: null, kind: 'escuela' as const, title: SCHOOL_ROLE, items: contacts.filter(isSchool).sort(byName) },
  ].filter((g) => g.items.length > 0)
}

/**
 * El centro donde atiende una persona (D58): el elegido o, en las guardadas antes de poder elegirlo,
 * el centro guardado que se llama igual que lo escrito en «Dónde atiende».
 */
export function centerOf<T extends { id: string; data: ContactData }>(person: ContactData, contacts: T[]): T | null {
  const centers = contacts.filter((c) => contactKind(c.data) === 'centro')
  if (person.centerId) return centers.find((c) => c.id === person.centerId) ?? null
  const name = person.center?.trim().toLowerCase()
  return name ? (centers.find((c) => c.data.name.trim().toLowerCase() === name) ?? null) : null
}
