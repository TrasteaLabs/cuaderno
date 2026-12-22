import { TERRITORIES, type AidGuide, type Source, type Territory, type TerritoryContent } from './base'

/**
 * País Vasco (Euskadi): `docs/investigacion/ayudas-comunidades/pais-vasco.md`, consultado el 2026-11-30.
 *
 * Dos niveles. Del Gobierno Vasco (sin `territory`): la ayuda mensual de 0 a 4 años, el pago único por parto múltiple,
 * la línea N de excedencia o reducción de jornada, Haurreskolak y el reconocimiento de familia monoparental. De cada
 * Diputación Foral (con `territory`): las deducciones del IRPF foral y el título de familia numerosa. El IRPF es de
 * cada territorio histórico: las fichas fiscales del Estado que aquí no valen las quita su `notForal`, y estas son las
 * que las sustituyen.
 *
 * Las deducciones iguales en los tres territorios (cuidado de menores, excedencia de los hombres, reincorporación de
 * las mujeres, alquiler) van una ficha por Diputación, cada una con su fuente: no hay una fuente común, y así la
 * etiqueta de la fila dice qué Diputación la da.
 *
 * Fuera, por NO VERIFICADO: el límite de rentas del descendiente; los importes de 2026 de la deducción por
 * descendientes en Gipuzkoa y Álava (en Bizkaia sí están: NF 7/2025); el número de artículo de las deducciones de
 * cuidado en Gipuzkoa y Álava; la tributación de la ayuda de 200 €/mes; si hay deducción por guardería; la gratuidad
 * de las escuelas infantiles municipales; la ficha completa del título de familia numerosa en Bizkaia y Álava; el
 * plazo de la TIS y cómo se asigna el pediatra.
 */

const BIZKAIA_DESCENDIENTES = 'https://www.bizkaia.eus/ogasuna/guregida/fitxabisorea.asp?Idioma=ca&Tem_Codigo=7884&IdPublicoMostrar=987&IdPublicoMostrarAnterior=708'
const BIZKAIA_FAQ = 'https://www.bizkaia.eus/ogasuna/faq/faq_detalle.asp?Idioma=ca&idregistro=900005581'
const BIZKAIA_NF_2_2025 = 'https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/04/22/I-441_cas.pdf'
const BIZKAIA_NF_7_2025 = 'https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/12/30/I-1446_cas.pdf'
const GIPUZKOA_109 = 'https://www.gipuzkoa.eus/es/web/ogasuna/impuestos/modelo/109/2025/bonificaciones-reducciones-deducciones-tabla-gravamen'
const ALAVA_MANUAL = 'https://web.araba.eus/documents/d/araba/manual_renta_renta2025_es-pdf'
const ALAVA_RENTA = 'https://web.araba.eus/es/hacienda/renta/informacion'
const AYUDA_HIJOS_FAQ = 'https://www.euskadi.eus/preguntas-frecuentes-ayudas-mensuales-a-la-crianza-de-las-hijas-o-hijos/web01-a2famil/es/'
const AYUDA_HIJOS_GUIA = 'https://www.euskadi.eus/contenidos/informacion/ayudas_familias_landing/es_def/adjuntos/GUIA_FAMILIAS_CAST-WEB-30_6_26.pdf'
const AYUDA_HIJOS_SEDE = 'https://www.euskadi.eus/ayuda_subvencion/2026/ayudas-mensuales-a-familias-con-hijas-o-hijos/web01-tramite/es/'
const LINEA_N = 'https://www.euskadi.eus/ayuda_subvencion/2026/conciliacion_familiar/web01-tramite/es/'
const HAURRESKOLAK_2026 = 'https://www.euskadi.eus/gobierno-vasco/-/noticia/2026/el-gobierno-vasco-abre-lunes-13-plazo-inscripcion-haurreskolak-curso-2026-2027/'
const HAURRESKOLAK_GUREHEZKUNTZA = 'https://gurehezkuntza.euskadi.eus/es/w/haurreskolak'
const MONOPARENTAL = 'https://www.euskadi.eus/registro/reconocimiento-de-la-condicion-de-familia-monoparental/web01-tramite/es/'
const TIS = 'https://www.euskadi.eus/informacion/tarjeta-individual-sanitaria/web01-a2inform/es/'
const TALON = 'https://www.euskadi.eus/prueba-del-talon/'
const PUERPERIO = 'https://www.osakidetza.euskadi.eus/contenidos/informacion/osk_osaesk_mate_edu_divulgativ/es_def/adjuntos/Protocolos/Atencion-puerperio.pdf'
const PSI = 'https://www.euskadi.eus/contenidos/informacion/osk_trbg_planes_programas/es_def/adjuntos/Programa-de-Salud-Infantil_PSI_2-edicion-2026_.pdf'

