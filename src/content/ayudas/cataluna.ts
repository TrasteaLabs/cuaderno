import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Cataluña: `docs/investigacion/ayudas-comunidades/cataluna.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025
 * de la Agencia Tributaria y de la Agència Tributària de Catalunya; la prestación, los títulos y la preinscripción, de
 * Tràmits gencat y de los departamentos de la Generalitat; los trámites de salud, de CatSalut y de la Agència de Salut
 * Pública. Cataluña no tiene mínimo por descendientes propio, ni deducción por guardería, por familia numerosa (salvo la
 * de alquiler), por parto múltiple ni por cuidado de hijos de 0 a 3 años.
 *
 * Fuera: la ayuda autonómica por parto o adopción múltiple (la Ley 18/2003 la recogía, pero no hay trámite vigente:
 * NO VERIFICADO); la financiación de 1.800 € por plaza de I2 municipal de la Llei 11/2026 (solo en un resumen de la
 * Associació Catalana de Municipis); la gratuidad de I0 e I1; las categorías general y especial del título de familia
 * monoparental; cómo se asigna el pediatra; el día de la visita de la matrona tras el parto; las deducciones por
 * trasladarse a un municipio rural (Llei 8/2025, desde el ejercicio 2026; no son por nacimiento). Los nombres de las
 * ayudas van como los llama la Generalitat, en catalán.
 */

const NACIMIENTO_AEAT = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-cataluna/nacimiento-adopcion-hijo-hija-acogimiento-familiar.html'
const ATC_DEDUCCIONS = 'https://atc.gencat.cat/ca/tributs/irpf/deduccions-tram-irpf/'
const CODI_TRIBUTARI = 'https://economia.gencat.cat/web/.content/70_tributs/Normativa/Refoses/IRPF.pdf'
const PRESTACIO = 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Prestacio-per-a-families-amb-infants'
const PRESTACIO_FORMULARI = 'https://ciutada.esocial.gencat.cat'
const AJUDES_FAMILIES = 'https://dretssocials.gencat.cat/ca/ambits_tematics/families/ajudes-prestacions/'
const GRATUITAT_I2 = 'https://educacio.gencat.cat/ca/actualitat/parlem/gratuitat-infantil2/'
const PREINSCRIPCIO = 'https://preinscripcio.gencat.cat/ca/estudis/infantil-0-3/inici/'
const PREINSCRIPCIO_CALENDARI = 'https://preinscripcio.gencat.cat/ca/estudis/infantil-0-3/informat/calendari/'
const FN = 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Titol-de-familia-nombrosa'
const MONOPARENTAL = 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Titol-de-familia-monoparental-00001'
const TSI = 'https://catsalut.gencat.cat/ca/coneix-catsalut/acces-sistema-salut/la-tsi/obtencio-tsi/'
const DETECCIO = 'https://canalsalut.gencat.cat/ca/salut-a-z/b/bebe/deteccio-precoc-de-malalties/'
const CREIXER = 'https://salutpublica.gencat.cat/ca/ambits/promocio/infancia-adolescencia/infancia/infancia-salut/'

const HOW = ['En Renta Web, en las deducciones autonómicas de Cataluña.']
const RESIDENCIA = 'Vivir de forma habitual en Cataluña.'

export const CATALUNA: TerritoryContent = {
  level: 'cataluna',
  authority: 'Generalitat de Catalunya',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'cataluna-prestacio-families-infants',
      title: 'Prestació per a famílies amb infants (por nacimiento, adopción, tutela o acogimiento)',
      group: 'nacer',
      level: 'cataluna',
      who: 'familia',
      amount: '650 € o 750 € una vez por hijo',
      amounts: ['Por cada hijo: 650 €', 'Si la familia tiene el título de familia numerosa o monoparental relacionado con ese hijo: 750 €'],
      what: 'Un pago único de la Generalitat por cada hijo nacido, adoptado, tutelado o acogido. Cada niño da derecho a una sola prestación (la de la primera solicitud). En custodia compartida, la puede pedir cualquiera de los dos si el niño convive con él.',
      requirements: [
        'Residencia legal en Cataluña de quien la pide, y al menos un progenitor con 5 años de residencia legal en España, 2 de ellos justo antes de la solicitud (las ausencias de menos de 90 días en esos 2 años no cuentan). Hay excepciones para retornados (Ley 25/2002).',
        'Toda la unidad familiar conviviendo al pedirla (salvo violencia de género acreditada).',
        'Ingresos anuales de la unidad familiar de hasta 2,9 veces el IRSC. Límites de 2026: hasta 3 personas, 27.904,32 €; 4, 36.275,62 €; 5, 44.646,91 €; 6, 53.018,21 €; 7, 61.389,50 €; 8, 69.760,80 €; 9, 78.132,10 €; 10, 86.503,39 €.',
        'Con un miembro con discapacidad del 33 % o más, se aplica el límite de un miembro más. Las familias monoparentales reconocidas, también el de un miembro más, con un mínimo de 4.',
      ],
      how: [
        'En línea, con certificado digital o idCAT Mòbil.',
        'O en persona, en una oficina de atención ciudadana con cita previa (en la web o en el 012; unos 30 minutos), o por videoatención.',
      ],
      documents: [
        'DNI o NIE de quien la pide (si obtuvo la nacionalidad en los últimos 10 años, también el NIE anterior)',
        'Nombre, fecha de nacimiento y DNI o NIE del otro progenitor',
        'Nombre, fecha de nacimiento y DNI, NIE o TSI del niño (si aún no tiene, lo piden después)',
        'Correo electrónico',
        'IBAN de una cuenta a su nombre',
        'Según el caso: representación, certificado de residencia de la Policía si todos tienen NIE, convenio regulador, título de familia numerosa de otra comunidad o acreditación de violencia de género',
      ],
      when: 'En los 3 meses siguientes al día del nacimiento, la adopción, la tutela o el acogimiento. Si el tercer mes no tiene ese día, hasta el último día del mes (nacido el 31 de enero, hasta el 30 de abril). Para los nacidos hasta el 13 de julio de 2026 el plazo era de 1 mes.',
      notes: [
        'Resuelven en 6 meses como máximo; si no contestan, es que no. Recurso en 1 mes.',
        'Compatible con cualquier otra ayuda familiar de las administraciones públicas.',
        'Ley 18/2003, de apoyo a las familias; Orden TSF/251/2016 (bases); el plazo de 3 meses lo introduce la Llei 11/2026.',
      ],
      applyUrl: PRESTACIO_FORMULARI,
      applyLabel: 'Ir al formulario',
      infoUrl: PRESTACIO,
      sources: [
        { title: 'Generalitat de Catalunya · Tràmits gencat, Prestació per a famílies amb infants', url: PRESTACIO },
        { title: 'Departament de Drets Socials i Inclusió · Ajudes i prestacions de suport a les famílies', url: AJUDES_FAMILIES },
      ],
    },
    {
      id: 'cataluna-deduccion-nacimiento',
      title: 'Deducción catalana por nacimiento, adopción o acogimiento',
      group: 'renta',
      level: 'cataluna',
      who: 'ambos',
      amount: '150 € por progenitor, una vez',
      amounts: ['Declaración individual: 150 € cada progenitor', 'Declaración conjunta de los progenitores: 300 €', 'Familia monoparental: 300 €'],
      what: 'En la renta del año en que nace o se adopta, la Generalitat descuenta una cantidad que depende de cómo declaréis. También vale por el acogimiento familiar de menores.',
      requirements: [
        RESIDENCIA,
        'Hijo nacido o adoptado en el año de la declaración, o acogimiento familiar acordado según la Ley 14/2010.',
        'El artículo no fija límite de renta.',
        'Para los 300 € de la familia monoparental, el título de familia monoparental (Decreto 151/2009); la condición se pierde si quien encabeza la familia se casa o forma pareja estable.',
      ],
      how: HOW,
      when: 'En la declaración del año en que nace o se adopta. El texto no la extiende a años siguientes.',
      notes: [
        'La deducción por adopción es incompatible con la de acogimiento para el mismo niño: si un acogido se adopta después, solo se aplica la de acogimiento, que fue la primera.',
        'Redacción vigente desde el 1 de enero de 2025 (Decret Llei 5/2025). La Llei 11/2026 la deja igual: 150 y 300 €.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: NACIMIENTO_AEAT,
      sources: [
        { title: 'Agencia Tributaria · Deducciones autonómicas 2025, Cataluña: por nacimiento o adopción de un hijo o una hija o por acogimiento familiar', url: NACIMIENTO_AEAT },
        { title: 'Agència Tributària de Catalunya · Deduccions del tram autonòmic de l’IRPF', url: ATC_DEDUCCIONS },
        { title: 'Generalitat de Catalunya · Código tributario, libro sexto (IRPF), texto consolidado a 14 de julio de 2026', url: CODI_TRIBUTARI },
      ],
    },
    {
      id: 'cataluna-deduccion-alquiler-familia',
      title: 'Deducción catalana por alquiler de la vivienda habitual (familia numerosa o monoparental)',
      group: 'renta',
      level: 'cataluna',
      who: 'familia',
      amount: 'Hasta 1.000 € al año',
      amounts: ['10 % de lo pagado de alquiler, hasta 1.000 € al año'],
      what: 'No es una ayuda por nacimiento, pero es la única deducción catalana que se fija en la familia numerosa o monoparental: el 10 % del alquiler de la vivienda habitual, hasta 1.000 € al año.',
      requirements: [
        RESIDENCIA,
        'Pertenecer a una familia numerosa (Ley 40/2003) o monoparental y pagar alquiler de la vivienda habitual. Se acredita con el título oficial o con cualquier prueba admitida en derecho.',
        'Que la base imponible menos el mínimo personal y familiar no pase de 30.000 € al año.',
      ],
      how: HOW,
      when: 'En la renta de cada año en que paguéis el alquiler.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: ATC_DEDUCCIONS,
      sources: [{ title: 'Agència Tributària de Catalunya · Deduccions del tram autonòmic de l’IRPF', url: ATC_DEDUCCIONS }],
    },
    {
      id: 'cataluna-escola-bressol-i2',
      title: 'Escola bressol: I2 (de 2 a 3 años) gratis en las públicas, y preinscripción',
      group: 'salud',
      level: 'cataluna',
      who: 'familia',
      amount: 'I2 gratis en públicas; 800 € al curso en privadas',
      amounts: ['Escoles bressol públicas, municipales y del Departament d’Educació: escolarización de I2 gratis, en el horario habitual', 'Escuelas privadas: el Departament subvenciona 800 € por niño y curso de I2; el resto lo paga la familia'],
      what: 'Desde septiembre de 2023, la escolarización del curso I2 (de 2 a 3 años) es gratis en las escoles bressol públicas. No incluye el comedor ni los servicios complementarios, como la acogida. La fuente no habla de gratuidad en I0 ni en I1.',
      requirements: [
        'Preinscripción en escoles bressol y llars d’infants sostenidas con fondos públicos. Las privadas tienen sus propios sistemas y calendarios.',
        'Tener al menos 16 semanas al empezar el curso.',
        'La plaza se asigna por una lista con puntuación y sorteo de desempate.',
      ],
      how: [
        'Informarse y preparar los documentos.',
        'Presentar la solicitud y seguirla.',
        'Matricularse en el centro asignado.',
      ],
      when: 'Cada año, en mayo. La de 2026-27: solicitudes del 8 al 22 de mayo de 2026, lista provisional el 29 de mayo, reclamaciones del 1 al 5 de junio, sorteo del 9 al 12 de junio, admitidos el 16 de junio y matrícula del 16 al 25 de junio. Los ayuntamientos con competencias pueden fijar un calendario propio. La de 2027-28, sin fechas publicadas.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: ['La gratuidad sale de un Acuerdo marco sobre la financiación del coste para las familias de la escolarización de I2 en escoles bressol municipales.'],
      applyUrl: PREINSCRIPCIO,
      applyLabel: 'Ver la preinscripción',
      infoUrl: GRATUITAT_I2,
      sources: [
        { title: 'Departament d’Educació i Formació Professional · Escolarització gratuïta a I2 en escoles bressol públiques', url: GRATUITAT_I2 },
        { title: 'Generalitat de Catalunya · Preinscripció, Educació infantil (0-3 anys)', url: PREINSCRIPCIO },
        { title: 'Generalitat de Catalunya · Preinscripció, calendari d’educació infantil (0-3 anys)', url: PREINSCRIPCIO_CALENDARI },
      ],
    },
    {
      id: 'cataluna-familia-numerosa',
      title: 'Títol de família nombrosa',
      group: 'casos',
      level: 'cataluna',
      who: 'familia',
      amount: 'Título gratis, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. Lo reconoce el Departament de Drets Socials i Inclusió.',
      requirements: [
        'Familia con uno o dos progenitores, tutores o acogedores y tres o más hijos, comunes o no (otras composiciones, en los requisitos de la norma).',
        'Todos con residencia legal en España; hijos menores de 21 años (hasta 25 si estudian, o de cualquier edad con discapacidad del 33 % o más), que convivan y dependan económicamente.',
      ],
      how: ['En línea, con certificado digital o idCAT Mòbil.', 'O en persona, con cita previa.', 'Gratis.'],
      documents: ['DNI o NIE de todos (TSI para los menores de 14 sin documento)', 'Libro de familia o certificados de nacimiento', 'Según el caso: adopción, acogimiento, estudios, discapacidad, convivencia o sentencias'],
      when: 'En cualquier momento. En línea, se resuelve en unos 30 o 40 días; en persona puede darse en el acto. Si no contestan en 6 meses, es que sí.',
      notes: ['Ley 40/2003, Real Decreto 1621/2005, Ley 18/2003 y Decreto 151/2009.'],
      applyUrl: FN,
      applyLabel: 'Ir a Tràmits gencat',
      infoUrl: FN,
      sources: [{ title: 'Generalitat de Catalunya · Tràmits gencat, Títol de família nombrosa', url: FN }],
    },
    {
      id: 'cataluna-familia-monoparental',
      title: 'Títol de família monoparental',
      group: 'casos',
      level: 'cataluna',
      who: 'familia',
      amount: 'Título gratis, sin cuantía',
      what: 'El título que acredita la condición de familia monoparental. Lo reconoce el Departament de Drets Socials i Inclusió, y cada miembro recibe un carné con la categoría. Con él, la deducción por nacimiento es de 300 € y la prestación por hijo, de 750 €.',
      requirements: [
        'Un progenitor, acogedor o tutor con uno o más hijos a su cargo, que sea el único progenitor, viudo, separado o divorciado con custodia individual, o esté en otra de las situaciones que lista la norma.',
        'Residencia legal en Cataluña del progenitor y de los hijos.',
      ],
      how: ['En línea (ovt.gencat.cat), con certificado digital o idCAT Mòbil.', 'O en persona, con cita previa.', 'Gratis.'],
      documents: ['DNI o NIE de todos (TSI para los menores de 14 sin documento)', 'Libro de familia o certificado de nacimiento', 'Según el caso: convivencia, sentencias de custodia o pensión, o acreditación de violencia de género'],
      when: 'En cualquier momento. En línea, se resuelve en unos 30 o 40 días. Si no contestan en 6 meses, es que sí.',
      notes: ['Ley 18/2003, de apoyo a las familias, y Decreto 151/2009.'],
      applyUrl: MONOPARENTAL,
      applyLabel: 'Ir a Tràmits gencat',
      infoUrl: MONOPARENTAL,
      sources: [{ title: 'Generalitat de Catalunya · Tràmits gencat, Títol de família monoparental', url: MONOPARENTAL }],
    },
  ],
  notes: [
    {
      title: 'Conviene saber',
      text: 'Cataluña no tiene deducción propia por guardería, por parto múltiple ni por familia numerosa más allá de la del alquiler; la ayuda más grande por nacimiento es la prestación única de la Generalitat. La prestación tiene un plazo corto, de 3 meses desde el nacimiento.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria individual (TSI) del bebé (CatSalut)',
      when: 'Tras el nacimiento, en tres pasos: el alta del bebé en el INSS como beneficiario de uno de vosotros (se puede hacer desde el hospital, si dais el consentimiento, o en línea o con cita), el empadronamiento en un municipio de Cataluña (puede ser a la vez) y la petición de la TSI a CatSalut.',
      where: 'En línea, en CatSalut, o en persona en el centro de atención primaria (CAP) que corresponde a vuestro domicilio, o el que elijáis. En línea no hace falta ningún documento (autorizáis la consulta de datos); en el CAP, DNI, NIE o pasaporte y certificado de empadronamiento de menos de 3 meses, y la acreditación de la representación si la pide otra persona.',
      notes: 'Si la pedís en línea, recibís por correo un resguardo provisional con el código CIP, que da acceso a los servicios hasta que llega la tarjeta. CatSalut la envía gratis por correo postal.',
      url: TSI,
      source: 'CatSalut · Obtenció de la TSI',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, entre las 24 y las 72 horas de vida, idealmente a las 48, en la maternidad donde nace. El cribado auditivo, en la maternidad antes del alta.',
      where: 'En la maternidad. Las muestras del talón se analizan en el laboratorio de cribado neonatal del Hospital Clínic de Barcelona. El cribado auditivo incluye también las maternidades privadas.',
      notes: 'La prueba del talón detecta 28 enfermedades y los resultados llegan por correo postal; si sugieren una enfermedad, se hacen más pruebas. En el cribado auditivo, unos auriculares emiten sonidos y unos electrodos registran la respuesta: el resultado se da al terminar; si no es claro, se repite hacia el mes de vida y, si vuelve a fallar, se hacen pruebas diagnósticas.',
      deadlineDays: 3,
      url: DETECCIO,
      source: 'Canal Salut · Detecció precoç de malalties; Agència de Salut Pública de Catalunya · Endocrinometabolopaties congènites',
    },
    'visita-puerperal': {
      title: 'Primera visita del niño sano (Créixer amb Salut)',
      when: 'La primera visita, en la primera semana (de 0 a 7 días). Después, al mes, a los 2, 4, 6, 9, 12 y 18 meses, y a los 2 y 3 años.',
      where: 'Con el equipo de pediatría de vuestro centro de atención primaria.',
      notes: 'El protocolo de atención al parto y al puerperio dice que la primera visita posparto sea en el domicilio como primera opción; no da los días ni quién la hace.',
      deadlineDays: 7,
      url: CREIXER,
      source: 'Agència de Salut Pública de Catalunya · Programa Créixer amb Salut, y Protocol d’atenció al part i puerperi',
    },
  },
  healthService: { title: 'CatSalut · Tarjeta sanitaria individual', url: TSI },
}
