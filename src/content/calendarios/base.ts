/**
 * Las piezas de los calendarios de vacunas (018): tipos y dosis que se repiten. Cada calendario vive en su fichero de
 * esta carpeta, transcrito de `docs/investigacion/vacunas-comunidades/<territorio>.md`; `content/vaccines.ts` los junta.
 *
 * Ids estables: la misma vacuna y la misma dosis llevan el mismo id en todos los calendarios (`hexa-1`, `vnc-3`…),
 * para que una familia que cambia de comunidad conserve lo puesto. Los de `comun` y `andalucia` no cambian nunca: hay
 * vacunas apuntadas que los llevan. El número es el de la dosis en la serie infantil de esa vacuna, y para el
 * meningococo, el de su hueco: `menacwy-2` es la ACWY de los 12 meses aunque sea la primera ACWY (Cataluña pone MenC a
 * los 4), para que quien ya la tenga de los 4 meses no la vea puesta por error. Una dosis nueva lleva un id nuevo
 * (`ha-1`, `menb-12`, `tdpa-12`). Dos variantes de la misma dosis por cohorte (`bornFrom`/`bornUntil` sin solaparse)
 * comparten id: a cada niño le sale una.
 */

/** Los 19 territorios: las 17 comunidades, Ceuta y Melilla. */
export const REGIONS = [
  'andalucia',
  'aragon',
  'asturias',
  'baleares',
  'canarias',
  'cantabria',
  'castilla-la-mancha',
  'castilla-y-leon',
  'cataluna',
  'comunitat-valenciana',
  'extremadura',
  'galicia',
  'la-rioja',
  'madrid',
  'murcia',
  'navarra',
  'pais-vasco',
  'ceuta',
  'melilla',
] as const
export type Region = (typeof REGIONS)[number]

/** Un calendario: el común del Ministerio o el de un territorio. */
export type PlanId = 'comun' | Region

export interface PlannedDose {
  id: string
  /**
   * Edad recomendada en meses; con rango o curso, la de inicio (para ordenar y avisar), o la de su visita si es una
   * dosis siguiente dentro del rango (el rotavirus de Cataluña: la 1.ª a los 2 meses, la 2.ª «entre los 2 y los 6», a los 4).
   */
  ageMonths: number
  /** Nombre corto para listas. */
  name: string
  /** Enfermedades que cubre. */
  covers: string
  doseNumber: number
  /** Dosis por temporada (gripe) o que depende de la fecha de nacimiento (VRS): no se avisa por edad. */
  seasonal?: boolean
  /** Solo en algunos casos (p. ej. según la vacuna usada). */
  optional?: boolean
  note?: string
  /** Solo para los nacidos desde este día (incluido), por cambios de calendario por cohorte. */
  bornFrom?: string
  /** Solo para los nacidos hasta este día (incluido). */
  bornUntil?: string
  /** Cuándo se pone, si no es un mes justo: «Entre los 3 y los 4 años», «6.º de Primaria». */
  when?: string
}

/** Una parte de la campaña (VRS o gripe): qué dice ese territorio esta temporada y dónde lo dice. */
export interface CampaignPart {
  text: string
  source: { title: string; url: string }
}

/**
 * La campaña de una temporada (VRS y gripe), aparte del calendario anual: cambia cada otoño. Una parte `null` es que no
 * está verificada (la investigación la marca «NO VERIFICADO»): la pantalla da el texto general y manda al centro de salud.
 */
export interface SeasonCampaign {
  season: string
  /** Fecha de lectura de sus fuentes. */
  reviewedAt: string
  vrs: CampaignPart | null
  flu: CampaignPart | null
}

export interface VaccinePlan {
  id: PlanId
  title: string
  /** Quién lo publica: «Junta de Andalucía», «Xunta de Galicia»… */
  authority: string
  source: { title: string; url: string }
  /** Fecha de lectura de la fuente (la de la investigación). */
  reviewedAt: string
  /** Año del documento, si no es el de la temporada (Aragón 2024, Cataluña 2025…): la pantalla lo dice. */
  documentYear?: number
  /** Vigente desde (si cambió a mitad de año). */
  since?: string
  /** Aviso de fuente para la familia (Ceuta: solo hay uno de otro año y se contradice). */
  warning?: { text: string; url: string }
  /** Dosis solo para grupos concretos (hepatitis B con madre portadora…): se cuentan, no se avisan. */
  groupNotes?: string[]
  doses: PlannedDose[]
  campaign?: SeasonCampaign
}

/**
 * Lo que se dice de una parte de la campaña que no está verificada para ese territorio (018): el texto general del
 * calendario común (`VRS.note`, `GRIPE.note`) y esto, que manda al centro de salud.
 */
export const CAMPAIGN_ASK = 'Las fechas y el lugar de esta temporada os los da vuestro centro de salud.'

export const HEXA = { name: 'Hexavalente', covers: 'Difteria, tétanos, tos ferina, polio, Hib y hepatitis B' }

export const VRS: PlannedDose = {
  id: 'vrs',
  ageMonths: 0,
  name: 'Anticuerpo frente al VRS',
  covers: 'Virus respiratorio sincitial (bronquiolitis)',
  doseNumber: 1,
  seasonal: true,
  note: 'Una dosis en su primera temporada de VRS (de octubre a marzo). Los nacidos en temporada la reciben en la maternidad; los nacidos de abril a septiembre, al empezar la temporada.',
}

export const GRIPE: PlannedDose = {
  id: 'gripe',
  ageMonths: 6,
  name: 'Gripe',
  covers: 'Gripe estacional',
  doseNumber: 1,
  seasonal: true,
  note: 'Una dosis en cada campaña de otoño-invierno entre los 6 y los 59 meses.',
}
