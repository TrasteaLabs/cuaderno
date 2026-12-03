/**
 * Ayudas, prestaciones, deducciones y permisos por el nacimiento: las del Estado y las de cada territorio (019), un
 * fichero cada uno en `ayudas/`. Qué ve cada familia lo decide `aidsFor` (`domain/aids.ts`) con dónde vive.
 */
import type { Region } from './calendarios/base'
import { ANDALUCIA } from './ayudas/andalucia'
import { ARAGON } from './ayudas/aragon'
import { ASTURIAS } from './ayudas/asturias'
import { BALEARES } from './ayudas/baleares'
import { CANARIAS } from './ayudas/canarias'
import { CANTABRIA } from './ayudas/cantabria'
import { CASTILLA_LA_MANCHA } from './ayudas/castilla-la-mancha'
import { CASTILLA_Y_LEON } from './ayudas/castilla-y-leon'
import { CATALUNA } from './ayudas/cataluna'
import { CEUTA } from './ayudas/ceuta'
import { COMUNITAT_VALENCIANA } from './ayudas/comunitat-valenciana'
import { EXTREMADURA } from './ayudas/extremadura'
import { GALICIA } from './ayudas/galicia'
import { LA_RIOJA } from './ayudas/la-rioja'
import { MADRID } from './ayudas/madrid'
import { MELILLA } from './ayudas/melilla'
import { MURCIA } from './ayudas/murcia'
import { NAVARRA } from './ayudas/navarra'
import { PAIS_VASCO } from './ayudas/pais-vasco'
import type { AidGroup, AidGuide, AidWho, TerritoryContent } from './ayudas/base'
import { ESTADO } from './ayudas/estado'
import { RETIRED_AIDS } from './ayudas/retiradas'

export * from './ayudas/base'
export { ESTADO, RETIRED_AIDS }

/** Las de cada territorio, todos (los 17 y Ceuta y Melilla), en el orden de `REGIONS`. */
export const AID_TERRITORIES: Record<Region, TerritoryContent> = {
  andalucia: ANDALUCIA,
  aragon: ARAGON,
  asturias: ASTURIAS,
  baleares: BALEARES,
  canarias: CANARIAS,
  cantabria: CANTABRIA,
  'castilla-la-mancha': CASTILLA_LA_MANCHA,
  'castilla-y-leon': CASTILLA_Y_LEON,
  cataluna: CATALUNA,
  'comunitat-valenciana': COMUNITAT_VALENCIANA,
  extremadura: EXTREMADURA,
  galicia: GALICIA,
  'la-rioja': LA_RIOJA,
  madrid: MADRID,
  murcia: MURCIA,
  navarra: NAVARRA,
  'pais-vasco': PAIS_VASCO,
  ceuta: CEUTA,
  melilla: MELILLA,
}

export const AIDS_REVIEWED_AT = ESTADO.aidsReviewedAt

/** Todas, de todos los territorios y también las retiradas: para pintar el trámite de quien ya la apuntó. */
export const AIDS: AidGuide[] = [...ESTADO.aids, ...Object.values(AID_TERRITORIES).flatMap((t) => t?.aids ?? []), ...RETIRED_AIDS]

export function aidById(id: string | null | undefined): AidGuide | undefined {
  return id ? AIDS.find((a) => a.id === id) : undefined
}

/** Quién la da, para la etiqueta de la fila: «Estado», «Junta de Andalucía», «Diputación Foral de Bizkaia»… */
export function aidAuthority(aid: AidGuide): string {
  if (aid.level === 'espana') return ESTADO.authority
  const t = AID_TERRITORIES[aid.level]
  return (aid.territory && t?.territoryAuthority?.[aid.territory]) || t?.authority || ''
}

/** La fecha de revisión de su nivel (cada territorio tiene la suya, 019). */
export function aidReviewedAt(aid: AidGuide): string {
  return (aid.level === 'espana' ? ESTADO : AID_TERRITORIES[aid.level])?.aidsReviewedAt ?? ESTADO.aidsReviewedAt
}

export const AID_WHO_LABEL: Record<AidWho, string> = {
  madre: 'Para la madre',
  padre: 'Para el padre',
  ambos: 'Para los dos',
  familia: 'Para la familia',
}

export const AID_GROUPS: { id: AidGroup; title: string; text?: string }[] = [
  { id: 'nacer', title: 'Al nacer' },
  { id: 'mes', title: 'Cada mes hasta los 3 años' },
  { id: 'renta', title: 'En la declaración de la renta' },
  { id: 'trabajo', title: 'Permisos y trabajo', text: 'Para quien trabaja por cuenta ajena. En la función pública los permisos son parecidos, con sus propias reglas.' },
  { id: 'salud', title: 'Salud y escuela infantil' },
  { id: 'autonomos', title: 'Si sois autónomos' },
  { id: 'casos', title: 'Solo en algunos casos', text: 'Familias numerosas, monoparentales, con discapacidad o con un tercer hijo.' },
]
