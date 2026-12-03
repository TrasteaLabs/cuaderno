/**
 * Tipos de registro. Cada uno guarda sus campos en `data`; los comunes (fecha, hijo, padre…)
 * van en columnas. Añadir un campo opcional no requiere migración. Si un cambio no es
 * compatible, se sube la versión `v` del tipo y se normaliza al leer (ver normalize.ts).
 */

export type RecordType =
  | 'child'
  | 'note'
  | 'milestone'
  | 'monthly'
  | 'health'
  | 'measurement'
  | 'vaccine'
  | 'health_fact'
  | 'food_try'
  | 'food'
  | 'sleep'
  | 'procedure'
  | 'document'
  | 'contact'
  | 'album'
  | 'reminder'
  | 'interview'
  | 'daily'
  | 'medication'
  | 'dose'
  | 'word'
  | 'question'
  | 'family_fact'

/** Fecha local `YYYY-MM-DD`. */
export type IsoDate = string
/** Hora local `HH:MM`. */
export type IsoTime = string
/** Fecha y hora ISO completa (con zona). */
export type IsoDateTime = string

export interface IdValue {
  label: string
  value: string
}

export interface ChildData {
  name: string
  sex: 'f' | 'm' | null
  /** false mientras birthDate es la fecha prevista de parto. */
  born?: boolean
  birthDate: IsoDate
  birthTime?: IsoTime | null
  birthPlace?: string
  birthWeightKg?: number | null
  birthLengthCm?: number | null
  birthHeadCm?: number | null
  /** Foto de perfil (Hoy, el expediente, la barra): se cambia cuando se quiera. */
  photoFileId?: string | null
  /**
   * Foto al nacer («Nace» y el nombre en el Diario). Sin este campo (cuadernos anteriores a la 0.22), la
   * foto de perfil era también la del nacimiento: ver `birthPhotoOf`.
   */
  birthPhotoFileId?: string | null
  /** Identificadores para trámites y consultas (CIP, NSS, DNI…). */
  ids: IdValue[]
  bloodType?: string
  /** Seguro médico privado: póliza y, si la tiene, su número de tarjeta o de asegurada. */
  insurance?: { company?: string; policy?: string; memberNumber?: string; phone?: string; notes?: string }
  pediatricianId?: string | null
  healthCenterId?: string | null
  /**
   * Dónde vive la familia (018, D104): un territorio de `content/calendarios/base.ts` (`REGIONS`) o `comun` («Prefiero
   * no decirlo»). Es de la casa: se escribe igual en todos los hijos. Se queda con este nombre (renombrarlo sería una
   * migración) y es texto libre a propósito: un móvil con otra versión puede traer un valor que esta no conoce
   * (`planOf` lo lee como el común). Sin valor, un cuaderno de antes: Andalucía.
   */
  vaccinePlan?: string
  /**
   * Solo en el País Vasco (019): el territorio histórico, `alava`, `bizkaia` o `gipuzkoa` (las deducciones son de cada
   * Diputación). De la casa, como `vaccinePlan`; texto libre: un valor que esta versión no conoce es «sin decir».
   */
  foralTerritory?: string
  notes?: string
}

/**
 * Campos comunes de los recuerdos (D32). Todos opcionales: los registros anteriores se leen igual.
 */
export interface MemoryFields {
  /** Quién lo apuntó («Mamá», «Papá»…), según el móvil (meta `author`). */
  author?: string
  /** Marcado con el corazón: portada del mes y lo primero que entra en el libro. */
  favorite?: boolean
  /** Con quién estaba. */
  people?: string[]
  place?: string
  /** Pie de cada foto, por id de archivo. También es su texto alternativo. */
  captions?: Record<string, string>
  /** No mostrar en «Tal día como hoy». */
  hideFromPast?: boolean
  /** Solo para los padres: no entra en su archivo ni en «Mirar juntas». */
  private?: boolean
  /** Dónde se hizo, aproximado (D35): de la foto o del móvil al guardar un recuerdo del día. */
  geo?: Geo | null
}

/** Ubicación aproximada, redondeada a 3 decimales (unos 100 m). */
export interface Geo {
  lat: number
  lon: number
}

