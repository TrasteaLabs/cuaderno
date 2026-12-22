import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Extremadura: `docs/investigacion/ayudas-comunidades/extremadura.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Extremadura no tiene mínimo por descendientes
 * propio: vale el del Estado. Las deducciones se cuentan como quedan en la Renta 2026 (la que se presenta en 2027, la
 * de un bebé que nace ahora): la Ley 2/2026, de 3 de agosto, crea la deducción por nacimiento y sube los límites de
 * renta, según el texto consolidado del Portal Tributario de la Junta. Las ayudas directas y las de escuela infantil
 * salen de las fichas de trámite de la Junta; los trámites de salud, de la «Ventana Abierta a la Familia» del SES.
 *
 * Fuera: la deducción por acogimiento de menores y las de material escolar, viudos y cuidado de familiares con
 * discapacidad (no son por nacimiento); el título de familia monoparental (no se encontró ninguno, NO VERIFICADO); la
 * prueba del talón, el cribado auditivo y la visita puerperal (la web del SES no se pudo abrir, NO VERIFICADOS); el
 * proceso de admisión 0-3 en las escuelas de la Junta (NO VERIFICADO); la fecha del DOE de la Ley 2/2026; el importe de
 * la deducción de viudos con descendientes en 2026.
 */

const AEAT_EXT = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-extremadura'
const CONSOLIDADO = 'https://portaltributario.juntaex.es/PortalTributario/c/document_library/get_file?uuid=5941531d-d901-4c1c-838a-a169e494c161&groupId=10136'
const BENEFICIOS_2026 = 'https://portaltributario.juntaex.es/PortalTributario/web/guest/caracter-social26'
const ZONAS_RURALES = 'https://portaltributario.juntaex.es/PortalTributario/web/guest/zonas-rurales'
const NATALIDAD = 'https://www.juntaex.es/w/0702824'
const NATALIDAD_BASES = 'https://www.juntaex.es/w/ayudas-adopciones'
const AYUDA_0_3 = 'https://www.juntaex.es/w/0720625'
const CUIDADOS_MENORES_3 = 'https://www.juntaex.es/w/0724725'
const FAMILIA_NUMEROSA = 'https://www.juntaex.es/w/1717'
const FAMILIA_NUMEROSA_LINEA = 'https://tramites.juntaex.es/sta/reg/auth/es/6269000000798859999500'
const SES_ASISTENCIA = 'https://saludextremadura.ses.es/ventanafamilia/contenido64a8.html?content=asistencia-sanitaria-asignacion-pediatra'
const SES_INSCRIPCION = 'https://saludextremadura.ses.es/ventanafamilia/contenidoa447.html?content=inscripcion-seguridad-social'
const SES_CONTROLES = 'https://saludextremadura.ses.es/ventanafamilia/contenido2a50.html?content=controles-salud-nino-sano-extremadura'

const HOW = ['En Renta Web, en las deducciones autonómicas de Extremadura.']
const SOURCE_CONSOLIDADO = { title: 'Junta de Extremadura · Portal Tributario, texto consolidado del Decreto Legislativo 1/2018 (versión de 05/08/2026)', url: CONSOLIDADO }
const SOURCE_BENEFICIOS = { title: 'Junta de Extremadura · Portal Tributario, Beneficios fiscales IRPF 2026 de carácter social', url: BENEFICIOS_2026 }
const PUEBLOS =
  'En un municipio o entidad local menor de menos de 3.000 habitantes no hay límite de renta si sois familia numerosa o un progenitor solo con dos hijos, sin pensión de alimentos y con derecho al mínimo por descendientes. La lista está en el Portal Tributario.'

export const EXTREMADURA: TerritoryContent = {
  level: 'extremadura',
  authority: 'Junta de Extremadura',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'extremadura-deduccion-nacimiento',
      title: 'Deducción extremeña por nacimiento o adopción',
      group: 'renta',
      level: 'extremadura',
      who: 'ambos',
      amount: 'De 500 € a 1.200 € al año, 3 años',
      amounts: ['Primer hijo: 500 €', 'Segundo: 1.000 €', 'Tercero y siguientes: 1.200 €'],
      what: 'En la renta, la Junta descuenta una cantidad según el orden del hijo el año en que nace o es adoptado y los dos siguientes. Es nueva: se aplica desde el ejercicio 2026, la renta que se presenta en 2027.',
      requirements: [
        'Convivir con el hijo y tener derecho al mínimo por descendientes.',
        'Que la suma de las bases imponibles general y del ahorro no pase de 30.000 € en individual o 55.000 € en conjunta.',
      ],
      how: HOW,
      when: 'En la declaración del año en que nace y en las de los dos años siguientes.',
      notes: [
        'Si hay varias personas con derecho, a partes iguales.',
        'Compatible con la de parto o adopción múltiple.',
        'El artículo que da límites más altos en pueblos pequeños no la incluye.',
        'Ley 2/2026, de 3 de agosto, de Presupuestos de la Comunidad Autónoma, disposición final segunda (art. 3 bis del Decreto Legislativo 1/2018).',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: BENEFICIOS_2026,
      sources: [SOURCE_BENEFICIOS, SOURCE_CONSOLIDADO],
    },
    {
      id: 'extremadura-deduccion-partos-multiples',
      title: 'Deducción extremeña por parto o adopción múltiple',
      group: 'renta',
      level: 'extremadura',
      who: 'ambos',
      amount: '300 € por hijo',
      what: 'En la renta del año en que nacen, 300 € por cada hijo de un parto múltiple. Desde 2026 vale también para la adopción múltiple.',
      requirements: [
        'Convivir con los hijos nacidos del parto múltiple (a 31 de diciembre).',
        'Que la suma de las bases imponibles general y del ahorro no pase de 30.000 € en individual o 55.000 € en conjunta.',
        PUEBLOS,
      ],
      how: HOW,
      when: 'En la declaración del año del nacimiento.',
      notes: [
        'Si los dos convivís con los hijos y declaráis por separado, mitad cada uno.',
        'Hasta la Renta 2025 los límites eran de 19.000 € (individual) y 24.000 € (conjunta), y 28.000 € y 45.000 € en municipios de menos de 3.000 habitantes.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_EXT}/partos-multiples.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Extremadura: por partos múltiples', url: `${AEAT_EXT}/partos-multiples.html` }, SOURCE_CONSOLIDADO],
    },
    {
      id: 'extremadura-deduccion-cuidado-hijos',
      title: 'Deducción extremeña por cuidado de hijos de hasta 14 años',
      group: 'renta',
      level: 'extremadura',
      who: 'ambos',
      amount: '10 % del gasto, hasta 400 € al año por familia',
      what: 'Si por trabajo dejáis a un hijo de 14 años o menos con una empleada del hogar o en una guardería, centro de ocio, campamento urbano, centro deportivo o ludoteca autorizados, la Junta descuenta en la renta el 10 % de lo que pagáis.',
      requirements: [
        'Hijos de 14 años o menos a 31 de diciembre, con derecho al mínimo por descendientes por cada uno.',
        'Que los dos trabajéis (por cuenta propia o ajena) y estéis de alta en la Seguridad Social o una mutualidad, a la vez o en parte del año.',
        'Cuidado por una empleada del hogar de alta, o por un centro autorizado, con factura.',
        'Que la suma de las bases imponibles general y del ahorro no pase de 30.000 € en individual o 55.000 € en conjunta (Renta 2026).',
        PUEBLOS,
      ],
      how: HOW,
      when: 'En la renta de cada año con estos gastos.',
      notes: [
        'El tope de 400 € es por unidad familiar (la de convivencia).',
        'Si varias personas tienen derecho por los mismos hijos, se reparte según lo que pague cada una. La factura se atribuye a su titular (en gananciales, a partes iguales).',
        'Hasta la Renta 2025 el límite era de 28.000 € (individual) y 45.000 € (conjunta).',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_EXT}/cuidado-hijos-menores-hasta-14-inclusive.html`,
      sources: [
        { title: 'Agencia Tributaria · Deducciones autonómicas 2025, Extremadura: por cuidado de hijos menores de hasta 14 años inclusive', url: `${AEAT_EXT}/cuidado-hijos-menores-hasta-14-inclusive.html` },
        SOURCE_CONSOLIDADO,
      ],
    },
    {
      id: 'extremadura-ayuda-natalidad',
      title: 'Ayuda por natalidad en municipios de menos de 3.000 habitantes',
      group: 'nacer',
      level: 'extremadura',
      who: 'familia',
      amount: '500 € una vez por hijo',
      what: 'La Junta paga 500 € una vez por cada hijo nacido, adoptado o en guarda con fines de adopción, a las familias que viven en un núcleo de Extremadura de menos de 3.000 habitantes.',
      requirements: [
        'Padre o madre (por naturaleza, adopción o guarda con fines de adopción) con la guarda y custodia, conviviendo con el hijo.',
        'Que los dos progenitores residáis en el mismo municipio.',
        'Empadronamiento y residencia efectiva de al menos un año en un núcleo de Extremadura de menos de 3.000 habitantes (municipio, entidad local menor o pedanía, contados por separado).',
        'Extranjeros, con residencia legal.',
        'No hay límite de renta. Una persona beneficiaria por hijo (con custodia compartida sin acuerdo, se puede dividir).',
      ],
      how: [
        'Con el anexo I, en papel o por registro electrónico, dirigido a los Servicios Territoriales de Badajoz (Ronda del Pilar, 10) o de Cáceres (Plaza Hernán Cortés, 1).',
        'Resuelven en 3 meses; si no contestan, es que no.',
      ],
      documents: [
        'Anexo I, con declaración responsable y cuenta bancaria',
        'Certificado histórico de residencia y convivientes (de menos de un mes)',
        'Certificación literal de nacimiento o resolución de adopción o guarda',
        'Anexo II, si la entidad local menor o pedanía no tiene padrón propio',
      ],
      when: 'Abre cada año. La de 2026, para nacimientos del 1 de septiembre de 2025 al 31 de agosto de 2026: solicitudes del 7 de agosto al 30 de septiembre de 2026. La siguiente, para nacimientos desde septiembre de 2026, sin publicar.',
      closed: 'Abre cada año; la de 2026, cerrada',
      notes: ['Decreto 81/2025, de 15 de julio (bases y primera convocatoria); Resolución de 29 de julio de 2026 (convocatoria 2026).'],
      applyUrl: NATALIDAD,
      applyLabel: 'Ver la ficha de la Junta',
      infoUrl: NATALIDAD,
      sources: [
        { title: 'Junta de Extremadura · Ayudas por natalidad en municipios de menos de 3.000 habitantes', url: NATALIDAD },
        { title: 'Junta de Extremadura · Bases reguladoras de las ayudas por natalidad', url: NATALIDAD_BASES },
      ],
    },
    {
      id: 'extremadura-ayuda-escuela-infantil',
      title: 'Ayuda para familias con hijos en escuela infantil (0 a 3 años)',
      group: 'salud',
      level: 'extremadura',
      who: 'familia',
      amount: 'Hasta 200 € al mes, 12 meses',
      what: 'La Junta paga hasta el 100 % del precio público, la tasa o la cuota mensual con comida de una escuela infantil de primer ciclo, hasta 200 € al mes por alumno. En Extremadura la escuela infantil no es gratis: esta ayuda es la vía.',
      requirements: [
        'Familias residentes en Extremadura (o extremeños en el exterior) con un hijo escolarizado en el primer ciclo (0-1, 1-2 o 2-3 años).',
        'En una escuela infantil de la Junta, una municipal o un centro privado autorizado por Educación.',
        'No hay límite de renta.',
      ],
      how: ['En la sede electrónica de la Junta o en la plataforma Rayuela.', 'Se paga en tres veces: un anticipo y dos pagos tras justificar.'],
      documents: [
        'Anexo I',
        'Alta de terceros (cuenta bancaria)',
        'Certificado del centro con la cuota y los meses',
        'Declaración responsable',
        'Certificados de Hacienda y de la Seguridad Social (o autorización para consultarlos)',
      ],
      when: 'Convocatoria anual. La de 2026-27: plazo ordinario del 7 de agosto al 7 de octubre de 2026; plazo extraordinario del 1 al 15 de mayo de 2027 para quien no pudo escolarizar a tiempo por causas justificadas.',
      closed: 'Abre cada año; la de 2026-27, plazo ordinario cerrado y extraordinario del 1 al 15 de mayo de 2027',
      stillOpen: '2027-05-15',
      notes: ['Compatible con otras ayudas para lo mismo si no se supera el coste.', 'Decreto 56/2025, de 10 de junio (bases); Resolución de 30 de julio de 2026 (convocatoria 2026-27).'],
      applyUrl: AYUDA_0_3,
      applyLabel: 'Ver la ficha de la Junta',
      infoUrl: AYUDA_0_3,
      sources: [{ title: 'Junta de Extremadura · Ayudas a familias del alumnado de primer ciclo de Educación Infantil', url: AYUDA_0_3 }],
    },
    {
      id: 'extremadura-ayuda-cuidados-menores-3',
      title: 'Ayuda para cuidados de menores de 3 años en centros privados no autorizados',
      group: 'salud',
      level: 'extremadura',
      who: 'familia',
      amount: 'Hasta 200 € al mes, 12 meses',
      what: 'La Junta paga la cuota mensual, con comida, del cuidado de un menor de 3 años en un centro privado no autorizado por Educación, hasta 200 € al mes por hijo (2.400 € como máximo), del 1 de julio de 2026 al 30 de junio de 2027.',
      requirements: [
        'Madre, padre o tutor (también acogimiento o adopción) que paga el cuidado de un hijo nacido en 2024, 2025 o 2026.',
        'En un centro privado no autorizado por Educación, situado en Extremadura y con licencia de apertura.',
        'Residir en Extremadura. Una persona beneficiaria por hijo: la que paga.',
        'No hay límite de renta.',
      ],
      how: ['Con los anexos I y II de la ficha de la Junta. Información: cuidadosmenores3@juntaex.es.'],
      documents: [
        'Certificación de nacimiento',
        'Empadronamiento colectivo de los dos (solo si no autorizáis la consulta)',
        'Certificado del centro (anexo II)',
        'Alta de terceros',
      ],
      when: 'Convocatoria anual. La de 2026-27: plazo ordinario del 25 de septiembre al 5 de noviembre de 2026; plazo extraordinario del 1 al 30 de abril de 2027, solo para niños que no recibían ni tenían previsto recibir el servicio.',
      closed: 'Abre cada año; la de 2026-27, plazo ordinario cerrado y extraordinario del 1 al 30 de abril de 2027',
      stillOpen: '2027-04-30',
      notes: ['Decreto 130/2025, de 16 de septiembre; Resolución de 9 de septiembre de 2026 (convocatoria 2026-27).'],
      applyUrl: CUIDADOS_MENORES_3,
      applyLabel: 'Ver la ficha de la Junta',
      infoUrl: CUIDADOS_MENORES_3,
      sources: [{ title: 'Junta de Extremadura · Ayudas a las familias para servicios de cuidados de menores de 3 años', url: CUIDADOS_MENORES_3 }],
    },
    {
      id: 'extremadura-familia-numerosa',
      title: 'Título de familia numerosa (Extremadura)',
      group: 'casos',
      level: 'extremadura',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. Lo expide la Dirección General de Servicios Sociales, Infancia y Familia de la Junta.',
      requirements: ['Ser familia numerosa según la Ley 40/2003 y su reglamento.'],
      how: ['En línea, en la sede de la Junta, o en una oficina de atención. Resuelven en 3 meses; si no contestan, es que sí.'],
      documents: [
        'Anexo I',
        'Identidad de todos los miembros',
        'Libro de familia o certificados',
        'Empadronamiento y convivencia',
        'Dependencia económica: IRPF con autorización (anexo IV) o declaración responsable (anexo II)',
      ],
      when: 'Todo el año. La renovación, en los 3 meses anteriores a la caducidad; los cambios (un nacimiento), en los 3 meses siguientes.',
      notes: ['Decreto 138/2024, de 5 de noviembre; Ley 40/2003 y Real Decreto 1621/2005.'],
      applyUrl: FAMILIA_NUMEROSA_LINEA,
      applyLabel: 'Ir a la sede de la Junta',
      infoUrl: FAMILIA_NUMEROSA,
      sources: [{ title: 'Junta de Extremadura · Expedición, modificación o renovación del título de familia numerosa', url: FAMILIA_NUMEROSA }],
    },
  ],
  notes: [
    {
      title: 'Lo que no hay',
      text: 'Extremadura no tiene deducción propia por familia numerosa ni por familia monoparental, ni escuela infantil gratuita: las escuelas de la Junta cobran precio público y las municipales, tasa, y la Junta ayuda a las familias con hasta 200 € al mes. La lista de municipios y entidades de menos de 3.000 habitantes la publica el Portal Tributario: ' + ZONAS_RURALES,
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (SES)',
      when: 'Primero, inscribir al bebé en la Seguridad Social (INSS, centros CAISS; presencial, por correo o en línea) como beneficiario de uno de vosotros: da el impreso de afiliación.',
      where: 'En el centro de salud que corresponde a vuestro domicilio. Con la tarjeta, en el mismo centro se pide la asignación de pediatra y la cita de la primera revisión.',
      documents: ['Libro de familia (o certificación literal de nacimiento)', 'Impreso de afiliación a la Seguridad Social', 'Solicitud del propio centro de salud'],
      url: SES_ASISTENCIA,
      source: 'Servicio Extremeño de Salud · Ventana Abierta a la Familia',
    },
    'visita-puerperal': {
      title: 'Primera revisión del bebé (Programa de Salud Infantil)',
      when: 'Dentro del primer mes de vida. Algunos centros hacen dos: a los 15 días y al mes (opcional). El programa tiene 12 visitas, que pueden variar entre centros.',
      where: 'Vuestro centro de salud (pediatría).',
      notes: 'La página del SES no dice nada de una visita de la matrona tras el parto.',
      deadlineDays: 30,
      url: SES_CONTROLES,
      source: 'Servicio Extremeño de Salud · Controles de salud del niño sano en Extremadura',
    },
  },
  healthService: { title: 'Servicio Extremeño de Salud · Ventana Abierta a la Familia', url: SES_INSCRIPCION },
}
