import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Principado de Asturias: `docs/investigacion/ayudas-comunidades/asturias.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones y el mínimo por descendientes
 * salen del Manual de Renta 2025 de la Agencia Tributaria; las ayudas, del BOPA y de las fichas de miPrincipado; la
 * red de escuelas, de la web del Principado; los trámites de salud, de astursalud (SESPA).
 *
 * Fuera: la ayuda de conciliación para hijos de hasta 12 años (solo se ha visto la convocatoria de 2025, cerrada; la
 * de 2026 no se ha encontrado); la bonificación del 100 % en las escuelas municipales fuera de la red (solo en
 * instrucciones de un ayuntamiento); los jardines de infancia de la Consejería de Derechos Sociales (la gratuidad no
 * consta); la visita puerperal y la fecha de la primera revisión del niño (sin página oficial general); el pediatra
 * al pedir la tarjeta; y el número de enfermedades de la prueba del talón, porque las dos fuentes oficiales no
 * coinciden.
 */

const AEAT_AST = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-principado-asturias'
const CUADRO_MINIMOS = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c14-adecuacion-impuesto-circunstancias-personales/minimo-autonomico-personal-familiar/cuadro-minimos-personales-familiares-estatal-autonomicos.html'
const CHEQUE_FICHA = 'https://miprincipado.asturias.es/-/dboid-6269000076025486507573'
const CHEQUE_BOPA = 'https://miprincipado.asturias.es/bopa/2026/03/31/2026-02472.pdf'
const CONCILIA_FICHA = 'https://miprincipado.asturias.es/-/dboid-6269000114298348907573'
const CONCILIA_BOPA = 'https://miprincipado.asturias.es/bopa/2026/08/07/2026-06520.pdf'
const ESCUELINES_RED = 'https://actualidad.asturias.es/-/escuelinas0515'
const ESCUELINES_ADMISION = 'https://actualidad.asturias.es/-/calendario-escuelinas203'
const FAMILIA_NUMEROSA = 'https://socialasturias.asturias.es/servicio-de-reconocimiento-y-orientaci%C3%B3n-a-familias-numerosas'
const FAMILIA_MONOPARENTAL = 'https://socialasturias.asturias.es/familia-monoparental'
const TARJETA = 'https://www.astursalud.es/noticias/-/noticias/obtencion-de-la-tarjeta-sanitaria-individu-3'
const TALON = 'https://www.astursalud.es/noticias/-/noticias/-prueba-del-talon-programa-de-cribado-neonatal-de-enfermedades-endocrino-metabolicas-del-principado-de-asturi-1'

const HOW = (name: string) => [`En Renta Web, en las deducciones autonómicas del Principado de Asturias, «${name}».`]
const CONCEJOS =
  'Concejos en riesgo de despoblamiento o en crisis demográfica: los clasificados por el Decreto 83/2025, de 23 de junio (la lista está en la página de la Agencia Tributaria).'

export const ASTURIAS: TerritoryContent = {
  level: 'asturias',
  authority: 'Principado de Asturias',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'asturias-ayuda-nacimiento',
      title: 'Ayuda asturiana por nacimiento o adopción (cheque bebé)',
      group: 'nacer',
      level: 'asturias',
      who: 'familia',
      amount: 'De 1.200 € a 2.200 € por hijo',
      amounts: [
        'Primer hijo: 1.200 €',
        'Segundo hijo y siguientes: 1.700 €',
        'Si vivís en un concejo en riesgo de despoblamiento o en crisis demográfica: 2.200 €, sea cual sea el orden del hijo',
      ],
      what: 'Una ayuda del Principado por cada hijo nacido o adoptado, para familias con ingresos de hasta 45.000 €. Se pide una vez por hijo (en custodia compartida, una por progenitor).',
      requirements: [
        'Vivir en un concejo de Asturias, con residencia habitual de 12 meses seguidos antes de publicarse la convocatoria.',
        'Convocatoria de 2026: hijos nacidos o adoptados entre el 1 de octubre de 2025 y el 30 de septiembre de 2026.',
        'Suma de los ingresos fiscales anuales de los progenitores o adoptantes de hasta 45.000 €.',
        'No valen quienes han perdido la patria potestad ni los menores cuya tutela ha asumido una institución pública.',
        CONCEJOS,
      ],
      how: [
        'En miPrincipado (ficha AYUD0408T01), en el Registro Electrónico, con Cl@ve.',
        'O en persona, en las oficinas de atención ciudadana y registro.',
      ],
      documents: [
        'Solicitud normalizada',
        'Consentimiento de consulta de datos del segundo progenitor',
        'Certificado del padrón histórico',
        'Documento que acredite el nacimiento o la adopción',
        'Si es el segundo hijo o más: documentación de todos los hijos',
        'Ficha de acreedores, si no tenéis cuenta dada de alta',
        'En separación o divorcio: sentencia y convenio',
        'Si no autorizáis las consultas: DNI, renta o certificado de no declarante y certificados de estar al corriente',
      ],
      when: 'Cada año, con su convocatoria. La de 2026: plazo general del 1 de abril al 30 de noviembre de 2026. Para nacidos entre el 1 de abril y el 30 de septiembre de 2026, dos meses desde el nacimiento o la adopción; para los nacidos del 1 de octubre de 2025 al 31 de marzo de 2026, el plazo acabó hacia el 1 de junio de 2026. La de 2027 (nacidos desde el 1 de octubre de 2026), sin publicar.',
      closed: 'Abre cada año; la de 2026, hasta el 30-11-2026',
      notes: [
        'Resuelve el Servicio de Impulso Demográfico en 6 meses desde el fin del plazo; si no contesta, es que no. La resolución se publica en el BOPA.',
        'Extracto de la Resolución de 19 de marzo de 2026 (BOPA n.º 62, de 31-03-2026).',
      ],
      applyUrl: CHEQUE_FICHA,
      applyLabel: 'Ir a miPrincipado',
      infoUrl: CHEQUE_FICHA,
      sources: [
        { title: 'Principado de Asturias · Ayudas por nacimiento o adopción (ficha AYUD0408T01)', url: CHEQUE_FICHA },
        { title: 'BOPA · Extracto de la convocatoria de 2026', url: CHEQUE_BOPA },
      ],
    },
    {
      id: 'asturias-deduccion-cuidado-descendientes',
      title: 'Deducción asturiana por el cuidado de descendientes de hasta 25 años',
      group: 'renta',
      level: 'asturias',
      who: 'ambos',
      amount: '600 € al año por hijo',
      what: 'En la renta, el Principado descuenta 600 € por cada hijo que da derecho al mínimo por descendientes (y hasta los 26 años aunque no lo dé). Si hay dos con derecho, a partes iguales.',
      requirements: [
        'Convivir con el hijo a 31 de diciembre.',
        'Base imponible general y del ahorro (casillas 0435 y 0460) de hasta 35.000 € en individual o 45.000 € en conjunta.',
      ],
      how: HOW('Por el cuidado de descendientes o adoptados de hasta 25 años de edad'),
      when: 'En la renta de cada año. El año en que cumple 26, en proporción a los meses.',
      notes: ['Para el mismo hijo y la misma persona, no se suma a la deducción por gastos en centros de cero a tres años: por un hijo de 0 a 3 años se aplica una u otra.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_AST}/cuidado-descendientes-adoptados-hasta-25-edad.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Asturias: por el cuidado de descendientes o adoptados de hasta 25 años', url: `${AEAT_AST}/cuidado-descendientes-adoptados-hasta-25-edad.html` }],
    },
    {
      id: 'asturias-deduccion-escuela-0-3',
      title: 'Deducción asturiana por gastos en centros de cero a tres años',
      group: 'renta',
      level: 'asturias',
      who: 'ambos',
      amount: 'Hasta 500 € al año por hijo (1.000 € en concejos en riesgo)',
      amounts: [
        'General: 15 % del gasto, hasta 500 € por hijo menor de 3 años; renta de hasta 26.000 € en individual o 37.000 € en conjunta',
        'Concejo en riesgo de despoblamiento o en crisis demográfica: 30 %, hasta 1.000 €; renta de hasta 35.000 € en individual o 45.000 € en conjunta',
      ],
      what: 'En la renta, una parte de lo que pagáis por la escuela infantil de 0 a 3 años. Se resta lo que hayáis recibido del Principado en ayudas para el cuidado de hijos de 0 a 3 años.',
      requirements: [
        'Convivir con el menor a 31 de diciembre (en custodia compartida, los dos, si justificáis el gasto).',
        'Gasto justificado con factura u otro medio de prueba.',
        'Base imponible general y del ahorro (casillas 0435 y 0460) dentro del límite de arriba.',
        CONCEJOS,
      ],
      how: HOW('Por gastos de descendientes en centros de cero a tres años'),
      when: 'En la renta de cada año en que vaya a la escuela infantil. El año en que cumple 3, en proporción a los meses (incluido el del cumpleaños).',
      notes: [
        'Para el mismo hijo y la misma persona, no se suma a la deducción por el cuidado de descendientes de hasta 25 años: se aplica una u otra.',
        'Si hay dos con derecho, a partes iguales.',
        'La ayuda «Concilia 0-3» que recibáis se resta de esta deducción.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_AST}/gastos-descendientes-centros-cero-tres-anos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Asturias: por gastos de descendientes en centros de cero a tres años', url: `${AEAT_AST}/gastos-descendientes-centros-cero-tres-anos.html` }],
    },
    {
      id: 'asturias-deduccion-segundo-hijo-concejos',
      title: 'Deducción asturiana por el segundo hijo o los siguientes en concejos en riesgo',
      group: 'renta',
      level: 'asturias',
      who: 'ambos',
      amount: '300 € por hijo, una vez',
      what: 'En la renta del año en que nace o se adopta el segundo hijo o uno posterior, el Principado descuenta 300 € por hijo si vivís en un concejo en riesgo de despoblamiento o en crisis demográfica.',
      requirements: [
        'Convivir con el menor a 31 de diciembre.',
        'Tener ese año la residencia habitual en un concejo en riesgo de despoblamiento o en crisis demográfica (solo se mira ese año, aunque luego no se mantenga).',
        'Que sea el segundo hijo o uno posterior.',
        'Base imponible general y del ahorro (casillas 0435 y 0460) de hasta 35.000 € en individual o 45.000 € en conjunta.',
        CONCEJOS,
      ],
      how: HOW('Por nacimiento o adopción de segundo y sucesivos hijos en concejos en riesgo de despoblamiento o crisis demográfica'),
      when: 'En la declaración del año en que nace o se adopta.',
      notes: ['Si hay dos con derecho, a partes iguales, también si uno supera el límite de renta.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_AST}/nacimiento-adopcion-segundo-sucesivos-hijos-demografica.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Asturias: por nacimiento o adopción de segundo y sucesivos hijos en concejos en riesgo', url: `${AEAT_AST}/nacimiento-adopcion-segundo-sucesivos-hijos-demografica.html` }],
    },
    {
      id: 'asturias-deduccion-partos-multiples',
      title: 'Deducción asturiana por parto múltiple o dos adopciones en la misma fecha',
      group: 'renta',
      level: 'asturias',
      who: 'ambos',
      amount: '1.000 € por hijo, una vez',
      what: 'En la renta del año en que nacen o se adoptan a la vez dos o más hijos, el Principado descuenta 1.000 € por cada uno. Con declaraciones individuales, a partes iguales.',
      requirements: [
        'Convivir con los menores a 31 de diciembre.',
        'Parto múltiple, o dos o más adopciones constituidas en la misma fecha (cuenta el año de la inscripción en el Registro Civil español, o el de la resolución si no hay que inscribir).',
        'No tiene límite de renta.',
      ],
      how: HOW('Por partos múltiples o por dos o más adopciones constituidas en la misma fecha'),
      when: 'En la declaración del año en que nacen o se adoptan.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_AST}/partos-multiples-dos-adopciones-constituidas-fecha.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Asturias: por partos múltiples o por dos o más adopciones constituidas en la misma fecha', url: `${AEAT_AST}/partos-multiples-dos-adopciones-constituidas-fecha.html` }],
    },
    {
      id: 'asturias-deduccion-familia-numerosa',
      title: 'Deducción asturiana para familias numerosas',
      group: 'renta',
      level: 'asturias',
      who: 'ambos',
      amount: '1.000 € o 2.000 € al año',
      amounts: ['Categoría general: 1.000 €', 'Categoría especial: 2.000 €', 'Un ascendiente o dos con dos hijos, equiparados a la general: 1.000 €'],
      what: 'En la renta, el Principado descuenta una cantidad fija a quien tiene el título de familia numerosa. Si hay dos con derecho y declaráis por separado, a partes iguales.',
      requirements: [
        'Tener el título de familia numerosa a 31 de diciembre y convivir con el resto de la familia.',
        'Solo para las familias equiparadas a la general (uno o dos ascendientes con dos hijos): base imponible de hasta 35.000 € en individual o 45.000 € en conjunta. Con título general o especial no hay límite de renta.',
      ],
      how: HOW('Para familias numerosas'),
      when: 'En la renta de cada año.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_AST}/familias-numerosas.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Asturias: para familias numerosas', url: `${AEAT_AST}/familias-numerosas.html` }],
    },
    {
      id: 'asturias-deduccion-monoparental',
      title: 'Deducción asturiana para familias monoparentales',
      group: 'renta',
      level: 'asturias',
      who: 'familia',
      amount: '500 € al año',
      what: 'Para quien vive solo con sus hijos, 500 € al año en la renta. No hace falta el título autonómico de familia monoparental: Hacienda usa su propia definición.',
      requirements: [
        'Tener hijos a cargo (menores que conviven con vosotros, o mayores con discapacidad; también tutela y acogimiento) y no convivir con ninguna otra persona ajena a ellos, salvo ascendientes que den derecho al mínimo por ascendientes.',
        'Mantener esa situación al menos 183 días del año.',
        'Base imponible general y del ahorro (casillas 0435 y 0460), más las anualidades por alimentos exentas, de hasta 45.000 €.',
        'Rentas de cada hijo, sin contar las exentas, de hasta 8.000 €.',
      ],
      how: HOW('Para familias monoparentales'),
      when: 'En la renta de cada año.',
      notes: ['No se aplica con custodia compartida.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_AST}/familias-monoparentales.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Asturias: para familias monoparentales', url: `${AEAT_AST}/familias-monoparentales.html` }],
    },
    {
      id: 'asturias-deduccion-adopcion-internacional',
      title: 'Deducción asturiana por adopción internacional',
      group: 'renta',
      level: 'asturias',
      who: 'ambos',
      amount: '1.500 € por hijo, una vez',
      what: 'En la renta del año en que se inscribe en el Registro Civil español una adopción internacional, el Principado descuenta 1.500 € por hijo adoptado. Con declaraciones individuales, a partes iguales.',
      requirements: ['Ser quien adopta y convivir con el menor.', 'Adopción internacional según la Ley 54/2007.', 'No tiene límite de renta.'],
      how: HOW('Por adopción internacional de menores'),
      when: 'En la declaración del año de la inscripción en el Registro Civil español.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_AST}/adopcion-internacional-menores.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Asturias: por adopción internacional de menores', url: `${AEAT_AST}/adopcion-internacional-menores.html` }],
    },
    {
      id: 'asturias-minimo-descendientes',
      title: 'Mínimo por descendiente, tramo asturiano',
      group: 'renta',
      level: 'asturias',
      who: 'ambos',
      amount: 'Menos impuestos cada año',
      amounts: [
        'Primer hijo: 2.640 € (en el tramo estatal, 2.400 €)',
        'Segundo: 2.970 € (2.700 €)',
        'Tercero: 4.400 € (4.000 €)',
        'Cuarto y siguientes: 4.950 € (4.500 €)',
        'Por cada menor de 3 años: 3.080 € más (2.800 €)',
      ],
      what: 'No es dinero que se cobre: en la parte asturiana del IRPF, una parte de vuestros ingresos no paga impuestos por cada hijo. Desde 2025 Asturias tiene sus propios importes, más altos que los estatales.',
      requirements: ['Los mismos que el mínimo por descendiente del Estado: esta es su parte asturiana.'],
      how: ['Renta Web lo aplica cuando el bebé figura en los datos familiares de la declaración: comprobad que aparece.'],
      when: 'En cada declaración de la renta, empezando por la del año en que nace.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: CUADRO_MINIMOS,
      sources: [{ title: 'Agencia Tributaria · Manual de Renta 2025: cuadro comparativo de mínimos personales y familiares', url: CUADRO_MINIMOS }],
    },
    {
      id: 'asturias-concilia-0-3',
      title: 'Ayuda «Concilia 0-3» (sin plaza en escuela infantil pública)',
      group: 'salud',
      level: 'asturias',
      who: 'familia',
      amount: 'Hasta 1.500 € por hijo',
      what: 'Una ayuda del Principado para familias que pidieron plaza en una escuela infantil pública de 0 a 3 años y no la consiguieron, para pagar el cuidado de otra manera.',
      requirements: [
        'Domicilio fiscal en Asturias y convivir con el hijo o el menor acogido.',
        'Haber pedido plaza en una escuela infantil de primer ciclo de la red pública para el curso y no haberla obtenido (o vivir en un concejo sin ese servicio, según la ficha).',
        'Ingresos fiscales anuales de los progenitores o acogedores de hasta 45.000 €.',
        'Gastos de cuidado iguales o mayores que la ayuda, o pérdida de ingresos por reducción de jornada o excedencia.',
      ],
      how: ['En miPrincipado (ficha AYUD0450T01), en el Registro Electrónico con Cl@ve, o en persona.'],
      documents: ['Solicitud firmada (por los dos progenitores, si procede)', 'Ficha de acreedores', 'Libro de familia', 'Certificado de acogimiento, si es el caso', 'Justificante de la plaza solicitada y no obtenida'],
      when: 'Cada curso, con su convocatoria. La del curso 2026-27 se pidió del 8 de agosto al 15 de septiembre de 2026. La del 2027-28, sin publicar.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: ['Lo que recibáis se resta de la deducción por gastos en centros de cero a tres años.', 'Extracto de la Resolución de 29 de julio de 2026 (BOPA n.º 152, de 07-08-2026).'],
      applyUrl: CONCILIA_FICHA,
      applyLabel: 'Ir a miPrincipado',
      infoUrl: CONCILIA_FICHA,
      sources: [
        { title: 'Principado de Asturias · Ayuda Concilia 0-3 (ficha AYUD0450T01)', url: CONCILIA_FICHA },
        { title: 'BOPA · Extracto de la convocatoria del curso 2026-2027', url: CONCILIA_BOPA },
      ],
    },
    {
      id: 'asturias-escuelines',
      title: 'Escuelines y Escolías: escuela infantil de la red del Principado (0 a 3 años)',
      group: 'salud',
      level: 'asturias',
      who: 'familia',
      amount: 'Gratuita, según el Gobierno del Principado',
      what: 'La red autonómica de escuelas de 0 a 3 años del Principado, que el Gobierno describe como pública y gratuita. A 15 de mayo de 2026 tenía 65 centros de 36 ayuntamientos; quedaban por integrarse 11 concejos, entre ellos Gijón, Oviedo y Langreo.',
      requirements: [
        'Tener de 0 a 3 años y pedir plaza en el plazo de admisión de cada curso.',
        'Las escuelas municipales que aún no están en la red siguen el proceso de su ayuntamiento.',
      ],
      how: [
        'La solicitud, en el plazo de admisión de cada año, en el centro o en el registro dirigida a la Consejería de Educación.',
        'Si la escuela aún no funcionaba, a su centro educativo de referencia.',
      ],
      when: 'Cada año, en primavera. La del curso 2026-27: solicitudes del 14 al 24 de abril de 2026, listas provisionales el 27 de mayo, definitivas el 10 de junio y matrícula del 25 de junio al 3 de julio en el propio centro. La del 2027-28 se abrirá en la primavera de 2027, sin fechas publicadas.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      applyUrl: ESCUELINES_ADMISION,
      applyLabel: 'Ver la admisión',
      infoUrl: ESCUELINES_RED,
      sources: [
        { title: 'Principado de Asturias · La red autonómica, pública y gratuita de Les Escuelines/As Escolías incorpora otros 18 centros municipales (15-05-2026)', url: ESCUELINES_RED },
        { title: 'Principado de Asturias · Calendario de admisión en la red de Les Escuelines/As Escolías (20-03-2026)', url: ESCUELINES_ADMISION },
      ],
    },
    {
      id: 'asturias-familia-numerosa',
      title: 'Título de familia numerosa (Asturias)',
      group: 'casos',
      level: 'asturias',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título (y los carnés individuales) que acredita que sois familia numerosa. En Asturias lo reconoce la Consejería de Derechos Sociales y Bienestar. Es gratuito.',
      requirements: ['Los de la Ley 40/2003: uno o dos ascendientes con tres o más hijos, o supuestos equiparados. Categorías general y especial; cada hijo con discapacidad cuenta doble.'],
      how: ['En la sede del Principado, buscando el trámite CERT0009T01, «Reconocimiento de la condición de familia numerosa» (expedición inicial o renovación).'],
      when: 'Cuando lo necesitéis. Resuelven en un mes desde que entra en el registro.',
      applyUrl: 'https://sede.asturias.es',
      applyLabel: 'Ir a la sede del Principado',
      infoUrl: FAMILIA_NUMEROSA,
      sources: [{ title: 'Principado de Asturias · Socialasturias, Servicio de reconocimiento y orientación a familias numerosas', url: FAMILIA_NUMEROSA }],
    },
    {
      id: 'asturias-familia-monoparental',
      title: 'Reconocimiento de familia monoparental (Asturias)',
      group: 'casos',
      level: 'asturias',
      who: 'familia',
      amount: 'Reconocimiento, sin cuantía',
      what: 'El reconocimiento de la condición de familia monoparental que da el Principado a una persona progenitora y a sus hijos.',
      requirements: [
        'Una persona progenitora y quienes, por filiación, adopción, tutela, acogimiento permanente o guarda con fines de adopción, cumplan los requisitos: solteros, menores de 21 años (25 si estudian o tienen una discapacidad de más del 33 %), que convivan y dependan económicamente.',
        'Hay supuestos equiparados: viudedad, patria potestad o custodia exclusiva aunque haya pensión de alimentos, violencia de género, progenitor en prisión un año o más, etc. Y una categoría especial.',
      ],
      how: ['En la sede del Principado, trámite CERT0066T01. Contacto: monoparentales@asturias.org.'],
      when: 'Cuando lo necesitéis. El Principado tiene seis meses para resolver.',
      notes: ['Decreto 19/2023, de 10 de marzo (BOPA n.º 55, de 21-03-2023).'],
      infoUrl: FAMILIA_MONOPARENTAL,
      sources: [{ title: 'Principado de Asturias · Socialasturias, Familia monoparental', url: FAMILIA_MONOPARENTAL }],
    },
  ],
  notes: [
    {
      title: 'Una deducción u otra por hijo de 0 a 3 años',
      text: 'Para el mismo hijo, la deducción por el cuidado de descendientes y la de gastos en escuelas de 0 a 3 años no se suman: se aplica una u otra. Y lo que recibáis de la ayuda «Concilia 0-3» se resta de la segunda.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (SESPA)',
      when: 'Tras el alta en la Seguridad Social: hace falta que el INSS tenga reconocida la condición de asegurado o beneficiario (los mutualistas de MUFACE, MUGEJU o ISFAS que elijan la sanidad pública, también).',
      where: 'En el centro de salud que corresponde a vuestro domicilio según el Mapa Sanitario. Lo tramita la Gerencia del Área de Salud.',
      documents: ['Libro de familia o certificado literal de nacimiento del bebé', 'Documento de identidad de los padres'],
      notes: 'Hay que residir en un concejo de Asturias. Las tarjetas emitidas después de marzo de 2012 no caducan. La página oficial no explica cómo se asigna el pediatra: preguntadlo en el centro de salud.',
      url: TARJETA,
      source: 'SESPA · Obtención de la Tarjeta Sanitaria Individual (editada el 20-10-2026)',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, entre las 48 y las 72 horas de vida, en todas las maternidades públicas y privadas y antes del alta; es gratuita y voluntaria. El cribado auditivo (PADAI): primera prueba (otoemisiones acústicas) antes del alta; si no la pasa, una segunda a los 15 días; el cribado completo, antes del mes de vida.',
      where: 'En la maternidad. La muestra del talón se analiza en el laboratorio del Hospital Universitario Central de Asturias (HUCA). Si el cribado auditivo sigue alterado, va a la Unidad de Hipoacusia Infantil del HUCA.',
      notes: 'Si el resultado del talón es negativo, llega una carta a casa; si es positivo, se pide una nueva muestra y, si se confirma, la unidad clínica llama a la familia. Con el cribado auditivo, las familias reciben un díptico.',
      deadlineDays: 3,
      url: TALON,
      source: 'SESPA · Prueba del talón (editada el 1-10-2026) y Programa de Atención al Déficit Auditivo Infantil',
    },
  },
  healthService: { title: 'SESPA · Obtención de la Tarjeta Sanitaria Individual', url: TARJETA },
}
