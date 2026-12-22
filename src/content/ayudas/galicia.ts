import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Galicia: `docs/investigacion/ayudas-comunidades/galicia.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025 de
 * la Agencia Tributaria (Decreto Legislativo 1/2011), contrastadas con el resumen de ATRIGA; la Tarxeta Benvida y la
 * escuela infantil, de la sede, el DOG y Política Social de la Xunta; los trámites de salud, de las páginas del SERGAS.
 * Varias fuentes de la Xunta están en gallego: aquí van en castellano, con los nombres propios como los llama la Xunta.
 *
 * Fuera: el Bono Concilia Familia (la convocatoria de 2026 no incluye a niños de 0 a 3 años y está cerrada); la
 * deducción por acogimiento y la de libros y material escolar (no son por nacimiento); cualquier cambio de 2027 y la
 * ayuda propia por parto múltiple o familia numerosa (NO VERIFICADOS); la gratuidad en las escuelas infantiles
 * municipales (su vía, NO VERIFICADA); la visita puerperal de la matrona; las horas de vida de la prueba del talón y su
 * número actual de enfermedades (solo el anexo del decreto de 2023); la asignación automática de pediatra al recién
 * nacido (no está en la página general del SERGAS).
 */

const AEAT_GAL = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-galicia'
const DOS_HIJOS = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-galicia/familias-dos-hijos-hijas.html'
const MINIMO_GAL = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c14-adecuacion-impuesto-circunstancias-personales/minimo-autonomico-personal-familiar/comunidad-autonoma-galicia-importes-minimo-familiar.html'
const ATRIGA = 'https://www.atriga.gal/documents/20632401/20633567/BeneficiosFiscales-IRPF-es-05-03-2026.pdf'
const BENVIDA_SEDE = 'https://sede.xunta.gal/detalle-procedemento?codtram=BS403B'
const BENVIDA_INFO = 'https://politicasocial.xunta.gal/gl/recursos/plans-e-programas/tarxeta-benvida'
const BENVIDA_DOG = 'https://www.xunta.gal/dog/Publicados/2026/20260205/AnuncioG0762-210126-0004_gl.html'
const GRATUIDAD_NOTA = 'https://politicasocial.xunta.gal/gl/conselleria/novas/nova?id=nova_025056.html'
const BS420C = 'https://sede.xunta.gal/detalle-procedemento?langId=es_ES&codtram=BS420C'
const BS402A = 'https://sede.xunta.gal/detalle-procedemento?codtram=BS402A'
const DOG_CONSORCIO = 'https://www.xunta.gal/dog/Publicados/2026/20260316/AnuncioG1342-100326-0002_gl.html'
const FAMILIA_NUMEROSA = 'https://sede.xunta.gal/detalle-procedemento?codtram=BS423A'
const MONOPARENTAL_SEDE = 'https://sede.xunta.gal/detalle-procedemento?codtram=BS427A&ano=2026&numpub=1&lang=gl'
const MONOPARENTAL_INFO = 'https://politicasocial.xunta.gal/gl/areas/familia-e-infancia/familias-monoparentais'
const SERGAS_TARJETA = 'https://www.sergas.gal/Tarxeta-sanitaria/Información-Xeral'
const SERGAS_TALON = 'https://vida-saudable.sergas.gal/cartafol/1ano-cribado-neonatal'
const SERGAS_GUIA = 'https://www.sergas.gal/Asistencia-sanitaria/Documents/1200/Gu%C3%ADa%20sa%C3%BAde%20infantil_DEF_2.pdf'

const HOW = ['En Renta Web, en las deducciones autonómicas de Galicia.']
const BASE_REFERENCIA =
  'La «base de referencia» es la base imponible general (casilla 0435) más la del ahorro (casilla 0460) menos el mínimo personal y familiar (casilla 0520).'

export const GALICIA: TerritoryContent = {
  level: 'galicia',
  authority: 'Xunta de Galicia',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'galicia-deduccion-nacimiento',
      title: 'Deducción gallega por nacimiento o adopción',
      group: 'renta',
      level: 'galicia',
      who: 'ambos',
      amount: 'De 300 € a 2.400 €, 3 años',
      amounts: [
        'Año del nacimiento, con base de referencia de hasta 22.000 €: 360 € el primer hijo, 1.200 € el segundo, 2.400 € el tercero y siguientes',
        'Año del nacimiento, con más de 22.000 €: 300 € por hijo (360 € por hijo si es parto múltiple)',
        'Los dos años siguientes, con hasta 22.000 €: las mismas cuantías; entre 22.000,01 y 31.000 €: 300 € por hijo; con más de 31.000 €: nada',
        '+20 % en municipios de menos de 5.000 habitantes y en los resultantes de fusión o incorporación',
        'Se duplica si el hijo tiene una discapacidad del 33 % o más',
      ],
      what: 'En la renta, la Xunta descuenta una cantidad según el orden del hijo el año en que nace o es adoptado, y la repite los dos años siguientes si sigue conviviendo con vosotros.',
      requirements: [
        'Convivir con el hijo a 31 de diciembre. El orden se cuenta igual que en el mínimo por descendientes.',
        BASE_REFERENCIA,
        'En el año del nacimiento no hay tope de renta; en los dos siguientes, 31.000 €.',
      ],
      how: HOW,
      when: 'En la declaración del año en que nace y en las de los dos años siguientes.',
      notes: ['Si el hijo convive con los dos y los dos la aplicáis, la mitad cada uno.', 'Decreto Legislativo 1/2011, art. 5.Dos.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_GAL}/nacimiento-adopcion-hijos.html`,
      sources: [
        { title: 'Agencia Tributaria · Deducciones autonómicas 2025, Galicia: por nacimiento o adopción de hijos', url: `${AEAT_GAL}/nacimiento-adopcion-hijos.html` },
        { title: 'ATRIGA · Resumen de medidas normativas y beneficios fiscales del IRPF (05/03/2026)', url: ATRIGA },
      ],
    },
    {
      id: 'galicia-deduccion-dos-hijos',
      title: 'Deducción gallega para familias con dos hijos',
      group: 'renta',
      level: 'galicia',
      who: 'ambos',
      amount: '250 € al año (500 € con discapacidad)',
      amounts: ['Dos hijos: 250 €', '500 € si alguno de vosotros o de los hijos tiene una discapacidad del 65 % o más'],
      what: 'En la renta, 250 € al año si a 31 de diciembre tenéis dos hijos que os dan derecho al mínimo por descendientes.',
      requirements: ['Dos hijos que den derecho al mínimo por descendientes (la deducción es solo para hijos).'],
      how: HOW,
      when: 'En la renta de cada año.',
      notes: ['Incompatible con la deducción gallega por familia numerosa.', 'Si varias personas tienen derecho por los mismos hijos, a partes iguales.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: DOS_HIJOS,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Galicia: por familias con dos hijos', url: DOS_HIJOS }],
    },
    {
      id: 'galicia-deduccion-familia-numerosa',
      title: 'Deducción gallega por familia numerosa',
      group: 'renta',
      level: 'galicia',
      who: 'familia',
      amount: 'De 250 € en adelante al año',
      amounts: [
        'Familias de hasta dos hijos: 250 € (400 € si el título es de categoría especial)',
        'En los demás casos: 250 € más por cada hijo',
        'Se duplica si el contribuyente o algún descendiente tiene una discapacidad del 65 % o más',
      ],
      what: 'En la renta de cada año con el título de familia numerosa, la Xunta descuenta una cantidad.',
      requirements: ['Tener el título de familia numerosa a 31 de diciembre.'],
      how: HOW,
      when: 'En la renta de cada año con el título vigente.',
      notes: ['Incompatible con la de familias con dos hijos.', 'Si varias personas tienen derecho por los mismos hijos, a partes iguales.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_GAL}/familia-numerosa.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Galicia: por familia numerosa', url: `${AEAT_GAL}/familia-numerosa.html` }],
    },
    {
      id: 'galicia-deduccion-cuidado-hijos',
      title: 'Deducción gallega por cuidado de hijos menores',
      group: 'renta',
      level: 'galicia',
      who: 'ambos',
      amount: '30 % del gasto, hasta 400 € (600 € con dos o más hijos)',
      amounts: ['Hasta 400 € al año', 'Hasta 600 € si hay dos o más hijos de 3 años o menos'],
      what: 'Si por trabajo dejáis a un hijo de 3 años o menos con una persona empleada del hogar o en una escuela infantil 0-3, la Xunta descuenta en la renta el 30 % de lo que pagáis.',
      requirements: [
        'Hijos de 3 años o menos a 31 de diciembre.',
        'Que los dos trabajéis (por cuenta propia o ajena) y estéis de alta en la Seguridad Social o una mutualidad. La empleada del hogar, de alta en el Sistema Especial de Empleados del Hogar.',
        'Base de referencia de hasta 22.000 € en individual o 31.000 € en conjunta. ' + BASE_REFERENCIA,
      ],
      how: HOW,
      when: 'En la renta de cada año con estos gastos.',
      notes: [
        'Si varias personas tienen derecho, se prorratea.',
        'Con la escuela infantil gratuita, solo cuenta lo que de verdad se paga (por ejemplo, el comedor o la empleada del hogar).',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_GAL}/cuidado-hijos-menores.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Galicia: por cuidado de hijos menores', url: `${AEAT_GAL}/cuidado-hijos-menores.html` }],
    },
    {
      id: 'galicia-minimo-descendientes',
      title: 'Mínimo por descendiente, tramo gallego',
      group: 'renta',
      level: 'galicia',
      who: 'ambos',
      amount: 'Menos impuestos cada año',
      amounts: ['Primer hijo: 2.503 €', 'Segundo: 2.816 €', 'Tercero: 4.172 €', 'Cuarto y siguientes: 4.694 €', 'Por cada menor de 3 años: 2.920 € más'],
      what: 'No es dinero que se cobre: en la parte gallega del IRPF, una parte de vuestros ingresos no paga impuestos por cada hijo, y mientras es menor de 3 años esa parte es mayor.',
      requirements: ['Los mismos que el mínimo por descendiente del Estado: esta es su parte gallega.'],
      how: ['Renta Web lo aplica cuando el bebé figura en los datos familiares de la declaración: comprobad que aparece.'],
      when: 'En cada declaración de la renta, empezando por la del año en que nace.',
      notes: ['Decreto Legislativo 1/2011, art. 4 bis.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: MINIMO_GAL,
      sources: [{ title: 'Agencia Tributaria · Manual de Renta 2025: mínimo personal y familiar en Galicia', url: MINIMO_GAL }],
    },
    {
      id: 'galicia-tarxeta-benvida',
      title: 'Tarxeta Benvida',
      group: 'mes',
      level: 'galicia',
      who: 'familia',
      amount: '1.200 € el primer año (2.400 € desde el tercer hijo)',
      amounts: [
        'Primer año: 1.200 € (100 € al mes); 2.400 € (200 € al mes) si es el tercer hijo o siguiente',
        'Segundo y tercer año, solo con renta familiar de hasta 22.000 €: 600 € al año el primer hijo, 1.200 € el segundo, 2.400 € el tercero o siguientes',
        '+25 % en concellos de menos de 5.000 habitantes',
      ],
      what: 'La Xunta da una ayuda por gestación, nacimiento, adopción, guarda con fines de adopción o acogimiento familiar permanente de menores de hasta 3 años. No se cobra en efectivo, sino en una tarjeta de ABANCA que solo vale en farmacias, parafarmacias, ópticas, librerías, supermercados, alimentación y tiendas de puericultura con local en Galicia; no vale para comprar por internet ni para sacar dinero.',
      requirements: [
        'Residir en Galicia, con DNI o NIE, y entre el 1 de enero y el 31 de diciembre de 2026 estar embarazada desde la semana 21, tener un hijo, o adoptar o acoger de forma permanente a menores de hasta 3 años. También gallegos emigrantes (y descendientes) que vuelvan a Galicia en 2026 con un hijo nacido en 2026.',
        'Renta de la unidad familiar de hasta 45.000 € o, si la supera, renta per cápita de hasta 13.500 € (base imponible general más la del ahorro del último IRPF vencido).',
        'Quedan fuera quienes estén privados o suspendidos de la patria potestad.',
      ],
      how: [
        'En la sede electrónica de la Xunta (con Chave365 o certificado), o en cualquier registro. Hace falta dar un móvil para activar la tarjeta.',
        'Se pide dentro de los 2 meses siguientes al nacimiento o a la resolución de adopción, guarda o acogimiento. Embarazadas, en cualquier momento de 2026 desde la semana 21. Quien vuelve a Galicia, 3 meses desde el retorno.',
        'Resuelven en hasta 4 meses.',
      ],
      documents: [
        'Solicitud (anexo I); la Xunta consulta DNI o NIE, IRPF y padrón salvo que os opongáis',
        'Libro de familia o certificado de nacimiento',
        'Informe médico de la semana 21, si el embarazo no lo sigue el SERGAS',
        'Resolución de adopción, guarda o acogimiento, si es de fuera de Galicia',
        'Certificado de monoparentalidad, si no lo emite la Xunta',
        'Anexo II (autorización de los demás miembros de la familia); anexo III, si hay vulnerabilidad',
        'Para quien vuelve a Galicia, certificado de retorno',
      ],
      when: 'Convocatoria 2026 abierta del 6 de febrero de 2026 al 31 de marzo de 2027. Cada solicitud, dentro de su plazo de 2 meses desde el nacimiento. La de 2027, sin publicar.',
      notes: [
        'Familias en especial vulnerabilidad declarada por servicios sociales: puede alargarse un año más (hasta los 4 años), pidiéndolo en los 2 meses anteriores al tercer cumpleaños.',
        'Orde do 21 de xaneiro de 2026, de la Consellería de Política Social e Igualdade (extracto en el DOG n.º 24, de 05/02/2026; BDNS 884691).',
      ],
      applyUrl: BENVIDA_SEDE,
      applyLabel: 'Ir a la sede de la Xunta',
      infoUrl: BENVIDA_INFO,
      sources: [
        { title: 'Xunta de Galicia · Sede, Tarxeta Benvida (BS403B)', url: BENVIDA_SEDE },
        { title: 'Xunta de Galicia · Política Social, Tarxeta Benvida', url: BENVIDA_INFO },
        { title: 'Xunta de Galicia · DOG n.º 24, de 5 de febrero de 2026: extracto de la orden', url: BENVIDA_DOG },
      ],
    },
    {
      id: 'galicia-escuela-infantil-gratuita',
      title: 'Escuela infantil gratuita (0 a 3 años)',
      group: 'salud',
      level: 'galicia',
      who: 'familia',
      amount: 'Atención educativa gratis',
      what: 'En Galicia la atención educativa de 0 a 3 años es gratuita para todo el alumnado, en centros públicos, de iniciativa social o privados: ocho horas al día y once meses al año. Se mantiene en el curso 2026-27. No cubre los servicios complementarios: en las escuelas de la Xunta, el comedor se paga según la renta; en las privadas, tampoco comedor, material ni extraescolares.',
      requirements: [
        'Estar empadronado y residir en Galicia.',
        'Para una plaza en una escuela infantil de la Xunta: tener al menos 3 meses al entrar y no haber cumplido 3 años el 31 de diciembre del año en que empieza el curso (para 2026-27, nacidos desde 2024). El bebé tiene que haber nacido al pedir la plaza.',
      ],
      how: [
        'La gratuidad no se pide. En un centro privado la pide el centro (ayuda BS420C).',
        'La plaza en una escuela de la Xunta, en la sede de la Xunta (preferente), en un registro o en la propia escuela. Hay dos redes: la de la Axencia Galega de Servizos Sociais (nuevo ingreso BS402A) y la del Consorcio Galego de Servizos de Igualdade e Benestar, «A Galiña Azul» (nuevo ingreso BS404A). Consorcio: una sola solicitud, en la escuela de primera opción; Axencia: hasta dos escuelas, por orden.',
      ],
      when: 'Plaza en las escuelas de la Xunta, curso 2026-27: plazo ordinario del 17 de marzo al 7 de abril de 2026 (cerrado). Plazo excepcional de la Axencia (BS402A) hasta el 12 de marzo de 2027; en el Consorcio, las solicitudes fuera de plazo se valoran en baremos extraordinarios de septiembre y diciembre. La convocatoria 2027-28, sin publicar (lo normal es que salga en el DOG a mediados de marzo).',
      closed: 'Abre cada año; la de 2026-27, plazo ordinario cerrado y excepcional hasta el 12 de marzo de 2027',
      stillOpen: '2027-03-12',
      notes: [
        'Ayuda BS420C para centros privados: convocatoria del 28 de julio al 30 de octubre de 2026 (cerrada), para el periodo del 1 de septiembre de 2026 al 31 de julio de 2027 (Orde do 22 de xullo de 2026, DOG n.º 139, de 27/07/2026).',
        'Resolución del 10 de marzo de 2026 del Consorcio y de la Axencia (DOG n.º 50, de 16/03/2026).',
      ],
      applyUrl: BS402A,
      applyLabel: 'Ir a la sede de la Xunta',
      infoUrl: GRATUIDAD_NOTA,
      sources: [
        { title: 'Xunta de Galicia · Política Social, nota sobre los admitidos en 2026-2027', url: GRATUIDAD_NOTA },
        { title: 'Xunta de Galicia · Sede, ayuda para centros privados (BS420C)', url: BS420C },
        { title: 'Xunta de Galicia · Sede, plaza en las escuelas infantiles (BS402A)', url: BS402A },
        { title: 'Xunta de Galicia · DOG n.º 50, de 16 de marzo de 2026: convocatoria del Consorcio', url: DOG_CONSORCIO },
      ],
    },
    {
      id: 'galicia-familia-numerosa',
      title: 'Título de familia numerosa (Galicia)',
      group: 'casos',
      level: 'galicia',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título y el carné de familia numerosa. Lo tramita la Dirección Xeral de Familia, Infancia e Dinamización Demográfica de la Consellería de Política Social e Igualdade (procedimiento BS423A).',
      requirements: ['Ser familia numerosa según la Ley 40/2003 y el Real Decreto 1621/2005.'],
      how: ['En la sede electrónica de la Xunta (con Chave365) o en un registro.'],
      when: 'Todo el año.',
      notes: ['Lei 3/2011, de 30 de xuño, de apoio á familia e á convivencia de Galicia.'],
      applyUrl: FAMILIA_NUMEROSA,
      applyLabel: 'Ir a la sede de la Xunta',
      infoUrl: FAMILIA_NUMEROSA,
      sources: [{ title: 'Xunta de Galicia · Sede, Título de familia numerosa (BS423A)', url: FAMILIA_NUMEROSA }],
    },
    {
      id: 'galicia-familia-monoparental',
      title: 'Certificado de familia monoparental (Galicia)',
      group: 'casos',
      level: 'galicia',
      who: 'familia',
      amount: 'Certificado, sin cuantía',
      what: 'El certificado de la Xunta que acredita que sois una familia monoparental: un único progenitor con hijos a cargo, sin convivir con pareja. Incluye la maternidad o paternidad en solitario, la viudedad y el progenitor a cargo sin custodia compartida.',
      requirements: ['Un único progenitor con hijos a cargo, sin convivir con pareja.'],
      how: [
        'En la sede electrónica de la Xunta (procedimiento BS427A). Desde el 15 de enero de 2026, también en digital, en la app Xunta.eu.',
        'Resuelven en 3 meses.',
      ],
      when: 'Todo el año. Vale hasta que el hijo menor cumple 26 años (maternidad o paternidad en solitario, viudedad) o 5 años en los demás casos. La renovación, como mucho 3 meses antes de que caduque.',
      notes: ['Lei 3/2011, de 30 de xuño.'],
      applyUrl: MONOPARENTAL_SEDE,
      applyLabel: 'Ir a la sede de la Xunta',
      infoUrl: MONOPARENTAL_INFO,
      sources: [
        { title: 'Xunta de Galicia · Política Social, Familias monoparentales', url: MONOPARENTAL_INFO },
        { title: 'Xunta de Galicia · Sede, Certificado de familia monoparental (BS427A)', url: MONOPARENTAL_SEDE },
      ],
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (SERGAS)',
      when: 'Tienen derecho las personas empadronadas en Galicia con derecho a asistencia reconocido por el INSS (o el ISM). Si la tarjeta no llega en dos meses, preguntad en el centro de salud o en el 981 569 540. La tarjeta no caduca.',
      where: 'En el centro de salud, o por internet en la web del SERGAS, con certificado o DNI electrónico. El alta en la tarjeta asigna médico de primaria (pediatra, en menores); el cambio de médico se hace en la misma web.',
      documents: [
        'Documento de identidad',
        'Volante de empadronamiento en un concello gallego',
        'Documento del INSS que reconoce el derecho',
        'Para un menor sin documento propio, libro de familia',
      ],
      url: SERGAS_TARJETA,
      source: 'SERGAS · Tarxeta sanitaria, información xeral',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón se hace antes del alta de la maternidad, salvo impedimento justificado; si no, cuando se indique tras el alta. El cribado auditivo, durante el ingreso, antes del alta. En la primera visita en el centro de salud se comprueba que estén hechos.',
      where: 'En la maternidad.',
      notes: 'La prueba del talón es voluntaria y pide la autorización escrita de los padres: muestra de sangre del talón y de orina. El anexo del decreto de 2023 lista 34 enfermedades o grupos. Si hay sospecha, el laboratorio avisa de inmediato a la familia.',
      url: SERGAS_TALON,
      source: 'SERGAS · Xanela aberta á familia, cribado neonatal; DOG n.º 235, de 13/12/2023 (Decreto 148/2023)',
    },
    'visita-puerperal': {
      title: 'Primera revisión del bebé en el centro de salud',
      when: 'El primer control del programa de saúde infantil es entre los 7 y los 15 días de vida. En la primera visita tras el alta se revisan la alimentación y la lactancia, los problemas detectados al alta y los cribados.',
      where: 'Vuestro centro de salud (pediatría).',
      notes: 'El programa tiene 14 controles: 7-15 días, 1 mes, 2, 4, 6, 9, 12 y 18 meses, 2 años, 3-4, 6, 9-10, 12 y 14 años. La guía es de 2020. No consta una fuente del SERGAS sobre la visita de la matrona tras el parto.',
      deadlineDays: 15,
      url: SERGAS_GUIA,
      source: 'SERGAS · Guía de saúde infantil (2020)',
    },
  },
  healthService: { title: 'SERGAS · Tarxeta sanitaria', url: SERGAS_TARJETA },
}
