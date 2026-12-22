import type { IconName } from '../../ui/icons/names'
import type { ComponentType } from 'react'
import type { CaptureAction } from '../capture/actions'
import type { FormProps } from '../editor/forms'
import { icon } from './shared'
import { isKnownType, specOf, type TypeSpec } from '../../domain/types/registry'
import type { CaptureKind } from '../../domain/capture'
import type { Draft } from '../../domain/draft'
import type { AnyEntry, Entry, IsoDate, RecordType } from '../../domain/types'
import type { Db } from '../../store/db/types'
import type { Store } from '../../store/records'
import type { Path } from '../../domain/paths'
import { albumModule } from './album'
import { childModule } from './child'
import { contactModule } from './contact'
import { dailyModule } from './daily'
import { documentModule } from './document'
import { doseModule } from './dose'
import { familyFactModule } from './family_fact'
import { foodModule } from './food'
import { foodTryModule } from './food_try'
import { healthModule } from './health'
import { healthFactModule } from './health_fact'
import { interviewModule } from './interview'
import { measurementModule } from './measurement'
import { medicationModule } from './medication'
import { milestoneModule } from './milestone'
import { monthlyModule } from './monthly'
import { noteModule } from './note'
import { procedureModule } from './procedure'
import { questionModule } from './question'
import { reminderModule } from './reminder'
import { sleepModule } from './sleep'
import { vaccineModule } from './vaccine'
import { wordModule } from './word'

/**
 * La parte de interfaz de cada tipo de registro (C1): su icono y, si se apunta a mano, su formulario, su
 * borrador y lo que hace al guardar. Lo puro (etiqueta, resumen, validar, preparar) es su descripción,
 * `src/domain/types/registry.ts`; esto la importa, y `ui/icons` sigue siendo de quien es el icono.
 */
export interface TypeModule<K extends RecordType = RecordType> {
  spec: TypeSpec<K>
  icon(e: Entry<K>): IconName
  /** Su hoja de detalle (`EntryScreen`). */
  view: TypeView<K>
  /** Lo propio de su fila en el Diario; sin ello, la común con `summarize`. */
  timeline?: TypeTimeline<K>
  /** Qué hace cada una de sus filas de «+» (las de `spec.capture`, y la foto, que solo es loseta). */
  capture?: Partial<Record<CaptureKind, CaptureAction>>
  /** Los tipos sin formulario (`child`, `food`, `album`, `reminder`, `dose`) no lo tienen. */
  editor?: TypeEditor<K>
}

/** La fila de un registro en el Diario (`TimelineItemView`), en lo que no es la común. */
export interface TypeTimeline<K extends RecordType = RecordType> {
  /** Destacada (hitos, cartas, fotos del mes). */
  special?(e: Entry<K>): boolean
  /** El subtítulo, en la letra de las cartas. */
  letter?(e: Entry<K>): boolean
  /** Lo que dicen los de este tipo en la fila de su padre (de una visita: sus medidas, sus vacunas, sus medicinas). */
  inParent?(list: Entry<K>[]): string[]
  /** Varios del mismo día van en una sola fila (las palabras): lo que dice y adónde lleva. Con uno solo, la suya. */
  day?: { title(list: Entry<K>[]): string; target(list: Entry<K>[]): Path }
}

/** Lo que recibe cada parte de la hoja de un registro: él, sus hijos y su contacto (el sitio de una visita). */
export interface ViewProps<K extends RecordType = RecordType> {
  entry: Entry<K>
  children: AnyEntry[]
  contact: Entry<'contact'> | null
  /** El subtítulo de `summarize`. */
  subtitle?: string
}

/**
 * La hoja de un registro. Lo común (antetítulo, título, fecha, fotos, documentos, «Editar» y «Eliminar») lo
 * pinta `EntryScreen`; el tipo dice lo suyo. Sin `Body`, el subtítulo de `summarize`.
 */
