import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Comunidad de Madrid: `docs/investigacion/ayudas-comunidades/madrid.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025
 * de la Agencia Tributaria; la ayuda mensual de 500 €, la escuela infantil, las becas 0-3 y el título de familia
 * numerosa, de la sede y el portal de la Comunidad; los trámites de salud, de las páginas del SERMAS.
 *
 * Fuera: la deducción por acogimiento familiar (no es por nacimiento); la de compra de vivienda por nacimiento (sus
 * requisitos de renta y su artículo, NO VERIFICADOS); la compatibilidad y la tributación de la ayuda de 500 €; la
 * visita de la matrona tras el parto,
 * y los documentos y el plazo de la tarjeta sanitaria (solo en folletos de hospitales); las fechas de la admisión
 * 0-3 de 2027-28 (sin publicar). Familia monoparental: Madrid no tiene título propio (nota de abajo).
 */

const AEAT_MAD = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-madrid'
const IRPF_MADRID = 'https://www.comunidad.madrid/atencion-contribuyente/irpf'
const NATALIDAD = 'https://www.comunidad.madrid/asuntos-sociales/ayudas-economicas-natalidad'
const NATALIDAD_SEDE = 'https://sede.comunidad.madrid/ayudas-becas-subvenciones/ayudas-economicas-natalidad'
const ADMISION_0_3 = 'https://sede.comunidad.madrid/ofertas-formacion/admision-primer-ciclo-educacion-infantil'
const CUOTAS_0_3 = 'https://www.comunidad.madrid/docs/2026-07/instrucciones-cuotas-eeii-ccnn-a-partir-del-curso-2026-2027-61416766.pdf'
const HOJA_ADMISION_0_3 = 'https://www.comunidad.madrid/docs/assets/2026/02/16/hoja_informativa_escuelas_infantiles_2026-27.pdf'
const BECAS_0_3 = 'https://sede.comunidad.madrid/servicios/becas-escolarizacion-educacion-infantil-0-3'
const BECAS_0_3_2026 = 'https://sede.comunidad.madrid/ayudas-becas-subvenciones/becas-educacion-infantil-2026-2027'
const FAMILIA_NUMEROSA = 'https://sede.comunidad.madrid/autorizaciones-licencias-permisos-carnes/titulo-familia-numerosa'
const HE_TENIDO_HIJO = 'https://www.comunidad.madrid/salud/he-tenido-hijo'
const CRIBADO = 'https://www.comunidad.madrid/salud/cribado-neonatal'
const SALUD_INFANTIL = 'https://www.comunidad.madrid/hospital/atencionprimaria/ciudadanos/salud-infantil'
const MINIMO_MADRID = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c14-adecuacion-impuesto-circunstancias-personales/minimo-autonomico-personal-familiar/comunidad-madrid-importes-minimo-personal-familiar.html'

/** Límite de renta de varias deducciones: la suma de bases de la unidad familiar. */
const LIMITE_UNIDAD = 'Que la suma de las bases imponibles de la unidad familiar no pase de 30.930 € por cada miembro.'

export const MADRID: TerritoryContent = {
  level: 'madrid',
  authority: 'Comunidad de Madrid',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'madrid-ayuda-natalidad',
      title: 'Ayuda mensual por nacimiento (hasta 30 años)',
      group: 'mes',
      level: 'madrid',
      who: 'madre',
      amount: '500 € al mes hasta los 24 meses',
      amounts: [
        'Por cada hijo: 500 € al mes, desde el mes de la solicitud hasta que cumple 24 meses',
        'Pedida desde la semana 21 del embarazo: hasta 14.500 € en total',
        'Embarazo o parto múltiple: 500 € más al mes por cada hijo',
        'Adopción: durante 24 meses desde la inscripción en el Registro Civil',
      ],
      what: 'La Comunidad de Madrid paga 500 € al mes por hijo, hasta que cumple 24 meses, a quien tiene hasta 30 años y está embarazada desde la semana 21, es madre de un hijo menor de 24 meses o ha adoptado. Se cobra desde el mes en que se pide: pedida más tarde, son menos meses.',
      requirements: [
        'Tener hasta 30 años en la fecha de la solicitud.',
        'Estar embarazada desde la semana 21, ser madre de un hijo menor de 24 meses o haber adoptado a un menor.',
        'Nacionalidad española o residencia legal.',
        'Empadronamiento en la Comunidad de Madrid, haber vivido allí al menos 5 de los 10 años anteriores a la solicitud y seguir viviendo allí mientras se cobra.',
        'Renta de menos de 30.000 € (individual) o de 36.200 € (unidad familiar, en declaración conjunta con la pareja), según el IRPF del último periodo vencido al pedirla.',
        'No estar en ninguna de las prohibiciones del artículo 13 de la Ley 38/2003, de subvenciones.',
      ],
      how: [
        'En la sede electrónica de la Comunidad, con certificado electrónico.',
        'O en papel: en las oficinas de registro de la Comunidad, en los ayuntamientos de la Ventanilla Única, en los registros de la Administración del Estado o por correo certificado. Sin tasas.',
        'Si la pedís en el embarazo, el certificado de nacimiento se entrega en los 3 meses siguientes al parto.',
      ],
      documents: [
        'Solicitud',
        'Certificado de empadronamiento histórico y actual (no vale el volante) que acredite 5 de los últimos 10 años',
        'DNI, NIE o TIE (si no autorizáis la consulta)',
        'Declaración del IRPF o autorización para consultarla (o certificado negativo de renta)',
        'En el embarazo: informe médico firmado, con número de colegiado, que diga la semana (21 o más), el número de fetos y la fecha prevista de parto',
        'Tras el nacimiento: certificado de nacimiento',
        'En la adopción: certificado de inscripción en el Registro Civil o libro de familia',
      ],
      when: 'Todo el año, del 1 de enero al 31 de diciembre. Se cobra desde el mes en que se presenta (cuenta la fecha del justificante de registro).',
      notes: [
        'El cobro depende de que haya crédito publicado cada año (el de 2026, en la Orden 3017/2025, BOCM n.º 242, de 10/10/2025).',
        'Resuelven en 3 meses; si no contestan, es que no.',
        'Acuerdo del Consejo de Gobierno de 9 de diciembre de 2021 (BOCM n.º 308), modificado en 2022.',
      ],
      applyUrl: NATALIDAD_SEDE,
      applyLabel: 'Ir a la sede de la Comunidad',
      infoUrl: NATALIDAD,
      sources: [
        { title: 'Comunidad de Madrid · Sede, Ayudas económicas de pago mensual por gestación, nacimiento de hijo o adopción de menores', url: NATALIDAD_SEDE },
        { title: 'Comunidad de Madrid · Ayudas económicas a la natalidad', url: NATALIDAD },
      ],
    },
    {
      id: 'madrid-deduccion-nacimiento',
      title: 'Deducción madrileña por nacimiento',
      group: 'renta',
      level: 'madrid',
      who: 'ambos',
      amount: '721,70 € al año, durante 3 años',
      amounts: ['Cada hijo: 721,70 € el año en que nace y en cada uno de los dos siguientes', 'Parto múltiple: el primer año, 721,70 € más por cada hijo adicional'],
      what: 'En la renta, la Comunidad de Madrid descuenta 721,70 € por cada hijo el año en que nace y los dos siguientes. Si los dos tenéis derecho y declaráis por separado, se reparte a partes iguales.',
      requirements: [
        'Convivir con el hijo.',
        'En cada uno de los tres años, los dos límites de renta: la suma de las bases imponibles general y del ahorro de quien la aplica, hasta 30.930 € en individual o 37.322,20 € en conjunta.',
        'Y la suma de las bases de toda la unidad familiar (los dos y los hijos que conviven, declaren juntos o por separado), hasta 61.860 €.',
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunidad de Madrid, «Por nacimiento o adopción de hijos».'],
      when: 'En la declaración del año en que nace y en las de los dos años siguientes.',
      notes: ['Por los hijos nacidos antes del 1 de enero de 2023 eran 600 €.', 'Se puede sumar a la deducción madrileña por adopción internacional.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: IRPF_MADRID,
      sources: [
        { title: 'Agencia Tributaria · Deducciones autonómicas 2025, Madrid: por nacimiento o adopción de hijos', url: `${AEAT_MAD}/nacimiento-adopcion-hijos.html` },
        { title: 'Comunidad de Madrid · IRPF', url: IRPF_MADRID },
      ],
    },
    {
      id: 'madrid-deduccion-empleada-hogar',
      title: 'Deducción madrileña por empleada de hogar',
      group: 'renta',
      level: 'madrid',
      who: 'ambos',
      amount: 'Hasta 463,95 € al año',
      amounts: ['25 % de las cotizaciones, hasta 463,95 € al año', 'Familia numerosa: 40 %, hasta 618,60 € al año'],
      what: 'Si contratáis a una persona empleada de hogar, la Comunidad deduce en la renta una parte de lo que pagáis a la Seguridad Social por ella, hasta el mes en que el bebé cumple 3 años. El sueldo no cuenta.',
      requirements: [
        'Alta como empleador en el Sistema Especial de Empleados de Hogar, al menos 40 horas al mes.',
        'Tener derecho al mínimo por descendientes por un hijo menor de 3 años.',
        'Que los dos trabajéis (por cuenta propia o ajena, de alta en la Seguridad Social) al menos 183 días del año.',
        LIMITE_UNIDAD,
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunidad de Madrid.'],
      when: 'En la renta de cada año, hasta el de sus 3 años.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MAD}/cuidado-hijos-menores-mayores-discapacitados.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Madrid: por cuidado de hijos menores de 3 años', url: `${AEAT_MAD}/cuidado-hijos-menores-mayores-discapacitados.html` }],
    },
    {
      id: 'madrid-deduccion-gastos-educativos',
      title: 'Deducción madrileña por gastos educativos (también de 0 a 3 años)',
      group: 'renta',
      level: 'madrid',
      who: 'ambos',
      amount: 'Hasta 1.031 € al año en el primer ciclo',
      amounts: [
        'Escolaridad: 15 %',
        'Idiomas: 15 %; vestuario escolar: 5 %',
        'Límite por hijo: 412,40 € (idiomas y vestuario); 927,90 € si hay gastos de escolaridad; 1.031 € si cursa el primer ciclo de Educación Infantil',
      ],
      what: 'En la renta, una parte de lo que pagáis por su escolaridad, incluida la escuela infantil de 0 a 3 años. En el primer ciclo solo cuentan los gastos de escolaridad que no sean precios públicos ni precios privados autorizados.',
      requirements: ['Hijos por los que tengáis derecho al mínimo por descendientes.', LIMITE_UNIDAD],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunidad de Madrid.'],
      when: 'En la renta de cada año con estos gastos.',
      notes: [
        'Se resta lo que cubran becas o ayudas de la Comunidad o de otra administración (por ejemplo, la beca 0-3).',
        'No cuentan el comedor, el transporte, los libros ni los campamentos.',
        'Si convive con los dos y declaráis por separado, se reparte a partes iguales.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MAD}/gastos-educativos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Madrid: por gastos educativos', url: `${AEAT_MAD}/gastos-educativos.html` }],
    },
    {
      id: 'madrid-deduccion-familia-numerosa',
      title: 'Deducción madrileña por ser familia numerosa',
      group: 'renta',
      level: 'madrid',
      who: 'ambos',
      amount: 'La mitad o toda la cuota autonómica, 3 años',
      amounts: [
        'Categoría general: 50 % de la cuota íntegra autonómica (como mucho, 6.186 € en individual y 12.372 € en conjunta)',
        'Categoría especial: 100 % (como mucho, 12.372 € en individual y 24.744 € en conjunta)',
      ],
      what: 'El año en que os reconocen como familia numerosa y los dos siguientes, la Comunidad descuenta la mitad de su parte del IRPF (toda, en la categoría especial).',
      requirements: [
        'Tener el título de familia numerosa a 31 de diciembre, con efectos desde el 1 de enero de 2023 o después.',
        'En cada uno de los tres años, que la suma de las bases imponibles de la unidad familiar no pase de 30.930 € por cada miembro.',
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunidad de Madrid.'],
      when: 'En la renta del año en que surte efecto el título y en las de los dos siguientes.',
      notes: ['Si pasáis a la categoría especial desde 2023, se aplica el 100 % ese año y los dos siguientes.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MAD}/obtencion-condicion-familia-numerosa.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Madrid: por la condición de familia numerosa', url: `${AEAT_MAD}/obtencion-condicion-familia-numerosa.html` }],
    },
    {
      id: 'madrid-deduccion-dos-descendientes',
      title: 'Deducción madrileña para familias con dos o más hijos e ingresos reducidos',
      group: 'renta',
      level: 'madrid',
      who: 'ambos',
      amount: '10 % de la cuota autonómica',
      what: 'Con dos hijos o más e ingresos bajos, la Comunidad descuenta el 10 % de su parte del IRPF que queda después de las demás deducciones autonómicas.',
      requirements: [
        'Dos o más hijos que den derecho al mínimo por descendientes.',
        'Que la suma de las bases imponibles general y del ahorro no pase de 24.744 €, sumando las de todos los que tienen derecho al mínimo por esos hijos y las de los propios hijos.',
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunidad de Madrid.'],
      when: 'En la renta de cada año.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MAD}/familias-dos-descendientes-ingresos-reducidos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Madrid: familias con dos o más descendientes e ingresos reducidos', url: `${AEAT_MAD}/familias-dos-descendientes-ingresos-reducidos.html` }],
    },
    {
      id: 'madrid-minimo-descendientes',
      title: 'Mínimo por descendiente, tramo madrileño',
      group: 'renta',
      level: 'madrid',
      who: 'ambos',
      amount: 'Menos impuestos cada año',
      amounts: ['Primer hijo: 2.575,85 €', 'Segundo: 2.897,83 €', 'Tercero: 4.400 €', 'Cuarto y siguientes: 4.950 €', 'Por cada menor de 3 años: 3.005,16 € más (en el tramo estatal, 2.800 €)'],
      what: 'No es dinero que se cobre: en la parte madrileña del IRPF, una parte de vuestros ingresos no paga impuestos por cada hijo, y mientras es menor de 3 años esa parte es mayor que en la estatal.',
      requirements: ['Los mismos que el mínimo por descendiente del Estado: esta es su parte madrileña.'],
      how: ['Renta Web lo aplica cuando el bebé figura en los datos familiares de la declaración: comprobad que aparece.'],
      when: 'En cada declaración de la renta, empezando por la del año en que nace.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: MINIMO_MADRID,
      sources: [{ title: 'Agencia Tributaria · Manual de Renta 2025: mínimo personal y familiar en la Comunidad de Madrid', url: MINIMO_MADRID }],
    },
    {
      id: 'madrid-escuela-infantil',
      title: 'Escuela infantil pública gratis (0 a 3 años)',
      group: 'salud',
      level: 'madrid',
      who: 'familia',
      amount: 'Escolaridad gratis; comedor, 96 € al mes',
      amounts: [
        'Escolaridad: gratis',
        'Comedor: 96 € al mes',
        'Horario ampliado: 10,83 € al mes por cada media hora (familias numerosas especiales, exentas; generales, la mitad)',
      ],
      what: 'En las escuelas infantiles y casas de niños de la red pública de la Comunidad de Madrid, la escolaridad es gratis. Se pagan aparte el comedor y, si lo usáis, el horario ampliado.',
      requirements: [
        'Tener de 0 a 3 años y vivir en la Comunidad (para el curso 2026-27, nacidos en 2024, 2025 y 2026, también los que nacerán antes del 1 de enero de 2027).',
        'No entran las escuelas del Ayuntamiento de Madrid ni los centros privados sin convenio.',
        'Si hay más solicitudes que plazas, se ordenan por baremo: trabajo de los padres, renta per cápita, hermanos, familia numerosa, parto múltiple, cercanía…',
      ],
      how: [
        'La solicitud, en el proceso de admisión de cada año: en la Secretaría Virtual (con Cl@ve, Raíces o el registro @SCV con el móvil) o en papel en el centro que pongáis primero.',
        'Si aún no ha nacido, se pide con la fecha prevista de parto.',
      ],
      when: 'Cada año, en marzo. La de 2026-27: solicitudes del 11 al 25 de marzo de 2026, listas el 11 de mayo y el 5 de junio, y matrícula del 11 al 25 de junio. La de 2027-28, sin fecha publicada.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: ['Decreto 28/2019, de 9 de abril (gratuidad); Orden 123/2015 (admisión).'],
      applyUrl: ADMISION_0_3,
      applyLabel: 'Ver la admisión',
      infoUrl: ADMISION_0_3,
      sources: [
        { title: 'Comunidad de Madrid · Instrucciones de cuotas en escuelas infantiles y casas de niños desde el curso 2026-2027', url: CUOTAS_0_3 },
        { title: 'Comunidad de Madrid · Proceso de admisión en el primer ciclo de Educación Infantil, curso 2026-2027', url: HOJA_ADMISION_0_3 },
      ],
    },
    {
      id: 'madrid-beca-0-3',
      title: 'Beca para escuela infantil privada (0 a 3 años)',
      group: 'salud',
      level: 'madrid',
      who: 'familia',
      amount: '177 € al mes (283 € con renta baja)',
      what: 'Una beca de la Comunidad para quien va a un centro privado autorizado de 0 a 3 años, en una plaza que no está pagada con fondos públicos. Se cobra por meses de asistencia, de septiembre a julio, sin pasar de la cuota del centro.',
      requirements: [
        'Estar matriculado (o con reserva) en un centro privado autorizado de 0 a 3 años, en una plaza no sostenida con fondos públicos.',
        'Para el curso 2026-27: nacidos o por nacer antes del 1 de enero de 2027.',
        'Renta per cápita de la familia de hasta 35.913 €. Los 283 € al mes, con 5 puntos en el criterio de renta.',
      ],
      how: ['En la sede de la Comunidad, con la Cuenta Digital y firma electrónica, o en papel en una oficina de registro, durante el plazo de cada convocatoria.'],
      documents: [
        'Certificado de nacimiento o libro de familia (si no ha nacido, certificado médico)',
        'Documentos de custodia, si es el caso',
        'Justificantes de renta, si la declaración no consta en la Agencia Tributaria',
        'Título de familia numerosa o certificado de discapacidad, si es el caso',
      ],
      when: 'Convocatoria anual en primavera. La de 2026-27 se pidió del 19 de mayo al 8 de junio de 2026 y se resolvió el 20 de octubre; la de 2027-28, sin publicar.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: ['Lo que cubre la beca se resta de la deducción madrileña por gastos educativos.'],
      infoUrl: BECAS_0_3,
      sources: [
        { title: 'Comunidad de Madrid · Becas para el primer ciclo de Educación Infantil en centros privados autorizados (2026-2027)', url: BECAS_0_3_2026 },
        { title: 'Comunidad de Madrid · Becas de escolarización en Educación Infantil 0-3', url: BECAS_0_3 },
      ],
    },
    {
      id: 'madrid-familia-numerosa',
      title: 'Título de familia numerosa (Madrid)',
      group: 'casos',
      level: 'madrid',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En Madrid lo expide la Dirección General de Infancia, Familia y Fomento de la Natalidad.',
      requirements: ['Ser familia numerosa según la ley estatal (Ley 40/2003) y vivir en la Comunidad de Madrid.'],
      how: [
        'Por internet, en el registro electrónico de la sede, o en papel en las oficinas de registro.',
        'También con cita previa del servicio de familias numerosas o en el 012.',
        'El certificado de familia numerosa se saca al momento por internet.',
      ],
      documents: ['Volante o certificado de empadronamiento de todos los miembros, de menos de 3 meses'],
      when: 'Cuando lo necesitéis. Responden en 3 meses como mucho. Los cambios en la familia se comunican en 3 meses.',
      notes: ['Decreto 141/2014, modificado por el Decreto 30/2023.'],
      applyUrl: FAMILIA_NUMEROSA,
      applyLabel: 'Ir a la sede de la Comunidad',
      infoUrl: FAMILIA_NUMEROSA,
      sources: [{ title: 'Comunidad de Madrid · Sede, Título de familia numerosa', url: FAMILIA_NUMEROSA }],
    },
  ],
  notes: [
    {
      title: 'Familia monoparental',
      text: 'La Comunidad de Madrid no tiene título propio de familia monoparental: hay un proyecto de decreto en su portal de transparencia, sin aprobar a 30/11/2026. El título estatal (Real Decreto-ley 35/2026) se aplica desde el 1 de enero de 2027 y lo expide la comunidad donde viváis.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (SERMAS)',
      when: 'Tras la inscripción en el Registro Civil (los hospitales públicos la permiten) y el alta en la Seguridad Social como beneficiario de uno de vosotros.',
      where: 'En el centro de salud de vuestro domicilio, o por internet en la sede electrónica, con DNI electrónico o certificado digital. Con la tarjeta, en el centro de salud se piden pediatra y enfermera y las primeras citas.',
      url: HE_TENIDO_HIJO,
      source: 'Comunidad de Madrid · He tenido un hijo',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, entre las 24 y las 72 horas de vida y siempre antes del alta; con alta temprana, hace falta otra toma antes de las 72 horas. El cribado auditivo, en los dos oídos, para detectar cualquier problema en el primer mes.',
      where: 'En el hospital. La muestra se analiza en el Laboratorio de Cribado Neonatal del Hospital Gregorio Marañón; si el cribado auditivo no se pasa, va a otorrinolaringología.',
      notes: 'La prueba del talón busca 35 enfermedades desde el 3 de junio de 2026. Si todo es normal, llega un SMS o un correo y el informe aparece en la Tarjeta Sanitaria Virtual; si algo sale alterado, la unidad de referencia os llama el mismo día. Antes del alta también se hace el cribado de cardiopatías congénitas con pulsioximetría.',
      deadlineDays: 3,
      url: CRIBADO,
      source: 'Comunidad de Madrid · Cribado neonatal',
    },
    'visita-puerperal': {
      title: 'Primera visita del recién nacido en el centro de salud',
      when: 'A las 48-72 horas del alta del hospital y, en todo caso, antes de que acabe su primera semana de vida. Después, las revisiones coinciden con el calendario de vacunas.',
      where: 'Vuestro centro de salud (pediatría y enfermería).',
      notes: 'La página de Atención Primaria no fija una visita de la matrona tras el parto: se puede pedir cita con la matrona o la enfermera para la lactancia.',
      deadlineDays: 7,
      url: SALUD_INFANTIL,
      source: 'SERMAS, Atención Primaria · Salud infantil',
    },
  },
  healthService: { title: 'Comunidad de Madrid · He tenido un hijo', url: HE_TENIDO_HIJO },
}
