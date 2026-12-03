import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Cantabria: `docs/investigacion/ayudas-comunidades/cantabria.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025 de
 * la Agencia Tributaria; las subvenciones de natalidad, de la sede y la web de natalidad del Gobierno de Cantabria; los
 * trámites de salud, de las páginas del Servicio Cántabro de Salud. Cantabria no tiene mínimo por descendientes propio.
 *
 * Fuera: la deducción por acogimiento familiar (no es por nacimiento); la de ejercicio físico y deporte (no es de
 * crianza); la gratuidad de las aulas de 0 a 2 años de los colegios públicos (solo un comunicado de 2025: ni la norma ni
 * las instrucciones de 2026-27, NO VERIFICADO); los precios y las edades de los CAPI; la visita de la matrona tras el
 * parto (NO VERIFICADO); la compatibilidad de la ayuda por hijo menor de 3 años con las otras dos (solo en páginas no
 * oficiales); el texto de la Ley 5/2026 en el BOC (los cambios de 2026 salen del resumen del Ministerio de Hacienda).
 * Ayudas municipales (Santander, Soba, Ramales…): fuera.
 */

const AEAT_CAN = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-cantabria'
const NATALIDAD_SEDE = 'https://sede.cantabria.es/sede/catalogo-de-tramites/tramite/subvenciones-para-el-fomento-de-la-natalidad/1463'
const NATALIDAD_WEB = 'https://natalidad.cantabria.es/web/fomento-de-natalidad/ayudasdirectas'
const DECRETO_44_2026 = 'https://boc.cantabria.es/boces/verAnuncioAction.do?idAnuBlob=436947'
const CAPI = 'https://sede.cantabria.es/sede/catalogo-de-tramites/tramite/admision-en-centros-de-atencion-a-la-primera-infancia-dependientes-del-instituto-cantabro-de-servicios-sociales-icass/762'
const FN = 'https://sede.cantabria.es/sede/catalogo-de-tramites/tramite/reconocimiento-de-la-condicion-de-familia-numerosa-y-expedicion-y-renovacion-del-titulo-que-acredita-tal-condicion/777'
const MONOPARENTAL = 'https://sede.cantabria.es/sede/catalogo-de-tramites/tramite/reconocimiento-de-la-condicion-de-familia-monoparental-y-expedicion-y-renovacion-del-titulo-que-acredita-tal-condicion/5224'
const TARJETA_SCS = 'https://www.scsalud.es/tarjeta-sanitaria'
const GUIA_SCS = 'https://www.scsalud.es/documents/20117/1035179/Gu%C3%ADa_Informativa_Derechos_Sociales_Embarazo.pdf/a6bf4a62-d1cb-ec3a-df1b-abd29d5a2655'
const TALON = 'https://www.saludcantabria.es/programa-de-cribado-neonatal-talon'
const PSIAC = 'https://www.scsalud.es/documents/20117/34449/progama%20infancia%20adolescencia_v10_web.pdf/32431a0d-ed38-008c-bdd3-f7d853cadd21'
const HACIENDA_2026 = 'https://www.hacienda.gob.es/sgfal/financiacionterritorial/autonomica/capitulo-ii-tributacion-autonomica-2026.pdf'

const HOW = ['En Renta Web, en las deducciones autonómicas de Cantabria.']
const RESIDENCIA = 'Vivir de forma habitual en Cantabria.'
const SOLICITA = [
  'Por internet, en el Registro Electrónico General de la sede (enlace «Presentar solicitud» del trámite 1463).',
  'O en persona, en las oficinas de asistencia en materia de registros. Información en el 012 (942 395 562 desde Cantabria; 942 395 563 desde fuera).',
]
const REQUISITOS_NATALIDAD = [
  'La pide la madre (natural o adoptiva) y los requisitos son suyos.',
  'Residencia legal en Cantabria, domicilio fiscal en Cantabria y empadronamiento en un municipio de Cantabria los 12 meses seguidos anteriores a la solicitud.',
  'Base imponible general del IRPF de hasta 70.000 €. Si se declara por separado, se suman las bases de la madre y del padre (salvo ruptura acreditada) o las de la madre y su cónyuge o pareja.',
  'No estar en las prohibiciones del artículo 12.2 de la Ley de Cantabria 10/2006, de Subvenciones.',
]

export const CANTABRIA: TerritoryContent = {
  level: 'cantabria',
  authority: 'Gobierno de Cantabria',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'cantabria-natalidad-segundo-hijo',
      title: 'Subvención por nacimiento o adopción del segundo hijo o siguientes',
      group: 'nacer',
      level: 'cantabria',
      who: 'madre',
      amount: 'De 400 a 1.500 € una vez',
      amounts: [
        'Segundo hijo, renta de más de 44.000 € y hasta 70.000 €: 400 €',
        'Segundo hijo, renta de más de 24.000 € y hasta 44.000 €: 600 €',
        'Segundo hijo, renta de hasta 24.000 €: 900 €',
        'Segundo hijo, con un año o más de padrón y residencia de la madre antes del nacimiento en un municipio de 3.000 habitantes o menos: 1.000 €, con cualquier renta',
        'Segundo hijo con el que la madre pasa a ser familia numerosa, o madre con familia monoparental reconocida: 1.500 €, con cualquier renta',
        'Tercer hijo y siguientes: 1.500 €',
      ],
      what: 'El Gobierno de Cantabria paga una cantidad, una sola vez, a la madre por su segundo hijo o los siguientes, nacidos o adoptados. La cuantía depende de la renta, del tamaño del municipio y de si pasáis a ser familia numerosa. No hay ayuda por el primer hijo.',
      requirements: REQUISITOS_NATALIDAD,
      how: SOLICITA,
      documents: [
        'Anexo I (segundo o sucesivo hijo, modelo 2026)',
        'Anexo A: autorización del cónyuge o la pareja para consultar su identidad y su IRPF (si se opone, aporta él mismo los documentos)',
      ],
      when: 'En los 3 meses siguientes al nacimiento (o a la notificación de la resolución de adopción), contados desde el día siguiente.',
      notes: [
        'Resuelven en 3 meses como máximo; si no contestan, es que no.',
        'La Administración consulta de oficio el Registro Civil, los datos de familia numerosa o monoparental y los fiscales, salvo que os opongáis.',
        'Si cobrasteis una cantidad menor y después pasáis a ser familia numerosa, se puede pedir la diferencia hasta 1.500 €.',
        'Incompatible con la subvención por nacimiento o adopción múltiple.',
        'Decreto 23/2015, con la redacción del Decreto 44/2026 (BOC de 19 de junio de 2026), en vigor desde el 1 de julio de 2026.',
      ],
      applyUrl: NATALIDAD_SEDE,
      applyLabel: 'Ir a la sede del Gobierno',
      infoUrl: NATALIDAD_WEB,
      sources: [
        { title: 'Gobierno de Cantabria · Sede, Subvenciones para el fomento de la natalidad', url: NATALIDAD_SEDE },
        { title: 'Gobierno de Cantabria · Ayudas directas para el fomento de la natalidad', url: NATALIDAD_WEB },
        { title: 'BOC · Decreto 44/2026, de 12 de junio', url: DECRETO_44_2026 },
      ],
    },
    {
      id: 'cantabria-natalidad-discapacidad',
      title: 'Incremento por discapacidad del bebé (natalidad)',
      group: 'casos',
      level: 'cantabria',
      who: 'madre',
      amount: '1.000 € una vez',
      what: 'Dentro de las ayudas de natalidad del Gobierno de Cantabria, un pago único de 1.000 € por cada hijo nacido o adoptado con una discapacidad del 33 % o más.',
      requirements: REQUISITOS_NATALIDAD,
      how: SOLICITA,
      documents: ['Anexo D'],
      when: 'En los 3 meses siguientes al nacimiento, la adopción o el reconocimiento de la discapacidad.',
      notes: ['Decreto 23/2015, con la redacción del Decreto 44/2026.'],
      applyUrl: NATALIDAD_SEDE,
      applyLabel: 'Ir a la sede del Gobierno',
      infoUrl: NATALIDAD_WEB,
      sources: [
        { title: 'Gobierno de Cantabria · Sede, Subvenciones para el fomento de la natalidad', url: NATALIDAD_SEDE },
        { title: 'Gobierno de Cantabria · Ayudas directas para el fomento de la natalidad', url: NATALIDAD_WEB },
      ],
    },
    {
      id: 'cantabria-natalidad-multiple',
      title: 'Subvención por nacimiento o adopción múltiple',
      group: 'nacer',
      level: 'cantabria',
      who: 'madre',
      amount: '2.000 € o 3.000 € una vez',
      amounts: ['Parto o adopción doble: 2.000 €', 'Triple o más: 3.000 €'],
      what: 'Pago único a la madre por un parto o una adopción de dos o más hijos a la vez.',
      requirements: REQUISITOS_NATALIDAD,
      how: SOLICITA,
      documents: ['Anexo II (nacimiento o adopción múltiple, modelo 2026)', 'Anexo A: autorización del cónyuge o la pareja para consultar su identidad y su IRPF'],
      when: 'En los 3 meses siguientes al nacimiento (o a la notificación de la adopción), contados desde el día siguiente.',
      notes: ['Incompatible con la subvención por segundo o sucesivo hijo.', 'Decreto 23/2015.'],
      applyUrl: NATALIDAD_SEDE,
      applyLabel: 'Ir a la sede del Gobierno',
      infoUrl: NATALIDAD_WEB,
      sources: [
        { title: 'Gobierno de Cantabria · Sede, Subvenciones para el fomento de la natalidad', url: NATALIDAD_SEDE },
        { title: 'Gobierno de Cantabria · Ayudas directas para el fomento de la natalidad', url: NATALIDAD_WEB },
      ],
    },
    {
      id: 'cantabria-natalidad-municipio-pequeno',
      title: 'Ayuda mensual por hijo menor de 3 años en un municipio pequeño',
      group: 'mes',
      level: 'cantabria',
      who: 'madre',
      amount: '100 € al mes por hijo menor de 3 años',
      amounts: ['Por cada hijo menor de 3 años: 100 € al mes', 'Si tiene una discapacidad del 33 % o más: 100 € más al mes'],
      what: 'Para la madre que vive en un municipio de Cantabria de 5.000 habitantes o menos: 100 € al mes por cada hijo menor de 3 años. Se concede por año natural y se cobra desde el mes siguiente a la solicitud.',
      requirements: [
        'Padrón y residencia efectiva de la madre en un municipio de Cantabria de 5.000 habitantes o menos al menos los 12 meses anteriores al nacimiento (se admiten ausencias de hasta 120 días por año natural).',
        'El tamaño del municipio se mide con las cifras oficiales del INE a 1 de enero del año anterior.',
        'Los requisitos comunes de las subvenciones de natalidad: residencia legal y domicilio fiscal en Cantabria y base imponible general de hasta 70.000 €.',
      ],
      how: [...SOLICITA, 'Para pedir el incremento por discapacidad, el Anexo IV.'],
      documents: ['Anexo III (hijo menor de 3 años en municipio pequeño, modelo 2026)', 'Anexo A: autorización del cónyuge o la pareja para consultar su identidad y su IRPF'],
      when: 'En cualquier momento desde el día siguiente al nacimiento (o a la notificación de la adopción). Una vez concedida, se renueva cada año mientras el niño tenga menos de 3 años, salvo renuncia o revocación.',
      notes: ['Decreto 23/2015; el umbral de 5.000 habitantes viene del Decreto 28/2025.'],
      applyUrl: NATALIDAD_SEDE,
      applyLabel: 'Ir a la sede del Gobierno',
      infoUrl: NATALIDAD_WEB,
      sources: [
        { title: 'Gobierno de Cantabria · Sede, Subvenciones para el fomento de la natalidad', url: NATALIDAD_SEDE },
        { title: 'Gobierno de Cantabria · Ayudas directas para el fomento de la natalidad', url: NATALIDAD_WEB },
      ],
    },
    {
      id: 'cantabria-deduccion-nacimiento',
      title: 'Deducción cántabra por nacimiento o adopción',
      group: 'renta',
      level: 'cantabria',
      who: 'ambos',
      amount: '1.400 € por hijo, durante 3 años',
      amounts: ['Cada hijo: 1.400 € el año en que nace y en cada uno de los dos siguientes', 'Con una discapacidad del 33 % o más: 1.600 €, desde el 1 de mayo de 2026'],
      what: 'En la renta, Cantabria descuenta 1.400 € por cada hijo nacido o adoptado a partir del 1 de enero de 2024, el año del nacimiento y los dos siguientes. En declaración individual se reparte por mitad entre los dos.',
      requirements: [
        RESIDENCIA,
        'Hijo nacido o adoptado a partir del 1 de enero de 2024.',
        'La ficha de la Agencia Tributaria no recoge límite de renta.',
      ],
      how: HOW,
      when: 'En la declaración del año en que nace y en las dos siguientes.',
      notes: [
        'Si uno de los dos no tiene derecho (por ejemplo, vive en otra comunidad), la mitad pasa al que sí lo tiene.',
        'Compatible con la deducción estatal por maternidad.',
        'Incompatible con la deducción por cuidado de familiares por los mismos hijos esos tres años, salvo hijos menores de 3 años con discapacidad del 65 % o más.',
        'Los 1.600 € para hijos con discapacidad salen de la Ley de Cantabria 5/2026, que se aplica en la Renta 2026 (la declaración de 2027); aquí está el resumen oficial del Ministerio de Hacienda.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/nacimiento-adopcion-hijos.html`,
      sources: [
        { title: 'Agencia Tributaria · Deducciones autonómicas 2025, Cantabria: por nacimiento o adopción de hijos', url: `${AEAT_CAN}/nacimiento-adopcion-hijos.html` },
        { title: 'Ministerio de Hacienda · Tributación autonómica, medidas 2026', url: HACIENDA_2026 },
      ],
    },
    {
      id: 'cantabria-deduccion-guarderia',
      title: 'Deducción cántabra por gastos de guardería',
      group: 'renta',
      level: 'cantabria',
      who: 'ambos',
      amount: 'Hasta 300 € al año por hijo',
      amounts: ['15 % de los gastos, hasta 300 € al año por hijo menor de 3 años', 'El año en que cumple 3, solo hasta el día del cumpleaños'],
      what: 'En la renta, el 15 % de lo que pagáis por la guardería, hasta 300 € al año por hijo menor de 3 años. Es para quien vive en un municipio que no tiene riesgo de despoblamiento; si lo tiene, vale la otra deducción de guardería.',
      requirements: [
        RESIDENCIA,
        'Hijo biológico o adoptado menor de 3 años.',
        'Vivir en un municipio de Cantabria no afectado por riesgo de despoblamiento.',
        'Factura, y pago por tarjeta, transferencia, cheque nominativo o ingreso en cuenta: el efectivo no da derecho.',
      ],
      how: HOW,
      when: 'En la renta de cada año con estos gastos.',
      notes: [
        'Deduce quien figure en la factura (en gananciales, por mitad). Si varios tienen derecho, se reparte según lo que justifique cada uno, sin pasar de 300 € por hijo.',
        'Incompatible con la deducción de guardería en municipios con riesgo de despoblamiento: se aplica una u otra según el municipio donde viváis.',
        'La ficha de la Agencia Tributaria no recoge límite de renta.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/gastos-guarderia.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Cantabria: por gastos de guardería', url: `${AEAT_CAN}/gastos-guarderia.html` }],
    },
    {
      id: 'cantabria-deduccion-guarderia-despoblamiento',
      title: 'Deducción cántabra por guardería en municipios con riesgo de despoblamiento',
      group: 'renta',
      level: 'cantabria',
      who: 'ambos',
      amount: 'Hasta 600 € al año por hijo',
      amounts: ['30 % de los gastos, hasta 600 € al año por hijo menor de 3 años'],
      what: 'En la renta, el 30 % de lo que pagáis por la guardería, hasta 600 € al año por hijo menor de 3 años, si vivís en un municipio de la lista de riesgo de despoblamiento.',
      requirements: [
        'Vivienda habitual en un municipio de la delimitación de la Orden PRE/1/2025, de 2 de enero (BOC del 3 de enero de 2025).',
        'Hijo biológico o adoptado menor de 3 años.',
        'Factura, y pago por tarjeta, transferencia, cheque nominativo o ingreso en cuenta: el efectivo no da derecho.',
      ],
      how: HOW,
      when: 'En la renta de cada año con estos gastos.',
      notes: [
        'Si varios tienen derecho, se reparte según lo justificado, sin pasar de 600 €; en gananciales, el 50 % cada uno.',
        'Incompatible con la deducción general de guardería.',
        'La ficha de la Agencia Tributaria no recoge límite de renta.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/gastos-guarderia-contribytes-residencia-municipios-despoblamiento.html`,
      sources: [
        {
          title: 'Agencia Tributaria · Deducciones autonómicas 2025, Cantabria: por guardería en municipios con riesgo de despoblamiento',
          url: `${AEAT_CAN}/gastos-guarderia-contribytes-residencia-municipios-despoblamiento.html`,
        },
      ],
    },
    {
      id: 'cantabria-deduccion-monoparental',
      title: 'Deducción cántabra para familias monoparentales',
      group: 'renta',
      level: 'cantabria',
      who: 'familia',
      amount: '200 € al año',
      what: 'La madre o el padre de una familia monoparental descuenta 200 € al año en la renta. No hace falta el título autonómico: Hacienda usa su propia definición.',
      requirements: [
        RESIDENCIA,
        'Ser el padre o la madre, separado legalmente o sin vínculo matrimonial, con hijos que convivan con él: menores (salvo los que viven independientes con su consentimiento) o mayores con incapacitación judicial, patria potestad prorrogada o rehabilitada, o curatela representativa.',
        'Base liquidable general más la del ahorro (casillas 0500 y 0510), menos el mínimo personal y familiar (casilla 0520), de menos de 31.485 €.',
      ],
      how: HOW,
      when: 'En la renta de cada año.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/familias-monoparentales.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Cantabria: para familias monoparentales', url: `${AEAT_CAN}/familias-monoparentales.html` }],
    },
    {
      id: 'cantabria-deduccion-cuidado-familiares',
      title: 'Deducción cántabra por cuidado de familiares (hijo menor de 3 años)',
      group: 'renta',
      level: 'cantabria',
      who: 'ambos',
      amount: '100 € por hijo menor de 3 años',
      amounts: ['Cada descendiente menor de 3 años: 100 €', 'Con una discapacidad del 65 % o más: 200 €'],
      what: 'En la renta, 100 € por cada descendiente menor de 3 años. Para un hijo nacido desde 2024 se aplica la deducción por nacimiento, y esta no se puede sumar.',
      requirements: [
        RESIDENCIA,
        'Descendiente menor de 3 años. Para los menores de 3 años no se pide convivir más de 183 días.',
        'Que el familiar no tenga rentas brutas anuales de más de 6.000 € (12.600 € con discapacidad). No hay límite de renta para quien deduce.',
      ],
      how: HOW,
      when: 'En la renta de cada año.',
      notes: ['Incompatible con la deducción por nacimiento o adopción por los mismos hijos el año del nacimiento y los dos siguientes, salvo hijos menores de 3 años con discapacidad del 65 % o más.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/cuidado-familiares.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Cantabria: por cuidado de familiares', url: `${AEAT_CAN}/cuidado-familiares.html` }],
    },
    {
      id: 'cantabria-deduccion-ayuda-domestica',
      title: 'Deducción cántabra por ayuda doméstica',
      group: 'renta',
      level: 'cantabria',
      who: 'ambos',
      amount: 'Hasta 300 € al año',
      amounts: ['20 % de lo pagado a la Seguridad Social por una persona empleada de hogar, hasta 300 € al año'],
      what: 'Si contratáis a una persona empleada de hogar, Cantabria deduce en la renta el 20 % de lo que pagáis a la Seguridad Social por ella, hasta 300 € al año.',
      requirements: [
        RESIDENCIA,
        'Titular del hogar con hijos menores de edad en el que los dos tengáis rentas del trabajo o de actividades económicas; o familia monoparental con el progenitor trabajando; o contribuyente (o cónyuge) de 75 años o más.',
        'Persona empleada afiliada en Cantabria al Sistema Especial de Empleados de Hogar.',
        'La ficha de la Agencia Tributaria no recoge límite de renta.',
      ],
      how: HOW,
      when: 'En la renta de cada año en que la tengáis contratada.',
      notes: [
        'Solo por una persona empleada (a elegir, si hay varias a la vez). En declaración individual, solo quien figure como empleador en la Tesorería de la Seguridad Social.',
        'La Ley de Cantabria 5/2026 cambia los requisitos desde el 1 de mayo de 2026 (deja de exigir ser titular del hogar y añade el caso de un miembro del hogar con discapacidad del 65 % o más); se aplican en la Renta 2026.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/ayuda-domestica.html`,
      sources: [
        { title: 'Agencia Tributaria · Deducciones autonómicas 2025, Cantabria: por ayuda doméstica', url: `${AEAT_CAN}/ayuda-domestica.html` },
        { title: 'Ministerio de Hacienda · Tributación autonómica, medidas 2026', url: HACIENDA_2026 },
      ],
    },
    {
      id: 'cantabria-capi',
      title: 'Centros de Atención a la Primera Infancia (CAPI) del ICASS',
      group: 'salud',
      level: 'cantabria',
      who: 'familia',
      amount: 'Precio público',
      what: 'Centros de primera infancia del Instituto Cántabro de Servicios Sociales, con precio público. La sede no dice las edades ni el precio.',
      requirements: ['Que los progenitores (o el único) estén en edad laboral, trabajando o inscritos como demandantes de empleo, con excepciones.'],
      how: ['En la sede electrónica (trámite 762) o en persona, en el registro del ICASS o en el propio centro.'],
      when: 'El último plazo, del 19 de mayo al 9 de junio de 2026, está cerrado y la sede dice que no admite nuevas solicitudes.',
      closed: 'La convocatoria de 2026, del 19 de mayo al 9 de junio, cerrada',
      applyUrl: CAPI,
      applyLabel: 'Ir a la sede del Gobierno',
      infoUrl: CAPI,
      sources: [{ title: 'Gobierno de Cantabria · Sede, Admisión en Centros de Atención a la Primera Infancia dependientes del ICASS', url: CAPI }],
    },
    {
      id: 'cantabria-familia-numerosa',
      title: 'Título de familia numerosa (Cantabria)',
      group: 'casos',
      level: 'cantabria',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. Lo reconoce el Instituto Cántabro de Servicios Sociales (ICASS).',
      requirements: ['Ser familia numerosa según la Ley 40/2003 y vivir en Cantabria.'],
      how: [
        'Por el Registro Electrónico General de la sede.',
        'O en persona, en el registro del ICASS (Paseo General Dávila 87, Santander) o en el registro general del Gobierno.',
        'Sin tasa.',
      ],
      when: 'Cuando lo necesitéis. Resuelven en 3 meses y, si no contestan, es que sí. La renovación se pide en los 3 meses anteriores a la caducidad; los cambios de categoría, en los 3 meses siguientes.',
      notes: ['Ley 40/2003, Real Decreto 1621/2005 y Decreto 74/2024, de 26 de septiembre.'],
      applyUrl: FN,
      applyLabel: 'Ir a la sede del Gobierno',
      infoUrl: FN,
      sources: [{ title: 'Gobierno de Cantabria · Sede, Reconocimiento de la condición de familia numerosa y expedición y renovación del título', url: FN }],
    },
    {
      id: 'cantabria-familia-monoparental',
      title: 'Título de familia monoparental (Cantabria)',
      group: 'casos',
      level: 'cantabria',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita la condición de familia monoparental, en categoría general o especial. Lo reconoce el Instituto Cántabro de Servicios Sociales (ICASS). Con él, la subvención de natalidad por el segundo hijo es de 1.500 €.',
      requirements: [
        'Hijos menores de 21 años (25 si estudian) o con discapacidad del 33 % o más, que convivan y dependan económicamente (ingresos de hasta el 75 % del IPREM).',
        'Titulares con residencia legal en España, empadronados y viviendo en Cantabria los 12 meses anteriores sin interrupción.',
        'Estar en uno de estos casos: un solo progenitor que ha reconocido a los hijos o tiene la patria potestad, viudedad, o mujer víctima de violencia de género por el progenitor.',
      ],
      how: [
        'Por el Registro Electrónico General de la sede.',
        'O en persona, en el registro de la Dirección de Servicios Sociales (calle Hernán Cortés 9, Santander) y en los demás registros.',
        'Sin tasa.',
      ],
      when: 'El plazo está abierto de forma permanente (desde el 25 de febrero de 2021). Si no contestan, es que sí.',
      notes: ['Decreto 26/2019, de 14 de marzo. Hay un proyecto de modificación en consulta pública, sin aprobar.'],
      applyUrl: MONOPARENTAL,
      applyLabel: 'Ir a la sede del Gobierno',
      infoUrl: MONOPARENTAL,
      sources: [
        { title: 'Gobierno de Cantabria · Sede, Reconocimiento de la condición de familia monoparental y expedición y renovación del título', url: MONOPARENTAL },
        { title: 'Servicio Cántabro de Salud · Guía de derechos sociales vinculados al embarazo (2025)', url: GUIA_SCS },
      ],
    },
  ],
  notes: [
    {
      title: 'Conviene saber',
      text: 'Cantabria no tiene ayuda por el primer hijo: las subvenciones de natalidad empiezan en el segundo. Tampoco tiene deducción propia por familia numerosa ni por parto múltiple (la de nacimiento es por hijo: unos gemelos dan dos). Las deducciones de la renta de Cantabria son las de la Renta 2025; la Ley 5/2026 cambia algunas desde el 1 de mayo de 2026.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (Servicio Cántabro de Salud)',
      when: 'Tras el nacimiento, el bebé tiene asistencia sanitaria temporal durante un mes. En ese plazo, dadlo de alta como beneficiario de uno de vosotros en el INSS.',
      where: 'Primero, el alta en el INSS: por su web, sin certificado digital, o con cita previa, con el certificado literal de nacimiento y el DNI de ese progenitor. Después, en el centro de salud que corresponda a vuestro domicilio, con el documento de beneficiario y el certificado de empadronamiento: allí os dan la tarjeta y asignan el pediatra definitivo.',
      url: TARJETA_SCS,
      source: 'Servicio Cántabro de Salud · Tarjeta sanitaria, y guía de derechos sociales vinculados al embarazo (2025)',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, entre las 24 y las 72 horas de vida, en el lugar del nacimiento; es gratuita y voluntaria, con consentimiento escrito. El cribado auditivo, a partir de las 24 horas de vida y antes del alta.',
      where: 'En el hospital donde nace. La confirmación y el seguimiento, en Valdecilla. Quien nace en casa pide el cribado auditivo a su pediatra de atención primaria.',
      notes: 'La prueba del talón busca 24 enfermedades (con la última ampliación, para los nacidos desde agosto de 2026). Si todo es normal, los resultados llegan por correo en 2 o 3 semanas; si algo sale alterado, llama la Consejería de Salud. En el cribado auditivo, si el resultado no es claro, la segunda prueba es antes de los 15 días. Antes del alta se toma también una muestra de orina para cribar el citomegalovirus congénito.',
      deadlineDays: 3,
      url: TALON,
      source: 'Consejería de Salud de Cantabria · Cribado neonatal con prueba de talón; Servicio Cántabro de Salud · Cribado neonatal de hipoacusia',
    },
    'visita-puerperal': {
      title: 'Primera visita del recién nacido en el centro de salud',
      when: 'Antes de que pasen 48 o 72 horas tras el alta del hospital. Después, las revisiones son al mes, a los 2, 4, 6, 9, 12, 15 y 18 meses, y a los 2 y 3 años.',
      where: 'Vuestro centro de salud.',
      notes: 'Es lo que fija el Programa de Salud de la Infancia y Adolescencia de Cantabria, en la versión que publica hoy el Servicio Cántabro de Salud (de 2014). Cuándo es la visita de la matrona tras el parto no consta en las páginas del servicio.',
      url: PSIAC,
      source: 'Servicio Cántabro de Salud · Programa de Salud de la Infancia y Adolescencia de Cantabria',
    },
  },
  healthService: { title: 'Servicio Cántabro de Salud · Tarjeta sanitaria', url: TARJETA_SCS },
}
