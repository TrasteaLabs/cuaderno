import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Aragón: `docs/investigacion/ayudas-comunidades/aragon.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025
 * de la Agencia Tributaria; la ayuda de partos y adopciones múltiples, del BOA y de la ficha del trámite; los
 * trámites de salud y los títulos, del portal del Gobierno de Aragón y de SaludInforma. Aragón no tiene mínimo por
 * descendientes propio: vale el del Estado.
 *
 * Fuera: la gratuidad del curso de 2 a 3 años (solo anuncios de 2025 condicionados al presupuesto; sin orden ni
 * trámite) y las deducciones de 1.000, 1.500 y 2.500 € para 2027 (solo prensa); la visita de la matrona tras el parto
 * (las páginas oficiales no la mencionan) y el número de enfermedades de la prueba del talón que dio la prensa.
 * Las Casas de Infancia son una ayuda a ayuntamientos, no a familias.
 */

const AEAT_ARA = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-aragon'
const SALUD_BIENESTAR = 'https://www.aragon.es/momentos-vitales/tener-un-hijo-o-hija/salud-y-bienestar'
const TARJETA = 'https://www.aragon.es/tramitador/-/tramite/solicitud-tarjeta-sanitaria-emision-inicial-sucesiva'
const TALON = 'https://www.saludinforma.es/portalsi/temas-salud/programas-cribado/neonatal-endocrino-metabolico'
const PARTOS_MULTIPLES = 'https://www.aragon.es/tramitador/-/tramite/solicitud-ayudas-partos-adopciones-multiples-1/convocatoria-2026'
const BOA_PARTOS =
  'https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VERDOC&BASE=BOLE&PIECE=BOLE&DOCR=1&SEC=BUSQUEDA_AVANZADA&RNG=10&SORT=-PUBL&SEPARADOR=&&TITU-C=DBF/1355/2026'
const FAMILIA_NUMEROSA = 'https://www.aragon.es/tramitador/-/tramite/primera-emision-titulo-familia-numerosa/tramitacion'
const FAMILIA_MONOPARENTAL = 'https://www.aragon.es/tramitador/-/tramite/titulo-familia-monoparental'

const HOW = (name: string) => [`En Renta Web, en las deducciones autonómicas de Aragón, «${name}».`]
const RURAL =
  'Si vivís en un asentamiento rural de alto riesgo de despoblación (rangos VIII y IX) o de riesgo extremo (rango X), con índice de desarrollo territorial inferior a 100, y seguís allí el año de la deducción y los cuatro siguientes, valen otras cifras (régimen de fiscalidad diferenciada). No se suman a las generales. Los listados de asentamientos están en la página de la Agencia Tributaria.'

export const ARAGON: TerritoryContent = {
  level: 'aragon',
  authority: 'Gobierno de Aragón',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'aragon-deduccion-tercer-hijo',
      title: 'Deducción aragonesa por el tercer hijo o los siguientes',
      group: 'renta',
      level: 'aragon',
      who: 'ambos',
      amount: '500 € o 600 € el año en que nace',
      amounts: [
        'Tercer hijo y siguientes: 500 €',
        'Con renta baja (límite abajo): 600 €',
        'Asentamiento rural en riesgo: 600 €, o 720 € con renta baja',
      ],
      what: 'En la renta del año en que nace o se adopta un tercer hijo o posterior, Aragón descuenta una cantidad por hijo. Si vivís con él y los dos tenéis derecho, se reparte a partes iguales.',
      requirements: [
        'Convivir con el hijo a 31 de diciembre, y que sea el tercero o posterior.',
        'Para el importe alto: base imponible general y del ahorro (casillas 0435 y 0460), menos el mínimo del contribuyente y por descendientes (casillas 0511 y 0513), de hasta 21.000 € en individual o 35.000 € en conjunta.',
      ],
      how: HOW('Por nacimiento o adopción del tercer hijo o sucesivos'),
      when: 'Solo en la declaración del año en que nace o se adopta.',
      notes: ['Se puede sumar a la de hijo con discapacidad y a la de adopción internacional.', RURAL],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_ARA}/nacimiento-adopcion-tercer-hijo-sucesivos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Aragón: por nacimiento o adopción del tercer hijo o sucesivos', url: `${AEAT_ARA}/nacimiento-adopcion-tercer-hijo-sucesivos.html` }],
    },
    {
      id: 'aragon-deduccion-primer-segundo-hijo-pueblo',
      title: 'Deducción aragonesa por el primer o segundo hijo en un pueblo de menos de 10.000 habitantes',
      group: 'renta',
      level: 'aragon',
      who: 'ambos',
      amount: 'De 100 € a 300 €, una vez',
      amounts: [
        'Primer hijo: 100 €; con renta baja, 200 €',
        'Segundo hijo: 150 €; con renta baja, 300 €',
        'Municipio: de menos de 10.000 habitantes de derecho',
      ],
      what: 'En la renta del año en que nace o se adopta el primer o el segundo hijo, Aragón descuenta una cantidad si vivíais en un municipio aragonés de menos de 10.000 habitantes.',
      requirements: [
        'Convivir con el hijo.',
        'Haber vivido el año del nacimiento y el anterior en un municipio aragonés de menos de 10.000 habitantes de derecho (la lista está en la página de la Agencia Tributaria).',
        'Para el importe alto: base imponible general y del ahorro (casillas 0435 y 0460) de hasta 23.000 € en individual o 35.000 € en conjunta.',
      ],
      how: HOW('Por nacimiento o adopción del primer y/o segundo hijo en poblaciones de menos de 10.000 habitantes'),
      when: 'Solo en la declaración del año en que nace o se adopta.',
      notes: ['Si hay dos con derecho, a partes iguales.', 'Para el mismo hijo no se suma a la de hijo con discapacidad: se elige la más favorable (en conjunta, solo una).'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_ARA}/nacimiento-adopcion-primer-segundo-hijo-10_000.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Aragón: por nacimiento o adopción del primer y/o segundo hijo en poblaciones de menos de 10.000 habitantes', url: `${AEAT_ARA}/nacimiento-adopcion-primer-segundo-hijo-10_000.html` }],
    },
    {
      id: 'aragon-deduccion-nacimiento-discapacidad',
      title: 'Deducción aragonesa por nacimiento o adopción de un hijo con discapacidad',
      group: 'renta',
      level: 'aragon',
      who: 'ambos',
      amount: '200 € el año en que nace',
      amounts: ['Por hijo con discapacidad del 33 % o más: 200 €', 'Asentamiento rural en riesgo: 240 €'],
      what: 'En la renta del año en que nace o se adopta un hijo con una discapacidad reconocida del 33 % o más, Aragón descuenta una cantidad por hijo. Si hay dos con derecho, a partes iguales.',
      requirements: ['Convivir con el hijo.', 'Grado de discapacidad del 33 % o más, reconocido por el órgano de servicios sociales de Aragón a 31 de diciembre.', 'No tiene límite de renta.'],
      how: HOW('Por nacimiento o adopción de un hijo con discapacidad igual o superior al 33 %'),
      when: 'Solo en la declaración del año en que nace o se adopta.',
      notes: ['Se puede sumar a la del tercer hijo y a la de adopción internacional. Para el mismo hijo, no con la del primer o segundo hijo en un pueblo de menos de 10.000 habitantes.', RURAL],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_ARA}/nacimiento-adopcion-atencion-grado-discapacidad-alguno.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Aragón: por nacimiento o adopción de un hijo con discapacidad igual o superior al 33 %', url: `${AEAT_ARA}/nacimiento-adopcion-atencion-grado-discapacidad-alguno.html` }],
    },
    {
      id: 'aragon-deduccion-adopcion-internacional',
      title: 'Deducción aragonesa por adopción internacional',
      group: 'renta',
      level: 'aragon',
      who: 'ambos',
      amount: '600 € por hijo, una vez',
      amounts: ['Por hijo adoptado: 600 €', 'Asentamiento rural en riesgo: 720 €'],
      what: 'En la renta del año de la resolución judicial que constituye la adopción, Aragón descuenta una cantidad por hijo adoptado en otro país. Si el hijo vive con los dos, a partes iguales.',
      requirements: ['Ser quien adopta y convivir con el hijo.', 'No tiene límite de renta.'],
      how: HOW('Por adopción internacional de niños'),
      when: 'Solo en la declaración del año de la resolución judicial constitutiva.',
      notes: ['Se puede sumar a la del tercer hijo, a la de hijo con discapacidad y a la del primer o segundo hijo en un pueblo de menos de 10.000 habitantes.', RURAL],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_ARA}/adopcion-internacional-ninos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Aragón: por adopción internacional de niños', url: `${AEAT_ARA}/adopcion-internacional-ninos.html` }],
    },
    {
      id: 'aragon-deduccion-guarderia',
      title: 'Deducción aragonesa por guardería (menores de 3 años)',
      group: 'renta',
      level: 'aragon',
      who: 'ambos',
      amount: 'Hasta 250 € al año por hijo',
      amounts: [
        '15 % de lo pagado por la custodia',
        'Máximo por hijo inscrito antes de cumplir 3 años: 250 €; el año en que cumple 3, 125 €',
        'Asentamiento rural en riesgo: máximos de 300 € y 150 €',
      ],
      what: 'En la renta, una parte de lo que pagáis por la guardería o el centro de educación infantil de menores de 3 años. La suma de los dos progenitores no puede pasar del máximo.',
      requirements: [
        'Un hijo que dé derecho al mínimo por descendientes, en una guardería o centro de educación infantil autorizado por el Departamento de Educación para menores de 3 años.',
        'Base liquidable general y del ahorro (casillas 0435 y 0460) por debajo de 35.000 € en individual o de 50.000 € en conjunta, y base liquidable del ahorro de 4.000 € como mucho.',
        'Pago con tarjeta, transferencia, cheque nominativo o ingreso en cuenta, no en efectivo.',
      ],
      how: HOW('Por gastos de guardería de hijos menores de 3 años'),
      when: 'En la renta de cada año en que vaya a la guardería.',
      notes: [
        'Si conviven con los dos, a partes iguales (la custodia compartida cuenta como convivencia). En gananciales o consorcio conyugal aragonés, el gasto se entiende pagado por los dos.',
        'Hay reglas propias si fallece un progenitor o el hijo durante el año.',
        RURAL,
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_ARA}/gastos-guarderia-hijos-menores-3-anos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Aragón: por gastos de guardería de hijos menores de 3 años', url: `${AEAT_ARA}/gastos-guarderia-hijos-menores-3-anos.html` }],
    },
    {
      id: 'aragon-ayuda-partos-multiples',
      title: 'Ayuda aragonesa por parto o adopción múltiples',
      group: 'casos',
      level: 'aragon',
      who: 'familia',
      amount: 'Hasta 1.200 € al año por hijo, o hasta 1.500 € una vez',
      amounts: [
        'Línea 1 (trillizos o más; adopción de tres o más; parto o adopción doble si uno de los dos tiene una discapacidad del 33 % o más): hasta 1.200 € al año por hijo, cada año hasta que cumple 13',
        'Según la renta per cápita de la unidad familiar: 100 % hasta 6.200 €; 85 % hasta 8.500 €; 70 % hasta 10.050 €; 55 % hasta 12.400 €; 40 % hasta 13.950 €; 25 % hasta 15.450 €. Por encima, sin ayuda',
        'Con cuatro o más menores: un 15 % más por menor',
        'Custodia compartida: hasta 600 € por menor y solicitante, con su propia tabla de renta',
        'Línea 2 (parto doble, adopción doble o acogimiento permanente o guarda con fines de adopción de dos menores): hasta 1.500 €, una vez por familia, sin mirar la renta',
      ],
      what: 'La única ayuda directa de Aragón por nacimiento: para familias con partos o adopciones múltiples. No hay una ayuda general por tener un hijo.',
      requirements: [
        'Residencia legal, empadronamiento y residencia efectiva en Aragón durante al menos los cinco años anteriores a la solicitud (novedad de 2026). Los menores, empadronados en Aragón.',
        'Convocatoria de 2026: nacimiento o adopción entre el 1 de enero y el 30 de septiembre de 2026.',
        'Estar al corriente con Hacienda, la Seguridad Social y la Comunidad Autónoma.',
        'En la línea 1, renta per cápita de la unidad familiar dentro de los tramos (bases imponibles general y del ahorro de la última renta).',
      ],
      how: [
        'En la sede electrónica del Gobierno de Aragón (procedimiento 11773), con DNI electrónico, certificado o Cl@ve.',
        'O en persona, con cita, en las oficinas de registro.',
      ],
      documents: [
        'Anexo de solicitud (el I para la línea 1, el IV para la línea 2)',
        'Libro de familia o certificado literal de nacimiento',
        'Volante de empadronamiento colectivo con el tiempo de residencia en Aragón',
        'Ficha de terceros',
        'Resolución de adopción o acogimiento, si es el caso',
        'Sentencia, si hay custodia compartida',
        'Autorización de consulta de datos del otro progenitor (anexo II o V)',
        'TIE, si sois extranjeros',
      ],
      when: 'Cada año, con su convocatoria. La de 2026 se pidió del 1 al 30 de octubre de 2026. En 2025 el plazo fue otro (del 12 de noviembre de 2025 al 2 de marzo de 2026, con dos meses desde el parto): cambia de un año a otro. La de 2027, sin publicar.',
      closed: 'Abre cada año; la de 2026, cerrada',
      notes: [
        'La línea 1 y la línea 2 no se pueden pedir a la vez. Se puede sumar a otras ayudas públicas del mismo concepto, salvo las de otras comunidades autónomas.',
        'Crédito de 2026: 491.000 €.',
        'Orden DBF/1355/2026, de 4 de septiembre (BOA de 22-09-2026); bases en la Orden DBF/1096/2026, de 10 de julio.',
      ],
      applyUrl: PARTOS_MULTIPLES,
      applyLabel: 'Ver el trámite',
      infoUrl: PARTOS_MULTIPLES,
      sources: [
        { title: 'Gobierno de Aragón · Ayudas para partos y adopciones múltiples, convocatoria 2026 (procedimiento 11773)', url: PARTOS_MULTIPLES },
        { title: 'BOA · Orden DBF/1355/2026 y su extracto', url: BOA_PARTOS },
      ],
    },
    {
      id: 'aragon-familia-numerosa',
      title: 'Título de familia numerosa (Aragón)',
      group: 'casos',
      level: 'aragon',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En Aragón lo expide la Dirección General de Familia, Infancia y Natalidad, y con él se emite de oficio el Carné Familiar.',
      requirements: ['Ser familia numerosa según la ley estatal (Ley 40/2003) y vivir en Aragón (vecindad administrativa en un municipio aragonés).'],
      how: [
        'En la sede electrónica, trámite 727 («Nueva expedición»), con DNI electrónico, certificado o Cl@ve.',
        'O en persona, con cita previa.',
      ],
      documents: ['Libro de familia o acta de nacimiento', 'Volante de empadronamiento colectivo, de menos de 3 meses', 'Anexo I de autorización de consulta de datos tributarios, y otros según el caso'],
      when: 'Cuando lo necesitéis: el plazo está siempre abierto. Responden en 3 meses; si no contestan, es que sí (silencio positivo).',
      notes: ['Ley 40/2003; Real Decreto 1621/2005; Decreto 75/2023, de 17 de mayo, del Gobierno de Aragón.'],
      applyUrl: FAMILIA_NUMEROSA,
      applyLabel: 'Ir a la sede de Aragón',
      infoUrl: FAMILIA_NUMEROSA,
      sources: [{ title: 'Gobierno de Aragón · Nueva expedición del título de familia numerosa', url: FAMILIA_NUMEROSA }],
    },
    {
      id: 'aragon-familia-monoparental',
      title: 'Título de familia monoparental (Aragón)',
      group: 'casos',
      level: 'aragon',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título aragonés de familia monoparental, para quien es la única persona progenitora (o equiparada) de sus hijos. Lo expide la Dirección General de Familia, Infancia y Natalidad.',
      requirements: [
        'Ser persona progenitora única (o asimilada), con la guarda y custodia exclusiva o con el otro progenitor fallecido.',
        'Tener el empadronamiento en Aragón al menos 12 meses seguidos antes de pedirlo.',
        'No convivir con cónyuge o pareja y ser la única sustentadora.',
        'Hijos menores de 26 años (sin límite si tienen una discapacidad del 33 % o más) que convivan con vosotros y dependan de vosotros: ingresos por debajo del IPREM.',
      ],
      how: ['En la sede electrónica, «Nueva expedición» o «Renovación o modificación de datos».'],
      when: 'Cuando lo necesitéis: el plazo está siempre abierto.',
      notes: ['Ley 9/2014, de 23 de octubre, de Apoyo a las Familias de Aragón; Orden CDS/384/2019, de 4 de abril.'],
      applyUrl: FAMILIA_MONOPARENTAL,
      applyLabel: 'Ir a la sede de Aragón',
      infoUrl: FAMILIA_MONOPARENTAL,
      sources: [{ title: 'Gobierno de Aragón · Título de familia monoparental', url: FAMILIA_MONOPARENTAL }],
    },
  ],
  notes: [
    {
      title: 'Sin cheque bebé',
      text: 'Aragón no tiene una ayuda autonómica general por nacimiento: la única ayuda directa es la de partos y adopciones múltiples. Lo demás son deducciones de la renta, y el mínimo por descendientes es el del Estado.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (Salud)',
      when: 'Tras inscribirle en el Registro Civil y darle de alta como beneficiario en la Seguridad Social. Cada persona, de cualquier edad, tiene su tarjeta.',
      where: 'En el centro de salud que os corresponde por domicilio (admisión): al emitir la tarjeta, el mismo centro asigna el pediatra. El hospital entrega el Documento de Salud Infantil de Aragón, que se lleva a cada revisión.',
      documents: ['Libro de familia o documento de parentesco'],
      notes: 'Es el trámite 697 del Gobierno de Aragón: hace falta vecindad administrativa en un municipio de Aragón y el resguardo vale como tarjeta 3 meses. El cambio de pediatra es el trámite 700.',
      url: TARJETA,
      source: 'Gobierno de Aragón · Tarjeta sanitaria (trámite 697) y Primeros trámites',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, entre las 24 y las 72 horas de vida, normalmente antes del alta y en el centro donde nace (la página «Salud y bienestar» de Aragón dice entre 48 y 72 horas). El cribado auditivo, a todos los bebés nacidos en centros sanitarios de Aragón, públicos o privados, antes del alta.',
      where: 'En la maternidad. La muestra del talón se analiza en la Unidad de Cribado Neonatal de Aragón.',
      notes: 'Si el resultado de la prueba del talón es normal, llega por carta en unas 3 semanas; si sale alterado, os llaman para repetirla o para una consulta. La página oficial no da detalle de la prueba auditiva.',
      deadlineDays: 3,
      url: TALON,
      source: 'Gobierno de Aragón · SaludInforma, programa de cribado neonatal (actualizado el 6-08-2026)',
    },
    'visita-puerperal': {
      title: 'Primera revisión del bebé en el centro de salud',
      when: 'La primera revisión es en el centro de salud durante la primera semana de vida. Las siguientes las marca el pediatra, según el calendario de vacunas.',
      where: 'Vuestro centro de salud.',
      notes: 'Las páginas oficiales de Aragón no hablan de una visita de la matrona tras el parto: preguntadlo en la maternidad al dar el alta.',
      deadlineDays: 7,
      url: SALUD_BIENESTAR,
      source: 'Gobierno de Aragón · Salud y bienestar (tener un hijo)',
    },
  },
}