export interface NoteData extends MemoryFields {
  title?: string
  text?: string
  /** Carta para que ella la lea de mayor. */
  letter?: boolean
  /** Carta cerrada hasta este día (cierre simbólico, D32). */
  openOn?: IsoDate | null
  /** Abierta antes de su fecha (se guarda cuándo). */
  openedEarly?: IsoDateTime | null
  files: string[]
}

export interface MilestoneData extends MemoryFields {
  title: string
  text?: string
  files: string[]
  /** Id de la sugerencia de hito de la que viene (primer diente…). */
  suggestionId?: string | null
  /** Detalles libres («dónde», «con quién»…). */
  details?: IdValue[]
}

export interface MonthlyData extends MemoryFields {
  /** Mes cumplido (1, 2, 3…). 0 = recién nacida. */
  month: number
  text?: string
  files: string[]
  /** Qué foto es la del mes, si hay varias. */
  coverFileId?: string | null
}

/**
 * Su primer mes, día a día (U3-05): una foto cada día del 1 (el día que nace) al 30, para ver cómo le
 * cambia la cara. Un registro por día; si hay varias fotos, `coverFileId` dice cuál es la del día.
 */
export interface DailyData extends MemoryFields {
  /** Día de vida: 1 es el día que nace. */
  day: number
  text?: string
  files: string[]
  coverFileId?: string | null
}

/** Entrevista de cumpleaños (D32): las mismas preguntas cada año. */
export interface InterviewData extends Pick<MemoryFields, 'author' | 'private'> {
  /** Años que cumple. */
  age: number
  answers: { questionId: string; text?: string; audioFileId?: string | null }[]
  files: string[]
}

export type HealthKind =
  | 'revision'
  | 'consulta'
  | 'urgencias'
  | 'enfermedad'
  | 'prueba'
  | 'medicacion'
  | 'ingreso'
  | 'otro'

export interface HealthData {
  kind: HealthKind
  title: string
  text?: string
  contactId?: string | null
  place?: string
  /** Para enfermedades, medicación o ingresos con duración. */
  endDate?: IsoDate | null
  diagnosis?: string
  treatment?: string
  files: string[]
  /** Documentos de Papeles enlazados a esta consulta (D58). */
  documentIds?: string[]
}

/**
 * Una medicina y su pauta (D45). Cuelga de la visita en que la mandaron (`parentId`) o va suelta.
 * La fecha y la hora del registro son las de la primera toma. La app solo repite la pauta que
 * apunta la familia: no calcula dosis.
 */
export interface MedicationData {
  name: string
  /** Lo que se da cada vez, tal cual: «2,5 ml», «1 gota», «medio sobre». */
  dose?: string
  /** Cada cuántas horas. null: solo si hace falta (sin avisos). */
  everyHours: number | null
  /** Días de tratamiento desde la primera toma. */
  days?: number | null
  /** O hasta qué día (incluido). Sin `days` ni `endDate`, no tiene fin. */
  endDate?: IsoDate | null
  /** «Si hace falta»: las horas que, según la pauta, deben pasar entre tomas. */
  minHours?: number | null
  /** Se dejó antes de lo previsto (o se terminó una sin fin). */
  stoppedAt?: IsoDateTime | null
  /**
   * Tomas dadas a otra hora que mueven el horario (D55): desde la toma prevista `from`, esa y todas las
   * siguientes se corren `minutes`. El número de tomas no cambia, así que el final se corre igual.
   */
  shifts?: { from: IsoDateTime; minutes: number }[]
  text?: string
}

/** Una toma dada (D45). Cuelga de su medicina. */
export interface DoseData {
  at: IsoDateTime
  /** La toma de la pauta que cubre (hora prevista). null: una toma fuera de pauta o «si hace falta». */
  slot?: IsoDateTime | null
  /** Quién la dio (la firma de este móvil, en Ajustes). */
  by?: string
}

/**
 * Una palabra suya (2.2.0, D75): como la dice (`word`, «aba»), lo que quiere decir si no se entiende (`means`, «agua») y
 * cómo fue. La fecha del registro es el día en que la dijo. Nada la compara con nada.
 */
export interface WordData {
  word: string
  means?: string
  context?: string
}