export interface TypeView<K extends RecordType = RecordType> {
  /** La hoja entera, en vez de la común (los recuerdos tienen su página). */
  Page?: ComponentType<{ entry: Entry<K> }>
  /** El antetítulo, si no es el nombre del tipo. */
  kicker?(e: Entry<K>): string
  /** «Añadido el…», sin día de la semana, hora ni edad (lo que no pasa un día: trámites, papeles, contactos). */
  addedOn?: boolean
  /** Lo primero, antes de las fotos. */
  Lead?: ComponentType<ViewProps<K>>
  /** Lo suyo, entre las fotos y los documentos. */
  Body?: ComponentType<ViewProps<K>>
  /** Si se edita desde su hoja (por omisión, sí). */
  editable?(e: Entry<K>, day: IsoDate): boolean
  /** Si se elimina desde su hoja (por omisión, sí). */
  removable?: boolean
  /** El aviso al eliminarlo, si dice algo más que «… eliminado» (lo que se va con él). */
  removedText?(e: Entry<K>, children: AnyEntry[]): string | undefined
}

interface TypeEditor<K extends RecordType = RecordType> {
  Form: ComponentType<FormProps<K>>
  /** El título de la pantalla al apuntar uno nuevo (al editar, «Editar»). */
  title(d: Draft<K>, params: Record<string, string>): string
  newDraft(params: Record<string, string>, child: Entry<'child'>): Draft<K>
  draftFromEntry(e: Entry<K>, children: Entry[]): Draft<K>
  /** Los hijos que guarda con él, dentro del mismo `batch` (las medidas, vacunas y medicinas de una visita). */
  saveChildren?(ctx: SaveCtx<K>): Promise<void>
  /** Lo que se comprueba con el almacén antes de guardar (que un sueño no choque con otro). */
  check?(d: Draft<K>, ctx: EditorCtx): Promise<string | null>
  /** Uno nuevo que en realidad es de otro ya apuntado (la foto de un mes que ya la tiene): el registro y el borrador con los dos. */
  merge?(d: Draft<K>, ctx: EditorCtx): Promise<{ existing: Entry<K>; draft: Draft<K> } | null>
  /** Lo que se rellena solo al abrir uno nuevo (la firma de quien apunta, el médico de la última visita). */
  enrich?(d: Draft<K>, ctx: EditorCtx): Promise<Draft<K>>
  /** Lo que se hace después de guardar (los avisos del sueño y de los alimentos). */
  afterSave?(ctx: { store: Store; child: Entry<'child'> }): void
}

export interface EditorCtx {
  store: Store
  child: Entry<'child'>
  existing: Entry | null
}

export interface SaveCtx<K extends RecordType = RecordType> {
  store: Store
  tx: Db
  child: Entry<'child'>
  /** El registro ya guardado. */
  saved: Entry<K>
  /** Como estaba al abrir el formulario; `null` si es nuevo. */
  existing: Entry<K> | null
  draft: Draft<K>
  existingChildren: Entry[]
}

export const TYPE_MODULES: { [K in RecordType]: TypeModule<K> } = {
  health: healthModule,
  medication: medicationModule,
  measurement: measurementModule,
  vaccine: vaccineModule,
  health_fact: healthFactModule,
  food_try: foodTryModule,
  sleep: sleepModule,
  milestone: milestoneModule,
  monthly: monthlyModule,
  note: noteModule,
  word: wordModule,
  document: documentModule,
  procedure: procedureModule,
  interview: interviewModule,
  daily: dailyModule,
  contact: contactModule,
  food: foodModule,
  child: childModule,
  album: albumModule,
  reminder: reminderModule,
  dose: doseModule,
  question: questionModule,
  family_fact: familyFactModule,
}

/** El módulo de un tipo o, para uno que este móvil no conoce, el genérico: solo lectura, sin editar ni borrar. */
export function moduleOf(type: string): TypeModule {
  // Los miembros del editor son de su tipo; quien llama con un tipo cualquiera le pasa un borrador de ese tipo.
  return isKnownType(type) ? (TYPE_MODULES[type] as unknown as TypeModule) : { spec: specOf(type), icon, view: UNKNOWN_VIEW }
}

const UNKNOWN_VIEW: TypeView = { editable: () => false, removable: false }
