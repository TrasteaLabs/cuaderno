import type { AidGuide, TerritoryContent } from './base'

/**
 * Ciudad Autónoma de Melilla: `docs/investigacion/ayudas-comunidades/melilla.md`, consultado el 2026-11-30.
 *
 * Melilla no tiene tramo autonómico de deducciones del IRPF: sus residentes usan la escala de la Ley del IRPF y el
 * mínimo por descendientes del Estado (la ficha del Estado). Lo propio de la ciudad en la renta es la deducción del
 * art. 68.4 de la LIRPF por rentas obtenidas en Ceuta o Melilla, que no depende de tener hijos. La sanidad pública
 * es del Estado, por el INGESA.
 *
 * Las ayudas por bebé (Bono Bebé, alimentación infantil, pañales y acceso a escuelas infantiles) son de servicios
 * sociales y están en el reglamento de 2018 (BOME extraordinario n.º 4). Ese reglamento se modificó en 2026 y no se
 * ha localizado el texto definitivo: las fichas llevan los requisitos de 2018 y un aviso que manda a comprobarlos
 * con los Servicios Sociales. Las cuantías publicadas son máximos, según baremo.
 *
 * Fuera, por NO VERIFICADO: lo que cambia la modificación de 2026 (solo lo dice la prensa); cómo se pide el Bono
 * Bebé en la práctica (no hay ficha en la sede); ayudas económicas propias para familias numerosas; el laboratorio de
 * la prueba del talón y cuántas enfermedades cubre en Melilla; los pasos del alta sanitaria del recién nacido; el día
 * de la visita puerperal y de la primera revisión; y el órgano del título de familia monoparental (el real
 * decreto-ley deja la expedición a la Ciudad desde el 1 de enero de 2027, y ya está en la ficha del Estado).
 */

const AEAT_DEDUCCION = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c16-deducciones-generales-cuota/deduccion-rentas-obtenidas-ceuta-melilla.html'
const REGLAMENTO_2018 = 'https://bomemelilla.es/bome/descargar/BOME-AX-2018-4.pdf'
const CONSULTA_2026 = 'https://bomemelilla.es/bome/BOME-B-2026-6346'
const BOME_6380 = 'https://bomemelilla.es/bome/descargar/BOME-B-2026-6380.pdf'
const BOME_6380_CONVOCATORIA = 'https://bomemelilla.es/bome/BOME-B-2026-6380/articulo/557'
const ESCUELAS_FICHA = 'https://www.melilla.es/melillaPortal/contenedor.jsp?seccion=s_fdoc_d4_v1.jsp&contenido=17055&tipo=5&nivel=1400'
const NUMEROSA_WEB =
  'https://www.melilla.es/melillaPortal/contenedor.jsp?seccion=s_fdes_d4_v1.jsp&codbusqueda=178&language=es&codResi=1&codMenuPN=601&codMenuSN=2&codMenuTN=151&codMenu=305&layout=contenedor.jsp'
const NUMEROSA_SEDE = 'https://sede.melilla.es/sta/CarpetaPrivate/Login?APP_CODE=STA&PAGE_CODE=CERTFAMNUM'
const LIBRE_ELECCION = 'https://sede.mscbs.gob.es/ciudadanos/procAdministrativos.do?tipo=detallar&cod=080630'
const INGESA_MELILLA = 'https://ingesa.sanidad.gob.es/melilla'
const INGESA_FORMULARIO = 'https://ingesa.sanidad.gob.es/melilla/Formulario-contacto.html'
const INGESA_NINO = 'https://ingesa.sanidad.gob.es/melilla/Ciudadania/Programas-de-Salud/Atenci-n-al-ni-o.html'
const FOLLETO_OIDO = 'https://ingesa.sanidad.gob.es/dam/jcr:ff3adae8-bae3-4ce7-b901-051b97dcfb05/Cribado_Auditivo_Neonatal.pdf'

const REGLAMENTO_SOURCES = [
  { title: 'Ciudad Autónoma de Melilla · BOME extraordinario n.º 4, de 09/02/2018 (reglamento de ayudas económicas y servicios para la atención de necesidades sociales)', url: REGLAMENTO_2018 },
  { title: 'Ciudad Autónoma de Melilla · BOME n.º 6346, de 20/01/2026 (consulta pública de la modificación)', url: CONSULTA_2026 },
]

