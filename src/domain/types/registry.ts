import { formatLongDate } from '../dates'
import type { Category } from '../labels'
import type { CaptureGroup, CaptureKind } from '../capture'
import type { Draft } from '../draft'
import type { DataByType, Entry, IsoDate, RecordType } from '../types'
import { albumSpec } from './album'
import { childSpec } from './child'
import { contactSpec } from './contact'
import { dailySpec } from './daily'
import { documentSpec } from './document'
import { doseSpec } from './dose'
import { familyFactSpec } from './family_fact'
import { foodSpec } from './food'
import { foodTrySpec } from './food_try'
import { healthSpec } from './health'
import { healthFactSpec } from './health_fact'
import { interviewSpec } from './interview'
import { measurementSpec } from './measurement'
import { medicationSpec } from './medication'
import { milestoneSpec } from './milestone'
import { monthlySpec } from './monthly'
import { noteSpec } from './note'
import { procedureSpec } from './procedure'
import { questionSpec } from './question'
import { reminderSpec } from './reminder'
import { sleepSpec } from './sleep'
import { vaccineSpec } from './vaccine'
import { wordSpec } from './word'

/**
 * La descripción pura de cada tipo de registro (C1): lo que el dominio sabe de él, sin pantallas. De aquí
 * derivan `kinds.ts` (`TYPE_LABEL`, `TYPE_CATEGORY`, `TIMELINE_TYPES`, `summarize`), `capture.ts` (las filas de
 * «+»), `CHILD_TYPES` del detalle y la lista de avisos al guardar. Su parte de interfaz (icono, formulario…)
 * es `src/app/types/registry.ts`, que importa esta y nunca al revés.
 */
export interface TypeSpec<K extends RecordType = RecordType> {
  type: K
  label: string
  /** Su nombre es femenino: «Vacuna eliminada». */
  feminine?: boolean
  category: Category
  /** Título y subtítulo para listas y el Diario. */
  summarize(e: Entry<K>): { title: string; subtitle?: string }
  /** Los tipos de sus hijos: la única fuente de `CHILD_TYPES` y de la lista de avisos de `saveDraft`. */
  childTypes?: RecordType[]
  /** Sale en el Diario (`TIMELINE_TYPES`). */
  inTimeline?: boolean
  /** Sus filas en «+», en este orden dentro de su grupo. */
  capture?: CaptureSpec[]
  /** Un mensaje si falta algo imprescindible (la fecha la mira `validate` para todos). */
  validate?(d: Draft<K>): string | null
  /** Lo que se guarda, si no es el borrador tal cual (la postura de la medida, la hora del sueño…). */
  prepare?(d: Draft<K>, ctx: { child: Entry<'child'>; existing: Entry<K> | null }): { date: IsoDate; time: string | null; data: DataByType[K] }
}

/** Una fila de «+»: su grupo y desde o hasta qué edad tiene sentido. */
export interface CaptureSpec {
  kind: CaptureKind
  group: CaptureGroup
  /** Solo nacida. */
  bornOnly?: boolean
  /** Ya nacida, desde estos meses. */
  fromMonths?: number
  /** Ya nacida, hasta estos meses (incluidos). */
  untilMonths?: number
}

// El orden de este objeto es el de las filas de «+» dentro de cada grupo.
export const TYPE_SPECS: { [K in RecordType]: TypeSpec<K> } = {
  health: healthSpec,
  medication: medicationSpec,
  measurement: measurementSpec,
  vaccine: vaccineSpec,
  health_fact: healthFactSpec,
  food_try: foodTrySpec,
  sleep: sleepSpec,
  milestone: milestoneSpec,
  monthly: monthlySpec,
  note: noteSpec,
  word: wordSpec,
  document: documentSpec,
  procedure: procedureSpec,
  interview: interviewSpec,
  daily: dailySpec,
  contact: contactSpec,
  food: foodSpec,
  child: childSpec,
  album: albumSpec,
  reminder: reminderSpec,
  dose: doseSpec,
  question: questionSpec,
  family_fact: familyFactSpec,
}

/**
 * Un tipo que este móvil no conoce: llega por Drive desde una versión más nueva (la web se actualiza sola y
 * la APK no, D43). Se lee como «Registro», en Otros, con su fecha; no se edita ni se borra aquí.
 */
const UNKNOWN: Omit<TypeSpec, 'type'> = {
  label: 'Registro',
  category: 'other',
  summarize: (e) => ({ title: 'Registro', subtitle: e.date ? formatLongDate(e.date) : undefined }),
}

export function isKnownType(type: string): type is RecordType {
  return Object.hasOwn(TYPE_SPECS, type)
}

/** La descripción de un tipo o, para uno que este móvil no conoce, la genérica. */
export function specOf(type: string): TypeSpec {
  return isKnownType(type) ? (TYPE_SPECS[type] as TypeSpec) : { ...UNKNOWN, type: type as RecordType }
}

/** Todas las descripciones, en el orden de `TYPE_SPECS`. */
export const ALL_SPECS = Object.values(TYPE_SPECS) as TypeSpec[]

/**
 * Una tabla por tipo que, para un tipo que este móvil no conoce, da `fallback` en vez de `undefined`: así
 * `TYPE_LABEL[e.type]` o `TYPE_ICON[e.type]` no rompen una pantalla con un registro de una versión más nueva.
 */
export function withFallback<V>(table: Record<RecordType, V>, fallback: V): Record<RecordType, V> {
  return new Proxy(table, { get: (t, k, r) => (typeof k === 'string' && !(k in t) ? fallback : Reflect.get(t, k, r)) })
}