/** Cómo se presenta la renta en cada territorio histórico. */
const RENTA: Record<Territory, string> = {
  alava: 'En la declaración de la renta de Álava.',
  bizkaia: 'En la declaración de la renta de Bizkaia (Renta web o borrador).',
  gipuzkoa: 'En la declaración de la renta de Gipuzkoa (modelo 109).',
}

/** Las tres fuentes de las deducciones de cuidado (desde 2025), cada una con el apartado que la recoge. */
const CUIDADO = (bizkaia: string, gipuzkoa: string, alava: string): Record<Territory, Source> => ({
  bizkaia: { title: `Juntas Generales de Bizkaia · Norma Foral 2/2025 (BOB n.º 75, 22/04/2025), ${bizkaia}`, url: BIZKAIA_NF_2_2025 },
  gipuzkoa: { title: `Hacienda Foral de Gipuzkoa · Modelo 109 de 2025, bonificaciones, reducciones y deducciones: ${gipuzkoa}`, url: GIPUZKOA_109 },
  alava: { title: `Diputación Foral de Álava · Manual de Renta 2025, ${alava}`, url: ALAVA_MANUAL },
})

type ForalAid = Omit<AidGuide, 'id' | 'level' | 'territory' | 'how' | 'infoUrl' | 'sources'> & { how?: string[] }

/**
 * Una deducción que está en los tres territorios: una ficha por Diputación (`<territorio>-<id>`), cada una con su
 * fuente y su forma de presentar la renta. `build` recibe el territorio para lo que cambia en alguno.
 */
function inEachTerritory(id: string, build: (t: Territory) => ForalAid, sources: Record<Territory, Source>): AidGuide[] {
  return TERRITORIES.map((t) => {
    const { how = [], ...aid } = build(t)
    return { ...aid, id: `${t}-${id}`, level: 'pais-vasco', territory: t, how: [RENTA[t], ...how], infoUrl: sources[t].url, sources: [sources[t]] }
  })
}