/** El aviso de las ayudas del reglamento de 2018: se modificó en 2026 y el texto nuevo no se ha podido leer. */
const AVISO_REGLAMENTO =
  'Estos son los requisitos del reglamento de 2018. Se modificó en 2026 (la Asamblea aprobó el cambio el 3 de septiembre de 2026) y no se ha podido leer el texto nuevo: comprobadlos con los Servicios Sociales antes de pedirla.'

const SERVICIOS_SOCIALES = 'Preguntad en los Centros de Servicios Sociales Comunitarios (aparecen en melilla.es, «Políticas Sociales y Salud Pública»).'

type BebeAid = Omit<AidGuide, 'level' | 'group' | 'who' | 'infoUrl' | 'sources' | 'notes'> & { notes?: string[] }

/** Una ayuda por bebé del reglamento de 2018: misma fuente y mismo aviso. */
function bebe(aid: BebeAid): AidGuide {
  return { ...aid, group: 'mes', level: 'melilla', who: 'familia', notes: [...(aid.notes ?? []), AVISO_REGLAMENTO], infoUrl: REGLAMENTO_2018, sources: REGLAMENTO_SOURCES }
}

export const MELILLA: TerritoryContent = {
  level: 'melilla',
  authority: 'Ciudad Autónoma de Melilla',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'melilla-deduccion-rentas',
      title: 'Deducción por rentas obtenidas en Melilla',
      group: 'renta',
      level: 'melilla',
      who: 'ambos',
      amount: '60 % de la cuota que corresponde a esas rentas',
      amounts: [
        'Residentes desde hace menos de 3 años: solo sobre las rentas obtenidas en Ceuta o Melilla',
        'Residentes desde hace 3 años o más: también sobre rentas obtenidas fuera, si al menos una tercera parte del patrimonio neto está en esas ciudades; tienen como tope el importe neto de lo obtenido en Ceuta o Melilla',
        'Quien vive allí solo parte del año: en proporción al tiempo de residencia',
      ],
      what: 'No es una ayuda por hijo: es el principal beneficio fiscal de vivir en Melilla. La renta descuenta el 60 % de la parte de la cuota (estatal y autonómica) que corresponde a las rentas obtenidas en Ceuta o Melilla, con tope en el 60 % de esa suma.',
      requirements: [
        'Residencia habitual y efectiva en Ceuta o Melilla.',
        'Sin límite de renta.',
        'La Agencia Tributaria detalla qué rentas se consideran obtenidas allí (trabajo prestado allí, actividades económicas efectivamente realizadas allí, depósitos en entidades situadas allí…).',
      ],
      how: ['En la declaración de la renta, casilla [0727] del anexo A.2.'],
      when: 'En la declaración de cada año.',
      notes: ['No se aplica una escala autonómica propia: la cuota «autonómica» se calcula con la escala de la Ley del IRPF para residentes en Ceuta y Melilla, y el mínimo por descendientes es el del Estado.', 'Art. 68.4 de la Ley 35/2006 del IRPF y art. 58 de su Reglamento.'],
      applyUrl: 'https://sede.agenciatributaria.gob.es/Sede/Renta.html',
      applyLabel: 'Ir a Renta Web',
      infoUrl: AEAT_DEDUCCION,
      sources: [{ title: 'Agencia Tributaria · Manual práctico de Renta 2025, cap. 16, «Deducción por rentas obtenidas en Ceuta o Melilla»', url: AEAT_DEDUCCION }],
    },
    bebe({
      id: 'melilla-bono-bebe',
      title: 'Bono Bebé',
      amount: 'Hasta 600 € por niño, una vez',
      amounts: ['Dos pagos del 50 %; el segundo llega cuando se justifica el primero', 'Parto o adopción múltiple: una ayuda por niño', 'Custodia compartida: se reparte al 50 %'],
      what: 'Una ayuda de servicios sociales para familias con pocos recursos, para ropa, calzado y complementos o productos farmacéuticos del bebé, en comercios de Melilla. La cuantía es un máximo, según baremo.',
      requirements: [
        'Ser progenitor (casados, pareja de hecho o familia monoparental) y figurar como titular del libro de familia donde está inscrito el niño; o adoptante de niños de hasta 3 años; o tutor si los progenitores han fallecido.',
        'Cumplir el baremo económico del art. 9 del reglamento.',
        'Estar empadronados en Melilla, y al menos uno con 5 años ininterrumpidos.',
        'El recién nacido, empadronado por primera vez en Melilla, en el domicilio del beneficiario, al pedirla.',
        'Los requisitos se mantienen 12 meses después de la concesión.',
      ],
      how: [
        'Con la solicitud en el modelo oficial de la Ciudad (anexo I del reglamento), en las oficinas de Registro de la Ciudad o en los demás lugares que permite la Ley 39/2015.',
        SERVICIOS_SOCIALES,
        'No hay una ficha de este trámite en la sede electrónica.',
      ],
      documents: ['Solicitud en el modelo oficial', 'Volante de empadronamiento y convivencia, histórico y colectivo', 'Libro de familia', 'Los que justifican los ingresos, según el reglamento'],
      when: 'En los 2 meses siguientes al nacimiento o a la adopción.',
      // 2 meses: 59 días es el plazo más corto que pueden ser (con febrero), para que el aviso nunca llegue tarde.
      deadlineDays: 59,
      notes: ['No se puede cobrar con ayudas de la misma naturaleza de otra administración ni con la ayuda de alimentación infantil de la Ciudad, salvo informe médico.', 'Art. 10.15 del reglamento (requisitos generales en el art. 9).'],
    }),
    bebe({
      id: 'melilla-ayuda-alimentacion-infantil',
      title: 'Ayuda para alimentación infantil (leche de fórmula)',
      amount: 'Hasta 5 botes de leche al mes (1.er semestre) y 3 al mes (2.º)',
      what: 'Para bebés de hasta 12 meses que no pueden tomar leche materna: el equivalente a 5 botes grandes de leche al mes en el primer semestre de vida y a 3 al mes en el segundo, en la farmacia que elijáis. Es un máximo; puede alargarse si lo indica el pediatra.',
      requirements: [
        'Bebé de hasta 12 meses, con padres empadronados y viviendo en Melilla.',
        'Informe médico que diga que no puede tomar leche materna.',
        'Antigüedad en el padrón de 6 meses.',
        'Primero se ofrecen alimentos del programa europeo FEAD y, si no hay o no sirven, se da la ayuda en dinero.',
      ],
      how: [SERVICIOS_SOCIALES],
      when: 'Se puede pedir mientras el bebé tenga hasta 12 meses.',
      notes: ['Art. 10.16 del reglamento.'],
    }),
    bebe({
      id: 'melilla-ayuda-panales',
      title: 'Ayuda para pañales, toallitas y productos de aseo (hasta 12 meses)',
      amount: 'Hasta 100 € al mes, según baremo',
      what: 'Para bebés de hasta 12 meses cuyos padres no tienen ingresos o no les llegan: hasta 100 € al mes en pañales, toallitas higiénicas y productos de aseo. Se da durante 3 meses, prorrogables otros 3.',
      requirements: ['Bebé de hasta 12 meses, con padres sin ingresos o con ingresos que no llegan, según el baremo.', 'Empadronados y residentes en Melilla, sin antigüedad mínima.'],
      how: [SERVICIOS_SOCIALES],
      when: 'Se puede pedir mientras el bebé tenga hasta 12 meses.',
      notes: ['Art. 10.17 del reglamento.'],
    }),
    bebe({
      id: 'melilla-ayuda-acceso-escuelas-infantiles',
      title: 'Ayuda para acceder a una escuela infantil (menores de 3 años)',
      amount: 'Hasta 100 € al mes, según baremo',
      what: 'Para familias con pocos recursos cuyo hijo o hija no ha conseguido plaza en una escuela pública o concertada de la Ciudad: hasta 100 € al mes durante 3 meses, prorrogables otros 3 como máximo.',
      requirements: [
        'Menor de hasta 3 años, de una familia con pocos recursos (baremo del art. 9) que no ha conseguido plaza en una escuela pública o concertada de la Ciudad.',
        'Sumar al menos 4 puntos en circunstancias sociofamiliares: riesgo psicosocial, discapacidad de los padres, dificultades en el desarrollo del menor, familia monoparental, padres que trabajan sin apoyo familiar, paro, familia numerosa…',
      ],
      how: [SERVICIOS_SOCIALES],
      when: 'Se puede pedir cuando haga falta.',
      notes: ['Art. 10.11 del reglamento.'],
    }),
    {
      id: 'melilla-escuela-infantil',
      title: 'Escuelas infantiles de la Ciudad (0 a 3 años), sin cuota',
      group: 'salud',
      level: 'melilla',
      who: 'familia',
      amount: 'Gratis en las escuelas de la Ciudad',
      what: 'En las escuelas infantiles de la Ciudad no se pagan cuotas mensuales ni precios públicos desde septiembre de 2025, ni en los cursos siguientes (acuerdo del Consejo de Gobierno del 9 de mayo de 2025). Las escuelas privadas con plazas concertadas pueden cobrar una cantidad inicial por el material escolar, y en ellas la comida y el aseo los pone la familia.',
      requirements: [
        'Residir en Melilla y tener un hijo o hija nacido en 2024, 2025 o 2026 (curso 2026-27).',
        'Haber cumplido 4 meses antes de que acabe octubre del año en curso, y estar vacunado según el calendario vigente.',
        'Las plazas se dan por baremo: trabajo de los padres (los dos, o el único progenitor), renta per cápita familiar de 2024, trabajo en el propio centro, familia numerosa, discapacidad y otros. Si hay empate, entra primero la renta per cápita más baja. Quien ya tiene plaza la conserva confirmándolo.',
      ],
      how: [
        'Modelo oficial en la Dirección General de Educación (C/ Querol, 7) y en www.melilla.es.',
        'Se presenta en la sede electrónica con certificado digital, en los registros de las Oficinas de Proximidad, en la Oficina de Información y Atención al Ciudadano, en el registro de la Dirección General de Educación o según el art. 16 de la Ley 39/2015.',
      ],
      documents: ['Libro de familia o certificado de empadronamiento colectivo', 'Título de familia numerosa, si lo hay', 'Justificantes de trabajo (alta en la Seguridad Social, nómina o declaración responsable) y de renta, según las bases'],
      when: 'Cada año, en primavera. La de 2026-27: convocatoria publicada el 19 de mayo de 2026 (15 días para pedir), lista definitiva el 28 de julio y matrícula del 1 al 11 de septiembre. La de 2027-28, sin fecha publicada.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: [
        'Centros de la Ciudad: San Francisco de Asís, Virgen de la Victoria, Infanta Leonor, Josefa Calles Alcalde y la nueva Dolores Bartolomé (abre en el curso 2026-27). Concertadas: Santa Luisa de Marillac, Divina Infantita, Enrique Soler, Cruz Roja y Merlín (estas solo para nacidos en 2025 y 2024). Horario de al menos 8 a 15 h; curso de septiembre a julio.',
        'Bases del Consejo de Gobierno de 15/05/2026 y Orden n.º 0874, de 18/05/2026 (BOME n.º 6380). Orden EDU/1965/2010.',
      ],
      applyUrl: 'https://sede.melilla.es',
      applyLabel: 'Ir a la sede de Melilla',
      infoUrl: ESCUELAS_FICHA,
      sources: [
        { title: 'Ciudad Autónoma de Melilla · BOME n.º 6380, de 19/05/2026 (bases y convocatoria)', url: BOME_6380 },
        { title: 'Ciudad Autónoma de Melilla · BOME n.º 6380, convocatoria (art. BOME-A-2026-557)', url: BOME_6380_CONVOCATORIA },
        { title: 'Ciudad Autónoma de Melilla · melilla.es, ficha de la convocatoria', url: ESCUELAS_FICHA },
      ],
    },
    {
      id: 'melilla-familia-numerosa',
      title: 'Título de familia numerosa (Melilla)',
      group: 'casos',
      level: 'melilla',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En Melilla lo tramita la Ciudad Autónoma: la página oficial nombra la «Consejería de Bienestar Social y Sanidad», hoy de Políticas Sociales y Salud Pública, así que puede estar desfasada.',
      requirements: ['Ser familia numerosa según la ley estatal (Ley 40/2003) y vivir en Melilla.'],
      how: [
        'En persona, en la oficina de la Consejería (C/ Carlos Ramírez de Arellano, 10, planta baja).',
        'La sede electrónica tiene el trámite «Certificado Familia Numerosa». La fuente no dice si la expedición del título se puede pedir en línea.',
      ],
      documents: [
        'Solicitud firmada',
        'DNI o tarjeta de residencia de los padres',
        'Libro de familia original (o certificados de nacimiento y de matrimonio)',
        'Certificado de empadronamiento en Melilla',
        'Dos fotos de 7×5 cm de cada miembro',
        'Para renovar: solicitud, libro de familia, el título y fotos si cambia la familia',
        'Según el caso: certificado de discapacidad, sentencia y convenio de separación, matrícula de hijos de 21 a 25 años, permisos de residencia y declaraciones de la renta',
      ],
      when: 'Cuando lo necesitéis.',
      applyUrl: NUMEROSA_SEDE,
      applyLabel: 'Ir a la sede de Melilla',
      infoUrl: NUMEROSA_WEB,
      sources: [{ title: 'Ciudad Autónoma de Melilla · melilla.es, Familias Numerosas, «Tramitación»', url: NUMEROSA_WEB }],
    },
  ],
  notes: [
    {
      title: 'La renta de Melilla',
      text: 'Melilla no tiene deducciones propias por hijos: aquí valen las del Estado, con el mínimo por descendientes estatal. Lo propio de la ciudad es la deducción del 60 % por rentas obtenidas en Melilla.',
    },
    {
      title: 'No hay ayuda por nacimiento para todos',
      text: 'Melilla no tiene una ayuda universal por nacimiento. Las ayudas por bebé son de servicios sociales, con baremo de renta, y las cuantías son máximos.',
    },
    {
      title: 'La sanidad es del INGESA',
      text: 'La sanidad pública de Melilla la presta el INGESA (Ministerio de Sanidad), no la Ciudad: tarjeta sanitaria, pediatra y revisiones se piden en sus centros de salud.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (INGESA)',
      when: 'Tras el alta en la Seguridad Social. Para elegir médico de familia o pediatra, el INGESA resuelve en 3 meses; si no contesta, se entiende concedido.',
      where:
        'Los trámites de la tarjeta sanitaria (renovaciones, bajas y otros) se hacen por el formulario web del INGESA Melilla o por correo electrónico, no por cita. Elegir médico o pediatra, en la sede del Ministerio de Sanidad (procedimiento «Libre elección de Médico General y Pediatra en el ámbito territorial de Ceuta y Melilla»), con certificado, DNIe o Cl@ve.',
      notes:
        `Para pedir cita en citaweb-ingesa, en la app «Cita INGESA», por teléfono o por correo hace falta el código CIP de la tarjeta sanitaria. El INGESA Melilla no describe los pasos ni los documentos del alta del recién nacido: pedidlos por su formulario (${INGESA_FORMULARIO}).`,
      url: LIBRE_ELECCION,
      source: 'Ministerio de Sanidad · Sede electrónica, procedimiento 080630 · INGESA Melilla',
    },
    'cribados-neonatales': {
      deadlineDays: 3,
      when:
        'La muestra de sangre del talón y la de orina se toman a todos los recién nacidos entre las 24 y las 72 horas de vida, y se envían por correo al laboratorio. El cribado auditivo (otoemisiones acústicas), mejor en los primeros días y siempre antes de los 3 meses.',
      where: 'Donde diga el INGESA: preguntadlo en la maternidad al dar el alta.',
      notes:
        'Si el cribado auditivo da «no pasa», se repite en unas dos semanas; si vuelve a salir «no pasa», se deriva al otorrinolaringólogo. «No pasa» no quiere decir que haya un problema: puede ser cera, mocos o un conducto estrecho. Es una prueba rápida, no invasiva y no duele.',
      url: FOLLETO_OIDO,
      source: 'INGESA Melilla · folleto «Cribado auditivo neonatal» (2021) · Manual de técnicas y procedimientos de enfermería en la Unidad de Neonatología (2024)',
    },
    'visita-puerperal': {
      when:
        'El programa de salud de atención primaria del INGESA Melilla incluye la visita en el primer mes de posparto y las revisiones del niño sano de 0 a 23 meses. No publica el día exacto de la primera visita ni de la primera revisión: preguntadlo al dar el alta.',
      where: 'Vuestro centro de salud del INGESA.',
      url: INGESA_NINO,
      source: 'INGESA Melilla · Atención al niño · Atención a la mujer',
    },
  },
  healthService: { title: 'INGESA Melilla', url: INGESA_MELILLA },
}
