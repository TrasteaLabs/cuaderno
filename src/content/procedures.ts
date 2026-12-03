/**
 * Plantillas generales de los trámites habituales tras un nacimiento en España (019). Las de salud que organiza cada
 * comunidad llevan `regional`: aquí solo lo común, sin plazos; cómo se hacen en cada territorio está en `procedures`
 * de su fichero (`ayudas/<territorio>.ts`), y `templateFor` (`domain/procedures.ts`) los mezcla.
 * Revisadas el 2026-11-30, la fecha de `PROCEDURES_REVIEWED_AT` (detalle y fuentes:
 * docs/investigacion/ayudas-comunidades/estatal.md, antes docs/investigacion/tramites.md). Se revisa cada enero
 * (src/content/REVISION.md). Las prestaciones, deducciones y ayudas están en `aids.ts` (D48).
 * Solo se incluye lo verificado; lo que depende de cada caso se indica como tal.
 */

export type ProcedurePhase = 'nacimiento' | 'primeros-meses' | 'cuando-haga-falta'

export interface ProcedureTemplate {
  id: string
  title: string
  /** Cómo se nombra en «Después de …». */
  short?: string
  category: 'identidad' | 'salud' | 'prestaciones' | 'otros'
  phase: ProcedurePhase
  /** Obligatorio por ley (o imprescindible en la práctica). */
  essential: boolean
  /** Plazo en días desde el nacimiento, si existe. */
  deadlineDays?: number
  when: string
  where: string
  documents: string[]
  notes?: string
  url: string
  source: string
  dependsOn?: string[]
  /** No todas las familias lo necesitan: se añade como «no aplica» si no se elige. */
  optional?: boolean
  /**
   * Lo organiza el servicio de salud de cada comunidad (019): el texto de aquí es el general; cada territorio pone el
   * suyo en `procedures` de su fichero (`ayudas/<territorio>.ts`) o, si no lo tiene verificado, enlaza su servicio.
   */
  regional?: boolean
}

export const PROCEDURES_REVIEWED_AT = '2026-11-30'

/**
 * Plantillas que ya no se ofrecen. Los trámites creados con ellas no se borran (los datos se
 * conservan), pero no salen en Papeles: el anticuerpo frente al VRS vive en Vacunas (D48).
 */
export const RETIRED_TEMPLATE_IDS = ['vrs-nirsevimab']