export const PAIS_VASCO: TerritoryContent = {
  level: 'pais-vasco',
  authority: 'Gobierno Vasco',
  territoryAuthority: { alava: 'Diputación Foral de Álava', bizkaia: 'Diputación Foral de Bizkaia', gipuzkoa: 'Diputación Foral de Gipuzkoa' },
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    // De cada Diputación: la deducción por descendientes, con importes distintos en cada territorio.
    {
      id: 'bizkaia-deduccion-descendientes',
      title: 'Deducción por descendientes (Bizkaia)',
      group: 'renta',
      level: 'pais-vasco',
      territory: 'bizkaia',
      who: 'ambos',
      amount: '682 € al año por el primero, y 394 € más hasta los 6 años',
      amounts: ['Primero: 682 €', 'Segundo: 844 €', 'Tercero: 1.421 €', 'Cuarto: 1.680 €', 'Quinto y siguientes: 2.195 €', 'Por cada menor de 6 años: 394 € más'],
      what: 'En la renta foral de Bizkaia, una cantidad fija al año por cada hijo que viva con vosotros, más otra mientras sea menor de 6 años. Son los importes desde el 1 de enero de 2026.',
      requirements: [
        'Vivir en Bizkaia y convivir con el hijo, menor de 30 años (sin límite de edad si tiene discapacidad).',
        'Si convive con los dos, se reparte a partes iguales.',
        'Se aplica entera el año del nacimiento, sin prorratear por meses.',
      ],
      when: 'En la declaración de cada año, empezando por la del año en que nace.',
      how: [RENTA.bizkaia],
      notes: [
        'En la renta de 2025 eran 668 €, 827 €, 1.393 €, 1.647 € y 2.151 €, y 386 € más por cada menor de 6 años. Ejemplo de la Hacienda Foral: un primer hijo nacido en junio de 2025, 1.054 € en conjunta o 527 € cada uno en individual.',
        'Desde 2025, quien tiene menos de 36 años puede aplicar en los cinco años siguientes lo que no pueda deducir por falta de cuota (Norma Foral 2/2025).',
      ],
      infoUrl: BIZKAIA_DESCENDIENTES,
      sources: [
        { title: 'Hacienda Foral de Bizkaia · Gure Gida, «Descendientes» (2024 y 2025)', url: BIZKAIA_DESCENDIENTES },
        { title: 'Hacienda Foral de Bizkaia · Pregunta frecuente 900005581', url: BIZKAIA_FAQ },
        { title: 'Norma Foral 7/2025 de Presupuestos de Bizkaia para 2026 (BOB n.º 248, 30/12/2025), art. 51', url: BIZKAIA_NF_7_2025 },
      ],
    },
    {
      id: 'gipuzkoa-deduccion-descendientes',
      title: 'Deducción por descendientes (Gipuzkoa)',
      group: 'renta',
      level: 'pais-vasco',
      territory: 'gipuzkoa',
      who: 'ambos',
      amount: '668 € al año por el primero, y 386 € más hasta los 6 años',
      amounts: ['Primero: 668 €', 'Segundo: 827 €', 'Tercero: 1.393 €', 'Cuarto: 1.647 €', 'Quinto y siguientes: 2.151 €', 'Por cada menor de 6 años: 386 € más'],
      what: 'En la renta foral de Gipuzkoa, una cantidad fija al año por cada hijo que viva con vosotros, más otra mientras sea menor de 6 años.',
      requirements: [
        'Vivir en Gipuzkoa y convivir con el hijo, menor de 30 años (sin límite de edad si tiene discapacidad).',
        'Si convive con los dos, se reparte a partes iguales.',
        'Cuenta la situación familiar a la fecha de devengo (normalmente, el 31 de diciembre), sin prorratear.',
      ],
      when: 'En la declaración de cada año, empezando por la del año en que nace.',
      how: [RENTA.gipuzkoa],
      notes: ['Son los importes de la renta de 2025. Comprobad al hacer la de 2026 si han cambiado.'],
      infoUrl: GIPUZKOA_109,
      sources: [{ title: 'Hacienda Foral de Gipuzkoa · Modelo 109 de 2025, bonificaciones, reducciones y deducciones (Norma Foral 3/2014, art. 79)', url: GIPUZKOA_109 }],
    },
    {
      id: 'alava-deduccion-descendientes',
      title: 'Deducción por descendientes (Álava)',
      group: 'renta',
      level: 'pais-vasco',
      territory: 'alava',
      who: 'ambos',
      amount: '734,80 € al año por el primero, y 424,60 € más hasta los 6 años',
      amounts: [
        'Primero: 734,80 €',
        'Segundo: 909,70 €',
        'Tercero: 1.532,30 €',
        'Cuarto: 1.811,70 €',
        'Quinto y siguientes: 2.366,10 €',
        'Por cada menor de 6 años: 424,60 € más',
        'Por cada uno de 6 a 15 años, en lugar de lo anterior: 68,20 € más',
        'En un municipio de Álava de menos de 4.000 habitantes (con vuestro principal centro de intereses allí): todo, un 15 % más',
      ],
      what: 'En la renta foral de Álava, una cantidad fija al año por cada hijo que viva con vosotros, más otra mientras sea menor de 6 años. En los municipios de menos de 4.000 habitantes, todo sube un 15 %.',
      requirements: [
        'Vivir en Álava y convivir con el hijo, menor de 30 años (sin límite de edad si tiene discapacidad).',
        'Si convive con los dos, se reparte a partes iguales.',
      ],
      when: 'En la declaración de cada año, empezando por la del año en que nace.',
      how: [RENTA.alava],
      notes: [
        'Son los importes de la renta de 2025. Comprobad al hacer la de 2026 si han cambiado.',
        'Quien tiene menos de 36 años puede aplicar más adelante lo que no pueda deducir (reforma de abril de 2025).',
      ],
      infoUrl: ALAVA_RENTA,
      sources: [
        { title: 'Diputación Foral de Álava · Manual de Renta 2025, apartado 12.2.1 (Norma Foral 33/2013, art. 79)', url: ALAVA_MANUAL },
        { title: 'Diputación Foral de Álava · Información de la renta', url: ALAVA_RENTA },
      ],
    },

    // De cada Diputación, igual en los tres territorios: una ficha por territorio, con su fuente.
    ...inEachTerritory(
      'deduccion-cuidado-menores',
      () => ({
        title: 'Deducción por contratar a alguien que cuide de los hijos',
        group: 'renta',
        who: 'ambos',
        amount: '250 € al año',
        what: 'Si contratáis de forma indefinida a una persona empleada de hogar para cuidar de vuestros hijos menores de 12 años, la renta foral descuenta 250 € al año. No cubre la guardería ni la escuela infantil: es solo para contratar en casa.',
        requirements: [
          'Un contrato indefinido en el Sistema Especial de Empleados de Hogar, o a través de una empresa de cuidados a domicilio.',
          'Quien contrata, de alta como titular de hogar familiar.',
          'Convivir con hijos menores de 12 años que den derecho a la deducción por descendientes.',
          'Que los dos trabajéis, por cuenta propia o ajena.',
          'El año en que empieza o acaba el contrato, tiene que durar al menos 183 días.',
        ],
        when: 'En la renta de cada año con el contrato, desde la de 2025.',
        notes: [
          'Si hay varios con derecho, se prorratea.',
          'Para el mismo menor y los mismos días, no se puede sumar a la deducción para hombres por excedencia o reducción de jornada.',
        ],
      }),
      CUIDADO('art. 83 bis', 'cuidado de menores', 'apartado 12.2.5'),
    ),
    ...inEachTerritory(
      'deduccion-excedencia-hombres',
      () => ({
        title: 'Deducción para hombres por excedencia o reducción de jornada',
        group: 'renta',
        who: 'padre',
        amount: 'Hasta 200 € por año de excedencia',
        amounts: ['Excedencia: hasta 200 € por cada año, proporcional a los días', 'Reducción de jornada: proporcional, además, al porcentaje reducido', 'Parto o adopción múltiple: hasta 300 €'],
        what: 'Para los hombres que, terminado el permiso por nacimiento, piden una excedencia o reducen su jornada para cuidar de un hijo menor de 4 años.',
        requirements: [
          'Ser hombre y haber terminado el permiso por nacimiento.',
          'Excedencia, o reducción de jornada hasta trabajar como mucho el 67 %, para cuidar de un hijo menor de 4 años.',
          'Haber estado de alta en la Seguridad Social al menos 9 de los 18 meses anteriores al nacimiento.',
        ],
        when: 'En la renta del año de la excedencia o la reducción, desde la de 2025.',
        notes: ['Para el mismo menor y los mismos días, no se puede sumar a la deducción por contratar a alguien que cuide de los hijos.'],
      }),
      CUIDADO('art. 83 quater', 'deducción 8', 'apartado 12.2.9'),
    ),
    ...inEachTerritory(
      'deduccion-reincorporacion-mujeres',
      () => ({
        title: 'Deducción para mujeres que vuelven a trabajar tras cuidar de los hijos',
        group: 'renta',
        who: 'madre',
        amount: '1.500 € por año de excedencia',
        amounts: ['Por cada año de excedencia: 1.500 €, proporcional a los días (prorrateado si fue reducción de jornada)', 'Parto o adopción múltiple: 2.250 €'],
        what: 'Para las mujeres que dejaron de trabajar, o redujeron mucho la jornada, al menos 12 meses después del permiso por nacimiento, y vuelven a trabajar antes de que pasen 12 meses desde que cumple 3 años.',
        requirements: [
          'Ser mujer y haber dejado de trabajar, o reducido la jornada hasta trabajar como mucho el 67 %, al menos 12 meses después del permiso por nacimiento.',
          'Volver al trabajo, o a una jornada de al menos el 85 %, antes de que pasen 12 meses desde que cumple 3 años. Inscribirse como demandante de empleo en Lanbide cuenta como volver.',
          'Haber estado de alta en la Seguridad Social al menos 9 de los 18 meses anteriores al nacimiento.',
        ],
        when: 'En la renta del año en que volvéis a trabajar; lo que no quepa, en los cinco siguientes.',
        notes: ['Si los dos progenitores conviven con el menor, se reparte por mitades.'],
      }),
      CUIDADO('art. 83 ter', 'deducción 9', 'apartado 12.2.10'),
    ),
    ...inEachTerritory(
      'deduccion-alquiler-familias',
      (t) => ({
        title: 'Deducción por alquiler para familias numerosas o monoparentales',
        group: 'renta',
        who: 'familia',
        amount: '35 % del alquiler, hasta 2.800 € al año',
        what: 'No hay una deducción propia por ser familia numerosa o monoparental: lo que cambia es la del alquiler de la vivienda habitual, que pasa del 20 % (hasta 1.600 €) al 35 % (hasta 2.800 € al año).',
        requirements: ['Tener el título de familia numerosa, o ser una familia de un solo progenitor.', 'Pagar el alquiler de vuestra vivienda habitual.'],
        when: 'En la renta de cada año con alquiler.',
        notes: t === 'bizkaia' ? undefined : ['Para estas familias también sube la deducción por compra de vivienda.'],
      }),
      {
        bizkaia: { title: 'Juntas Generales de Bizkaia · Norma Foral 2/2025 (BOB n.º 75, 22/04/2025), art. 86', url: BIZKAIA_NF_2_2025 },
        gipuzkoa: { title: 'Hacienda Foral de Gipuzkoa · Modelo 109 de 2025, bonificaciones, reducciones y deducciones: deducciones 11 y 12', url: GIPUZKOA_109 },
        alava: { title: 'Diputación Foral de Álava · Manual de Renta 2025', url: ALAVA_MANUAL },
      },
    ),

    // De cada Diputación: el título de familia numerosa (Ley 40/2003). Cada una con lo que publica.
    {
      id: 'gipuzkoa-familia-numerosa',
      title: 'Título de familia numerosa (Gipuzkoa)',
      group: 'casos',
      level: 'pais-vasco',
      territory: 'gipuzkoa',
      who: 'familia',
      amount: 'Gratis',
      what: 'El título que acredita que sois familia numerosa. En Gipuzkoa lo expide el Departamento de Cuidados y Políticas Sociales de la Diputación.',
      requirements: ['Ser familia numerosa según la ley estatal (Ley 40/2003) y vivir en Gipuzkoa.'],
      how: [
        'Por internet, con certificado o B@KQ.',
        'O en persona: en Txara 2 (Donostia), en la Oficina Central de Atención Ciudadana o en los servicios sociales de vuestro ayuntamiento.',
      ],
      documents: ['Libro de familia', 'DNI de los mayores de 14 años', 'Si es el caso: registro de parejas de hecho, sentencia y convenio, o acuerdo de custodia compartida'],
      when: 'Cuando lo necesitéis. Resuelven en 3 meses como mucho (si no contestan, es que no) y lo notifican por correo postal.',
      applyUrl: 'https://egoitza.gipuzkoa.eus/es/listado-tramites/-/tramiteak/xehetasuna/1510',
      applyLabel: 'Ir al trámite',
      infoUrl: 'https://egoitza.gipuzkoa.eus/es/listado-tramites/-/tramiteak/xehetasuna/1510',
      sources: [{ title: 'Diputación Foral de Gipuzkoa · Sede electrónica, título de familia numerosa', url: 'https://egoitza.gipuzkoa.eus/es/listado-tramites/-/tramiteak/xehetasuna/1510' }],
    },
    {
      id: 'bizkaia-familia-numerosa',
      title: 'Título de familia numerosa (Bizkaia)',
      group: 'casos',
      level: 'pais-vasco',
      territory: 'bizkaia',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En Bizkaia lo expide la Diputación Foral, con cita previa.',
      requirements: ['Ser familia numerosa según la ley estatal (Ley 40/2003) y vivir en Bizkaia.'],
      how: [
        'Pedid cita previa en la Diputación Foral de Bizkaia (trámite «Título de familia numerosa»).',
        'La primera entrega del título y la renovación se hacen en el momento en Durango, Gernika, Bermeo, Balmaseda, Mungia, Igorre y Markina. En Bilbao solo se recoge la solicitud.',
      ],
      when: 'Cuando lo necesitéis.',
      notes: ['Los documentos están en la ficha a la que enlaza la cita previa.'],
      applyUrl: 'https://www.bizkaia.eus/es/cita-previa/-/cita-previa/atencion-telefonica',
      applyLabel: 'Pedir cita previa',
      infoUrl: 'https://www.bizkaia.eus/es/formulario-de-contacto/ficha?idPregunta=43&idioma=EU',
      sources: [
        { title: 'Diputación Foral de Bizkaia · Cita previa', url: 'https://www.bizkaia.eus/es/cita-previa/-/cita-previa/atencion-telefonica' },
        { title: 'Diputación Foral de Bizkaia · Documentación del título de familia numerosa', url: 'https://www.bizkaia.eus/es/formulario-de-contacto/ficha?idPregunta=43&idioma=EU' },
      ],
    },
    {
      id: 'alava-familia-numerosa',
      title: 'Título de familia numerosa (Álava)',
      group: 'casos',
      level: 'pais-vasco',
      territory: 'alava',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En Álava lo tramita el Instituto Foral de Bienestar Social (IFBS), con cita previa.',
      requirements: ['Ser familia numerosa según la ley estatal (Ley 40/2003) y vivir en Álava.'],
      how: ['Pedid cita previa en el IFBS: «Solicitud de título de familia numerosa» o «Renovación de título de familia numerosa».', 'Si necesitáis ayuda, en el 945 15 10 15.'],
      when: 'Cuando lo necesitéis.',
      applyUrl: 'https://hitzordua.araba.eus/es/',
      applyLabel: 'Pedir cita previa',
      infoUrl: 'https://web.araba.eus/es/servicios-sociales/cita-previa',
      sources: [{ title: 'Diputación Foral de Álava · Servicios sociales, cita previa', url: 'https://web.araba.eus/es/servicios-sociales/cita-previa' }],
    },

    // Del Gobierno Vasco, para todo Euskadi.
    {
      id: 'pais-vasco-ayuda-hijos',
      title: 'Ayuda mensual por cada hijo o hija (0 a 4 años)',
      group: 'mes',
      level: 'pais-vasco',
      who: 'familia',
      amount: '200 € al mes hasta los 4 años',
      amounts: [
        'Por cada hijo: 200 € al mes, desde el mes del nacimiento hasta el mes anterior a cumplir 4 años (48 mensualidades)',
        'Con una discapacidad de al menos el 33 % o dependencia: el doble',
        'De 4 a 7 años: 100 € al mes, solo para el tercer hijo y siguientes y para las familias monoparentales inscritas en el censo del Gobierno Vasco',
      ],
      what: 'El Gobierno Vasco paga 200 € al mes por cada hijo hasta que cumple 4 años, sin límite de renta. Se pide una vez y no se renueva cada año.',
      requirements: [
        'La pide la madre o el padre que tiene la guarda y custodia.',
        'Vivir y estar empadronado en un municipio de Euskadi al pedirla, y haber vivido en Euskadi el año anterior completo o 5 años seguidos dentro de los últimos 10.',
        'Estar empadronado en el mismo domicilio que el bebé (se admite un solo periodo de 30 días sin empadronamiento común; 60 en caso de violencia de género).',
        'Sin límite de renta.',
        'En custodia compartida, los progenitores firman un acuerdo sobre quién la pide.',
      ],
      how: [
        'En la sede electrónica del Gobierno Vasco, con identificación electrónica.',
        'O en persona: en Zuzenean, en un registro público, en Correos o en el ayuntamiento.',
        'Una solicitud por hijo (en un parto múltiple, una para todos). Teléfono: 012 o 945 01 80 00.',
      ],
      documents: ['Declaración responsable (con la de incompatibilidades)', 'Autorización para consultar el padrón', 'En custodia compartida: la sentencia y el acuerdo firmado'],
      when: 'En los 3 meses siguientes al nacimiento, para cobrarla desde el nacimiento (más, si estuvo 10 días o más en el hospital). Pedida más tarde, se cobra desde el mes de la solicitud.',
      // 3 meses: 89 días es el plazo más corto que pueden ser (con febrero), para que el aviso nunca llegue tarde.
      deadlineDays: 89,
      lateOk: true,
      notes: [
        'Primero se cobra de una vez lo acumulado y después cada mes; solo meses completos.',
        'No se puede sumar a otra ayuda de otro país o de una administración extranjera con el mismo fin. Cuenta como ingreso para la RGI.',
        'Quien ya cobraba la antigua ayuda de 0 a 3 años: la ampliación hasta los 4 no es automática. Pedida hasta el 31 de diciembre de 2026, se reconoce desde el 1 de enero de 2026.',
        'Decreto 87/2026, en vigor desde el 2 de julio de 2026.',
      ],
      applyUrl: AYUDA_HIJOS_SEDE,
      applyLabel: 'Ir a la sede del Gobierno Vasco',
      infoUrl: AYUDA_HIJOS_FAQ,
      sources: [
        { title: 'Gobierno Vasco · Preguntas frecuentes de las ayudas mensuales a familias', url: AYUDA_HIJOS_FAQ },
        { title: 'Gobierno Vasco · Guía rápida «Ampliación de las ayudas a las familias» (junio de 2026)', url: AYUDA_HIJOS_GUIA },
      ],
    },
    {
      id: 'pais-vasco-parto-multiple',
      title: 'Pago único por parto o adopción múltiple',
      group: 'casos',
      level: 'pais-vasco',
      who: 'familia',
      amount: '2.000 € por cada hijo más, hasta el doble según la renta',
      amounts: [
        'Parto o adopción múltiple: 2.000 € × (número de hijos − 1) × factor',
        'Adopción internacional: 2.000 € + 1.500 € por cada hijo más, × factor',
        'Factor según la renta familiar estandarizada: menos de 20.000 €, 2; de 20.000 a 30.000 €, 1,5; más de 30.000 €, 1',
      ],
      what: 'Un pago de una vez del Gobierno Vasco en los partos y adopciones múltiples y en las adopciones internacionales, mayor cuanto menor es la renta de la familia.',
      requirements: ['Los mismos que la ayuda mensual por cada hijo.'],
      how: ['Dentro de la misma solicitud de la ayuda mensual, en la sede electrónica del Gobierno Vasco.'],
      when: 'En los 3 meses siguientes al nacimiento, como la ayuda mensual.',
      deadlineDays: 89,
      notes: ['Decreto 87/2026.'],
      applyUrl: AYUDA_HIJOS_SEDE,
      applyLabel: 'Ir a la sede del Gobierno Vasco',
      infoUrl: AYUDA_HIJOS_FAQ,
      sources: [{ title: 'Gobierno Vasco · Preguntas frecuentes de las ayudas mensuales a familias', url: AYUDA_HIJOS_FAQ }],
    },
    {
      id: 'pais-vasco-conciliacion-linea-n',
      title: 'Ayuda por excedencia o reducción de jornada (línea N)',
      group: 'trabajo',
      level: 'pais-vasco',
      who: 'ambos',
      amount: 'De 2.000 € a 3.850 € al año',
      amounts: [
        'Excedencia: 3.850 € (renta familiar estandarizada de hasta 20.000 €) o 3.236 € (más de 20.000 €)',
        'Reducción del 33 al 39,9 %: 2.420 € o 2.000 €',
        'Reducción del 40 al 44,9 %: 2.750 € o 2.354 €',
        'Reducción del 45 % o más: 3.080 € o 2.590 €',
        'Un 30 % más (no acumulable) para familias monoparentales o numerosas, con dependencia de grado II o III o discapacidad del 50 % o más, o víctimas de violencia de género o sexual',
      ],
      what: 'El Gobierno Vasco paga a quien trabaja por cuenta ajena y coge una excedencia por un hijo menor de 3 años o reduce su jornada al menos un 33 % por un hijo menor de 12. Las cifras son por un año entero a jornada completa; se cobra en proporción a los días y al contrato.',
      requirements: [
        'Trabajar por cuenta ajena o ser socio trabajador de una cooperativa.',
        'Excedencia por un hijo menor de 3 años, o reducción de jornada de al menos el 33 % por un hijo menor de 12 (18 si tiene una discapacidad del 33 % o más).',
        'Tener su guarda y estar empadronado con él; estar empadronado en Euskadi al pedirla y el año anterior completo (o 5 años seguidos en los últimos 10).',
        'Sin límite de renta: la cuantía depende de la renta familiar estandarizada.',
        'Los dos a la vez, solo en reducción de jornada.',
      ],
      how: [
        'En la sede electrónica del Gobierno Vasco. O en papel: imprimid el formulario y llevadlo a una oficina de atención ciudadana o a un registro.',
        'Para cobrar hay que darse de alta como «tercero».',
        'Teléfono: 012 o 945 01 80 00.',
      ],
      documents: ['Certificado de la empresa', 'Alta de terceros (anexo C)', 'Certificado de empadronamiento', 'Representación, si la pide otra persona'],
      when: 'Solo se pagan días ya disfrutados: la primera solicitud, cuando llevéis al menos 59 días (pueden ser sueltos). Cada día hay que pedirlo antes de que pasen 365, y entre solicitudes tienen que pasar al menos 4 meses.',
      notes: [
        'Como mucho, por cada menor y familia, 900 días de excedencia y 2.700 de reducción (sin límite en familias monoparentales).',
        'Resuelven en 6 meses; si no contestan, es que no.',
        'Decreto 83/2026, de 26 de mayo. El enlace de la solicitud vale desde el 20 de junio de 2026.',
      ],
      applyUrl: LINEA_N,
      applyLabel: 'Ir a la sede del Gobierno Vasco',
      infoUrl: LINEA_N,
      sources: [{ title: 'Gobierno Vasco · Ayudas para personas trabajadoras en excedencia o reducción de jornada (línea N), trámite 0078904', url: LINEA_N }],
    },
    {
      id: 'pais-vasco-haurreskolak',
      title: 'Haurreskolak: escuela infantil gratis (0 a 2 años)',
      group: 'salud',
      level: 'pais-vasco',
      who: 'familia',
      amount: 'Gratis en la red pública',
      what: 'Las escuelas infantiles del Consorcio Haurreskolak, del Gobierno Vasco, son gratis desde septiembre de 2023, y el curso 2026-27 sigue siéndolo en toda la red pública. Las privadas o concertadas no entran.',
      requirements: [
        'Tener de 0 a 2 años (en el curso 2026-27, nacidos en 2025 y 2026).',
        'Para empezar, 16 semanas cumplidas.',
      ],
      how: [
        'Por internet en ikasgunea.euskadi.eus, o en persona en cualquier Haurreskola, con hasta cinco centros por orden de preferencia. Más información en haurreskolak.eus.',
        'La adaptación dura 10 días laborables. Nunca más de 8 horas al día.',
      ],
      when: 'Una inscripción cada primavera para el curso siguiente (la de 2026-27, del 13 de abril al 4 de mayo de 2026, cerrada; la de 2027-28, sin fecha publicada). Durante el curso, del 1 al 10 de cada mes, de septiembre a abril, para empezar el mes siguiente.',
      infoUrl: HAURRESKOLAK_GUREHEZKUNTZA,
      sources: [
        { title: 'Gobierno Vasco · El plazo de inscripción en las Haurreskolak para el curso 2026-2027 (09/04/2026)', url: HAURRESKOLAK_2026 },
        { title: 'GureHezkuntza · Inscripciones en Haurreskolak', url: HAURRESKOLAK_GUREHEZKUNTZA },
      ],
    },
    {
      id: 'pais-vasco-familia-monoparental',
      title: 'Reconocimiento de familia monoparental',
      group: 'casos',
      level: 'pais-vasco',
      who: 'familia',
      amount: 'Certificado, sin cuantía',
      what: 'Desde el 1 de enero de 2026, el Gobierno Vasco reconoce a las familias monoparentales (o en situación de monoparentalidad), las inscribe en un censo y da un certificado digital. No trae ayudas por sí mismo, pero es lo que se pide para contar como monoparental en las ayudas a familias, como el tramo de 4 a 7 años de la ayuda por hijo o el 30 % más de la línea N.',
      requirements: [
        'Familia monoparental: un solo progenitor en el Registro Civil, fallecimiento del otro, patria potestad exclusiva, acogimiento permanente, tutela o guarda preadoptiva.',
        'En situación de monoparentalidad: custodia exclusiva, violencia de género y otros casos; en la mayoría, con ingresos de hasta 4 veces el IPREM.',
        'Hijos menores de 21 años (26 si estudian).',
        'Categoría especial: con dos hijos o más, o con uno e ingresos de hasta 2 veces el IPREM, entre otros casos.',
      ],
      how: ['Por internet en la sede del Gobierno Vasco (trámite 1259301), o en persona en Zuzenean u otro registro.', 'Dudas: 012 o gurasobakarra@euskadi.eus.'],
      when: 'Cuando lo necesitéis. Resuelven en 6 meses; si no contestan, es que sí. Los cambios se comunican en 15 días, y se renueva hasta 3 meses antes de que caduque.',
      notes: ['Decreto 232/2025, de 2 de diciembre.'],
      applyUrl: MONOPARENTAL,
      applyLabel: 'Ir a la sede del Gobierno Vasco',
      infoUrl: MONOPARENTAL,
      sources: [{ title: 'Gobierno Vasco · Reconocimiento de la condición de familia monoparental (trámite 1259301)', url: MONOPARENTAL }],
    },
  ],
  notes: [
    {
      title: 'La renta, de cada Diputación',
      text: 'En Euskadi el IRPF es de cada territorio histórico (Álava, Bizkaia y Gipuzkoa), con su hacienda y su campaña. No se aplican la deducción por maternidad del Estado ni su abono anticipado, ni el mínimo por descendientes: la familia cuenta con deducciones en la cuota de la renta de vuestra Diputación.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta Individual Sanitaria (TIS) y pediatra (Osakidetza)',
      when: 'Tras el alta en la Seguridad Social. No hay un plazo publicado.',
      where: 'En persona, en el centro de salud más cercano a vuestro domicilio, rellenando la solicitud de TIS. La primera no se pide por internet: la TIS digital es para quien ya la tiene.',
      documents: [
        'Certificado de empadronamiento en un municipio vasco (siempre, para menores)',
        'Documento del INSS que reconoce el derecho a la asistencia sanitaria',
        'Libro de familia en el que figuren el bebé y el adulto al que el INSS lo ha asignado (si la inscripción se hizo desde el hospital, vale su justificante)',
        'Fotocopia del DNI',
      ],
      notes: 'Con la TIS se piden las citas de pediatría. La primera visita del Programa de Salud Infantil puede hacerse antes de tenerla (la vitamina D se receta igualmente).',
      url: TIS,
      source: 'Departamento de Salud del Gobierno Vasco · Tarjeta individual sanitaria',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, a las 48 horas de vida, antes del alta (si el alta es a las 24 horas, el hospital se asegura de que se haga entre las 48 y las 72). El cribado auditivo, preferiblemente antes del alta y siempre antes del mes de vida.',
      where: 'En el hospital, público o privado. Si el cribado auditivo no se supera, en otorrinolaringología del hospital de referencia (Basurto, Cruces, Donostia o Txagorritxu).',
      documents: ['Cartilla de Salud Infantil (allí se anota el resultado del cribado auditivo)'],
      notes: 'La prueba del talón es gratuita y busca 24 enfermedades (lista oficial de noviembre de 2026). Si sale positiva, el médico coordinador del programa os llama para repetir el análisis.',
      deadlineDays: 2,
      url: TALON,
      source: 'Departamento de Salud del Gobierno Vasco · Prueba del talón · Programa de cribado auditivo neonatal de Euskadi',
    },
    'visita-puerperal': {
      title: 'Visita de la matrona y primera revisión del bebé',
      when: 'La matrona de vuestro centro de salud os llama en las primeras 24 horas tras el alta y os visita a los dos (madre y bebé) antes de 72 horas desde el alta. La primera revisión del bebé es a los 7 días de vida, y la segunda, entre los 15 días y el mes.',
      where: 'Vuestro centro de salud de Osakidetza (matrona, enfermería y pediatría).',
      notes: 'El puerperio se cierra hacia las 6-8 semanas con la cita de obstetricia. Después, las revisiones del bebé son a los 2, 4, 6, 11, 15 y 21-24 meses, y a los 3 años.',
      deadlineDays: 7,
      url: PUERPERIO,
      source: 'Osakidetza · Atención al puerperio (2018) · Programa de Salud Infantil, 2.ª edición (julio de 2026)',
    },
  },
  healthService: { title: 'Osakidetza · Programa de Salud Infantil, 2.ª edición (julio de 2026)', url: PSI },
}