export interface MeasurementData {
  weightKg?: number | null
  lengthCm?: number | null
  headCm?: number | null
  /** Tumbada (longitud) o de pie (talla). Por defecto: tumbada hasta los 2 años. */
  position?: 'lying' | 'standing' | null
  note?: string
}

export interface VaccineData {
  /** Dosis del calendario que cubre (una vacuna combinada puede cubrir varias). */
  doseIds: string[]
  name: string
  lot?: string
  place?: string
  text?: string
  files: string[]
}

export type FactKind = 'alergia' | 'intolerancia' | 'condicion' | 'otro'

export interface HealthFactData {
  kind: FactKind
  title: string
  status: 'activa' | 'resuelta'
  resolvedOn?: IsoDate | null
  severity?: string
  text?: string
  files: string[]
}

/**
 * Cómo le sentó (D23). Se apunta lo que se ve, sin graduar: «algo» (qué, en las notas) o un
 * diagnóstico del pediatra. leve, moderada y grave son de los registros anteriores a la 0.8 y se
 * siguen mostrando tal cual (solo se añade, nunca se borra).
 */
export type Reaction = 'ninguna' | 'algo' | 'diagnosticada' | 'leve' | 'moderada' | 'grave'

export interface FoodTryData {
  foodId: string
  /** Copia del nombre por si el alimento personalizado se borra. */
  foodName: string
  reaction: Reaction | null
  /** -1 no le gustó, 0 indiferente, 1 le gustó. */
  liked?: -1 | 0 | 1 | null
  form?: string
  text?: string
  files: string[]
}

export interface FoodData {
  name: string
  group: string
  allergen?: string | null
}

export interface SleepData {
  start: IsoDateTime
  /** null mientras está dormida (cronómetro en marcha). */
  end: IsoDateTime | null
  kind: 'siesta' | 'noche'
  /** Despertares dentro de este sueño (sobre todo de noche), apuntados con un toque. */
  wakes?: SleepWake[]
  /** Número de despertares escrito a mano (registros antiguos o sin detalle). Si hay `wakes`, manda `wakes`. */
  wakings?: number | null
  /** Cómo se durmió (opcional): en su cuna, en brazos, tomando… Solo para recordarlo, sin análisis. */
  fellAsleep?: string | null
  /** 1 mala, 2 regular, 3 buena. Ya no se pide (D22); se conserva y se muestra en los registros antiguos. */
  quality?: 1 | 2 | 3 | null
  text?: string
}

export interface SleepWake {
  start: IsoDateTime
  /** null mientras está despierta. */
  end: IsoDateTime | null
  /** Qué pasó (opcional): toma, consuelo… */
  what?: string[]
}

export type ProcedureStatus = 'pendiente' | 'en_curso' | 'hecho' | 'no_aplica'

export interface ProcedureData {
  title: string
  category: string
  status: ProcedureStatus
  dueDate?: IsoDate | null
  nextStep?: string
  text?: string
  templateId?: string | null
  documentIds: string[]
  files: string[]
  /** Resultado del trámite (nº de DNI, de afiliación…) */
  result?: string
  history: { status: ProcedureStatus; at: IsoDateTime }[]
}

export type DocumentCategory = 'identidad' | 'salud' | 'familia' | 'prestaciones' | 'otros'

export interface DocumentData {
  title: string
  category: DocumentCategory
  number?: string
  issuedOn?: IsoDate | null
  expiresOn?: IsoDate | null
  text?: string
  files: string[]
}

export interface ContactData {
  name: string
  /** Pediatra, Matrona, Centro de salud… o lo que se escriba en «Otro». */
  role: string
  /** Persona, centro o escuela infantil (los antiguos no lo tienen: ver contactKind). */
  kind?: 'persona' | 'centro' | 'escuela'
  sector?: 'publica' | 'privada'
  /** Solo para «Especialista». */
  specialty?: string
  /** Para personas: dónde atiende. */
  center?: string
  /** Para personas: el centro guardado donde atiende (D58); `center` lleva su nombre. */
  centerId?: string | null
  phone?: string
  address?: string
  email?: string
  text?: string
}