export const PROCEDURE_TEMPLATES: ProcedureTemplate[] = [
  {
    id: 'registro-civil',
    short: 'la inscripción',
    title: 'Inscripción en el Registro Civil',
    category: 'identidad',
    phase: 'nacimiento',
    essential: true,
    deadlineDays: 10,
    when: 'Normalmente la hace el hospital y la envía en las 72 h siguientes al nacimiento. Si no, los progenitores tienen 10 días para declararlo en la oficina del Registro Civil.',
    where: 'En el propio hospital (envío telemático) o en la Oficina del Registro Civil.',
    documents: ['Parte acreditativo del nacimiento que da el hospital', 'Formulario de declaración firmado (nombre y orden de los apellidos)', 'Acreditación del matrimonio, si procede', 'DNI/NIE de los progenitores (solo si os oponéis a la consulta de oficio)'],
    notes: 'Es el primer trámite: casi todos los demás dependen de él. Desde 2021 ya no se expide libro de familia: el padrón y la Seguridad Social admiten en su lugar el certificado de nacimiento.',
    url: 'https://sede.mjusticia.gob.es/tramites/inscripcion-nacimiento',
    source: 'Ministerio de Justicia · Ley 20/2011 del Registro Civil',
  },
  {
    id: 'alta-beneficiaria-ss',
    short: 'el alta en la Seguridad Social',
    title: 'Alta del bebé en la Seguridad Social',
    category: 'salud',
    phase: 'nacimiento',
    essential: true,
    when: 'Lo antes posible tras la inscripción: hace falta para su tarjeta sanitaria. Con menos de 3 meses suele resolverse al momento.',
    where: 'Portal «Tu Seguridad Social» (Cl@ve o certificado) o la vía sin certificado del INSS (con una foto del DNI).',
    documents: ['Ninguno si tiene menos de 3 meses (el Registro Civil envía los datos)', 'Certificado de nacimiento si tiene más de 3 meses'],
    notes: 'Si algún progenitor es mutualista (MUFACE…) y elegís la mutualidad, el alta se hace allí.',
    url: 'https://revista.seg-social.es/-/como-dar-de-alta-a-un-beneficiario-en-la-seguridad-social',
    source: 'Seguridad Social',
    dependsOn: ['registro-civil'],
  },
  {
    id: 'tarjeta-sanitaria-pediatra',
    title: 'Tarjeta sanitaria y pediatra',
    category: 'salud',
    phase: 'nacimiento',
    essential: true,
    regional: true,
    when: 'Tras el alta en la Seguridad Social. Lo organiza el servicio de salud de vuestra comunidad: cómo se asigna el pediatra y cómo llega la tarjeta cambia en cada una.',
    where: 'Vuestro centro de salud.',
    documents: [],
    url: '',
    source: 'El servicio de salud de vuestra comunidad',
    dependsOn: ['registro-civil', 'alta-beneficiaria-ss'],
  },
  {
    id: 'cribados-neonatales',
    title: 'Prueba del talón y cribado auditivo',
    category: 'salud',
    phase: 'nacimiento',
    essential: true,
    regional: true,
    when: 'A los recién nacidos se les hacen dos cribados: la prueba del talón y la de audición. Cuándo se hacen y qué miran lo organiza el servicio de salud de vuestra comunidad. Comprobad al salir del hospital si están hechas y, si falta alguna, dónde se hace.',
    where: 'Donde diga vuestro servicio de salud: preguntadlo en la maternidad al dar el alta.',
    documents: ['Informe de alta del bebé'],
    url: '',
    source: 'El servicio de salud de vuestra comunidad',
  },
  {
    id: 'visita-puerperal',
    title: 'Visita puerperal (madre y bebé)',
    short: 'la visita puerperal',
    category: 'salud',
    phase: 'nacimiento',
    essential: true,
    regional: true,
    when: 'Después del parto hay una visita en atención primaria para la madre y el bebé. Cuándo es y quién da la cita lo organiza el servicio de salud de vuestra comunidad: preguntadlo al dar el alta.',
    where: 'Vuestro centro de salud.',
    documents: ['Informes de alta de la madre y del bebé'],
    url: '',
    source: 'El servicio de salud de vuestra comunidad',
  },
  {
    id: 'empadronamiento',
    short: 'el empadronamiento',
    title: 'Empadronamiento',
    category: 'otros',
    phase: 'primeros-meses',
    essential: true,
    deadlineDays: 365,
    when: 'Normalmente se hace de oficio: el Registro Civil lo comunica cada mes al municipio donde reside la madre según la inscripción. Conviene comprobarlo: el volante se pide para el DNI y para ayudas. Si no está hecho, hay un año desde el nacimiento para pedirlo.',
    where: 'Ayuntamiento del domicilio (padrón o sede electrónica municipal).',
    documents: ['Hoja padronal firmada (normalmente por ambos progenitores)', 'DNI/NIE de los progenitores', 'Certificado de nacimiento'],
    url: 'https://www.boe.es/buscar/doc.php?id=BOE-A-2020-4784',
    source: 'Resolución de 17/02/2020 (gestión del Padrón) · Ley 7/1985',
    dependsOn: ['registro-civil'],
  },
  {
    id: 'seguro-privado',
    title: 'Incluir al bebé en el seguro médico privado',
    category: 'salud',
    phase: 'nacimiento',
    essential: false,
    optional: true,
    when: 'Si tenéis seguro privado: cuanto antes. Cada póliza fija su propio plazo para incluir al recién nacido sin carencias; revisad la vuestra.',
    where: 'Vuestra aseguradora.',
    documents: ['Certificado de nacimiento', 'Datos de la póliza del titular'],
    url: '',
    source: 'Depende de cada póliza (no hay norma general)',
    dependsOn: ['registro-civil'],
  },
  {
    id: 'alta-mutualidad',
    title: 'Alta en la mutualidad (MUFACE…)',
    category: 'salud',
    phase: 'nacimiento',
    essential: false,
    optional: true,
    when: 'Solo si algún progenitor es mutualista (MUFACE, ISFAS, MUGEJU) y elegís la mutualidad.',
    where: 'En MUFACE: su sede electrónica, sus oficinas con cita o un registro, con el impreso AB_2_2025. En las otras, la suya.',
    documents: ['Certificado de inscripción del nacimiento', 'Documento de afiliación del mutualista'],
    url: 'https://muface.es/mutualistas/beneficiarios',
    source: 'MUFACE',
    dependsOn: ['registro-civil'],
  },
  {
    id: 'certificado-nacimiento',
    short: 'el certificado de nacimiento',
    title: 'Certificado literal de nacimiento',
    category: 'identidad',
    phase: 'cuando-haga-falta',
    essential: false,
    when: 'Cuando os lo pidan (DNI, pasaporte, ayudas, guardería…). Con Cl@ve se obtiene al momento.',
    where: 'Sede electrónica del Ministerio de Justicia.',
    documents: ['Cl@ve o certificado digital (para obtenerlo al momento)'],
    notes: 'Para DNI o pasaporte se pide por el trámite general, no por el rápido.',
    url: 'https://sede.mjusticia.gob.es/es/tramites/certificado-nacimiento',
    source: 'Ministerio de Justicia',
    dependsOn: ['registro-civil'],
  },
  {
    id: 'dni',
    title: 'DNI',
    category: 'identidad',
    phase: 'cuando-haga-falta',
    essential: false,
    when: 'Voluntario antes de los 14 años; útil para viajar por la UE. Si se expide antes de los 5 años vale 2 años.',
    where: 'Unidad de Documentación de la Policía Nacional, con cita previa.',
    documents: ['Presencia del bebé y de quien ejerce la patria potestad (con su DNI)', 'Foto en color 32×26 mm, fondo blanco', 'Volante de empadronamiento de menos de 3 meses', 'Certificado literal de nacimiento «para DNI» de menos de 6 meses', 'Pago de la tasa (12 €; gratis con título de familia numerosa)'],
    notes: 'También es gratis para los menores de 14 años de un hogar que pida el Ingreso Mínimo Vital.',
    url: 'https://www.dnielectronico.es/PortalDNIe/PRF1_Cons02.action?pag=REF_410',
    source: 'Policía Nacional · RD 255/2025',
    dependsOn: ['registro-civil', 'empadronamiento', 'certificado-nacimiento'],
  },
  {
    id: 'pasaporte',
    title: 'Pasaporte',
    category: 'identidad',
    phase: 'cuando-haga-falta',
    essential: false,
    when: 'Solo para viajar fuera de la UE, el EEE y Suiza. Antes de los 5 años vale 2 años.',
    where: 'Unidad de Documentación de la Policía Nacional, con cita previa.',
    documents: ['Consentimiento de todos los titulares de la patria potestad', 'DNI del bebé o certificado literal de nacimiento «para pasaporte» de menos de 6 meses', 'Foto', 'Pago de la tasa (30 €; gratis con título de familia numerosa)'],
    url: 'https://www.dnielectronico.es/PortalDNIe/PRF1_Cons02.action?pag=REF_1082',
    source: 'Policía Nacional',
    dependsOn: ['registro-civil', 'certificado-nacimiento'],
  },
]

export const PHASE_LABEL: Record<ProcedurePhase, string> = {
  nacimiento: 'Al nacer',
  'primeros-meses': 'Primeros meses',
  'cuando-haga-falta': 'Cuando haga falta',
}

/** Avisos generales que no son trámites. */
export const PAPERS_NOTES: { title: string; text: string; url: string; source: string }[] = [
  {
    title: 'El libro de familia ya no se expide',
    text: 'Desde el 30/04/2021 no se expiden libros nuevos; los que ya había siguen valiendo. En los trámites que conocemos que lo piden (el padrón, la Seguridad Social), sirve en su lugar el certificado de nacimiento.',
    url: 'https://www.boe.es/buscar/act.php?id=BOE-A-2011-12628',
    source: 'Ley 20/2011, disposición transitoria 3.ª',
  },
]

export function templateById(id: string | null | undefined): ProcedureTemplate | undefined {
  return id ? PROCEDURE_TEMPLATES.find((t) => t.id === id) : undefined
}