export interface AlbumData {
  title: string
  subtitle?: string
  from: IsoDate
  to: IsoDate
  include: { monthly: boolean; milestones: boolean; letters: boolean; notes: boolean; measures?: boolean }
  coverFileId?: string | null
  intro?: string
  style?: 'clasico' | 'claro'
  /** Libro del año (`year`: años que cumplía al empezar) o de fechas a fechas. */
  kind?: 'year' | 'custom'
  year?: number
  /** Registros quitados a mano de la selección automática (libro A4 de la 0.12.0). */
  excluded?: string[]

  // ── Álbum editable en cuadrado de 21 cm (D34). Si falta `format`, es un libro de la 0.12.0. ──
  format?: 'square21'
  /** Álbum recomendado del que viene (`year:0`, `summer:2027`, `trip:2027-08-01`…). */
  recommended?: string | null
  /** Cómo se agrupan las páginas: por mes de vida, por semana o por día. */
  grouping?: 'month' | 'week' | 'day'
  /** Fotos del álbum (ids de archivo). Dentro de cada mes, la primera es la grande. */
  selection?: string[]
  /** Composición elegida a mano, por página. */
  variants?: Record<string, string>
  /** Páginas quitadas. */
  hidden?: string[]
  /** Textos escritos a mano, por página y campo (`m3:text`, `cover:sub`…). */
  texts?: Record<string, string>
  /** Encuadre (punto focal, 0–100) y pie de cada foto. */
  photo?: Record<string, { fx?: number; fy?: number; caption?: string }>
  /** Peso y longitud en la etiqueta de cada mes. */
  measures?: boolean
  /** Cartas abiertas al final. */
  letters?: boolean
  backFileId?: string | null
  coverStyle?: 'photo' | 'illustrated'
}

export interface ReminderData {
  title: string
  done: boolean
  text?: string
}

/**
 * La marca de origen de una respuesta del asistente (005, H17), copiada como datos: es la misma forma que `Origin`
 * de `src/assistant/ask.ts`, sin importarlo (el dominio no depende del asistente).
 */
export type QuestionOrigin =
  | { kind: 'notebook' }
  | { kind: 'guide'; title: string; sourceTitle: string; url: string; reviewedAt: IsoDate }
  | { kind: 'ai' }

/** Una duda (005, H22): la pregunta de crianza y su respuesta, guardadas solas al acabar la respuesta. */
export interface QuestionData {
  question: string
  answer: string
  origin: QuestionOrigin[]
  /** «Para preguntar al pediatra» (se marca en Dudas, H23). */
  forPediatrician: boolean
  /** Quién preguntó, según el móvil (meta `author`). */
  author?: string
  /** El proveedor y el modelo que respondieron. */
  provider: string
  model: string
}

/** Un hecho de «Lo que sabe de vosotros» (005, H24): una línea corta que sale con cada pregunta. */
export interface FamilyFactData {
  text: string
  author?: string
}

export interface DataByType {
  child: ChildData
  note: NoteData
  milestone: MilestoneData
  monthly: MonthlyData
  health: HealthData
  measurement: MeasurementData
  vaccine: VaccineData
  health_fact: HealthFactData
  food_try: FoodTryData
  food: FoodData
  sleep: SleepData
  procedure: ProcedureData
  document: DocumentData
  contact: ContactData
  album: AlbumData
  reminder: ReminderData
  interview: InterviewData
  daily: DailyData
  medication: MedicationData
  dose: DoseData
  word: WordData
  question: QuestionData
  family_fact: FamilyFactData
}

export interface Entry<K extends RecordType = RecordType> {
  id: string
  type: K
  childId: string | null
  parentId: string | null
  date: IsoDate | null
  time: IsoTime | null
  data: DataByType[K]
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
  deletedAt: IsoDateTime | null
  hlc: string
  device: string
}

export type AnyEntry = { [K in RecordType]: Entry<K> }[RecordType]

export interface FileMeta {
  id: string
  mime: string
  name: string
  ext: string
  size: number
  width: number | null
  height: number | null
  hasThumb: boolean
  /** Fecha de la foto (EXIF), si se conoce. */
  takenAt: IsoDateTime | null
  createdAt: IsoDateTime
  deletedAt: IsoDateTime | null
  hlc: string
  device: string
}
