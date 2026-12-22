import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Comunitat Valenciana: `docs/investigacion/ayudas-comunidades/comunitat-valenciana.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025
 * de la Agencia Tributaria (Ley 13/1997, modificada por la Ley 5/2025); el Bono Infantil, de la resolución del DOGV y
 * de la sede de la Generalitat; los trámites, de las páginas de la Conselleria de Sanidad y de la sede. No hay un
 * cheque bebé autonómico general: la ayuda por nacimiento llega por la deducción de la renta.
 *
 * Fuera: las ayudas de la dana (por nacimiento y a familias numerosas y monoparentales), cerradas y de una sola
 * convocatoria; la deducción por contratar empleada de hogar y la de residir en un municipio en riesgo de
 * despoblamiento (solo se leyó el resumen de la Conselleria, sin sus requisitos); la plaza en escuelas públicas 0-3 (cómo
 * se pide y su calendario, NO VERIFICADOS); la asignación de pediatra, la visita puerperal y el calendario de
 * revisiones (NO VERIFICADOS); el cribado auditivo (solo un documento de 2019, no leído entero) y la Ley 3/2026 sobre
 * la deducción por hijo con discapacidad (NO VERIFICADA).
 */

const AEAT_CV = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunitat-valenciana'
const MINIMO_CV = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c14-adecuacion-impuesto-circunstancias-personales/minimo-autonomico-personal-familiar/comunitat-valenciana-importes-minimo-personal-familiar.html'
const HISENDA_2026 = 'https://hisenda.gva.es/es/web/tributos/beneficis-fiscals-2026'
const BONO_SEDE_FICHA = 'https://sede.gva.es/es/detall-tramit?id_proc=16885'
const BONO_ORDINARIA = 'https://www.gva.es/es/inicio/procedimientos?id_proc=16885'
const BONO_EXTRAORDINARIA = 'https://sede.gva.es/es/detall-tramit?id_proc=104684'
const BONO_DOGV = 'https://dogv.gva.es/datos/2026/07/15/pdf/2026_24146_es.pdf'
const BONO_CEICE = 'https://ceice.gva.es/es/web/centros-docentes/ayudas/subvenciones/educacion-infantil-primer-ciclo'
const SIP_FAQ = 'https://www.san.gva.es/es/web/tarjeta-sanitaria/preguntas-frecuentes'
const TALON = 'https://www.san.gva.es/es/web/salut-publica/programa-de-cribado-neonatal-de-enfermedades-congenitas/informacion-general'
const FAMILIA_NUMEROSA = 'https://sede.gva.es/es/detall-tramit?id_proc=377'
const MONOPARENTAL = 'https://sede.gva.es/es/detall-tramit?id_proc=17032'

const SOURCE_HISENDA = { title: 'Generalitat Valenciana · Conselleria de Hacienda, Beneficios fiscales 2026', url: HISENDA_2026 }

/** Límite de renta común a casi todas las deducciones de familia valencianas. */
const LIMITE_COMUN =
  'Que la suma de las bases liquidables general y del ahorro (casillas 0500 y 0510) no pase de 30.000 € en individual o 47.000 € en conjunta. Por debajo de 27.000 € (44.000 € en conjunta) se aplica entera; entre esas cifras y el límite, reducida.'
const REPARTO = 'Si dos personas tienen derecho, se reparte a partes iguales.'

export const COMUNITAT_VALENCIANA: TerritoryContent = {
  level: 'comunitat-valenciana',
  authority: 'Generalitat Valenciana',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'comunitat-valenciana-deduccion-nacimiento',
      title: 'Deducción valenciana por nacimiento o adopción',
      group: 'renta',
      level: 'comunitat-valenciana',
      who: 'ambos',
      amount: 'De 600 € a 900 € al año, 3 años',
      amounts: ['Primer hijo: 600 €', 'Segundo: 750 €', 'Tercero y siguientes: 900 €'],
      what: 'En la renta, la Generalitat descuenta una cantidad según el orden del hijo el año en que nace y en los dos siguientes. También vale para adopción, delegación de guarda con fines de adopción y acogimiento familiar.',
      requirements: [
        'Que el hijo dé derecho al mínimo por descendientes estatal.',
        'En acogimiento o guarda, convivir con el menor más de 183 días del año.',
        LIMITE_COMUN,
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunitat Valenciana.'],
      when: 'En la declaración del año en que nace y en las de los dos años siguientes (en acogimiento o guarda, mientras dure, por días).',
      notes: [
        'Cada progenitor fija el orden de cada hijo por su cuenta. ' + REPARTO,
        'Compatible con las de parto múltiple, discapacidad y familia numerosa o monoparental.',
        'Incompatible, para el mismo hijo, con los importes adicionales por hijo de la deducción por residir en un municipio en riesgo de despoblamiento.',
        'Ley 13/1997, art. 4, modificada por la Ley 5/2025, de 30 de mayo.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CV}/nacimiento-adopcion-delegacion-guarda-acogimiento-familiar.html`,
      sources: [
        { title: 'Agencia Tributaria · Deducciones autonómicas 2025, Comunitat Valenciana: por nacimiento, adopción, delegación de guarda o acogimiento familiar', url: `${AEAT_CV}/nacimiento-adopcion-delegacion-guarda-acogimiento-familiar.html` },
        SOURCE_HISENDA,
      ],
    },
    {
      id: 'comunitat-valenciana-deduccion-multiples',
      title: 'Deducción valenciana por nacimiento o adopción múltiples',
      group: 'renta',
      level: 'comunitat-valenciana',
      who: 'ambos',
      amount: '246 € por parto',
      what: 'En la renta, 246 € por un parto múltiple o por dos o más adopciones constituidas en la misma fecha del año. Es por el parto o la adopción, no por hijo.',
      requirements: ['Que los hijos den derecho al mínimo por descendientes.', LIMITE_COMUN],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunitat Valenciana.'],
      when: 'En la declaración del año del nacimiento o la adopción.',
      notes: [
        REPARTO,
        'Compatible con las de nacimiento, discapacidad y familia numerosa o monoparental; incompatible con los importes adicionales por hijo de la de despoblamiento para el mismo hijo.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CV}/nacimiento-adopcion-multiples.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Comunitat Valenciana: por nacimiento o adopción múltiples', url: `${AEAT_CV}/nacimiento-adopcion-multiples.html` }],
    },
    {
      id: 'comunitat-valenciana-deduccion-discapacidad',
      title: 'Deducción valenciana por nacimiento o adopción de un hijo con discapacidad',
      group: 'renta',
      level: 'comunitat-valenciana',
      who: 'ambos',
      amount: '246 € o 303 €',
      amounts: [
        '246 € si es el único hijo con esa discapacidad',
        '303 € si convive con otra persona que dé derecho a la deducción',
        '246 € si convive con otra persona con discapacidad que no da derecho',
      ],
      what: 'En la renta, por un hijo nacido o adoptado en el año (o acogido, o en guarda con fines de adopción) con discapacidad reconocida.',
      requirements: [
        'Discapacidad física o sensorial del 65 % o más, o intelectual o mental del 33 % o más, reconocida de forma permanente y acreditada con certificado de la Generalitat u otro órgano competente. La curatela representativa plena equivale al 65 %.',
        LIMITE_COMUN,
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunitat Valenciana.'],
      when: 'En la declaración del año del nacimiento o la adopción.',
      notes: [REPARTO, 'Compatible con las de nacimiento, parto múltiple y familia numerosa o monoparental.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CV}/nacimiento-adopcion-acogimiento-delegacion-guarda-discapacidad.html`,
      sources: [
        {
          title: 'Agencia Tributaria · Deducciones autonómicas 2025, Comunitat Valenciana: por nacimiento, adopción, acogimiento o delegación de guarda de personas con discapacidad',
          url: `${AEAT_CV}/nacimiento-adopcion-acogimiento-delegacion-guarda-discapacidad.html`,
        },
      ],
    },
    {
      id: 'comunitat-valenciana-deduccion-familia-numerosa-monoparental',
      title: 'Deducción valenciana por familia numerosa o monoparental',
      group: 'renta',
      level: 'comunitat-valenciana',
      who: 'familia',
      amount: '330 € o 660 € al año',
      amounts: ['Categoría general: 330 €', 'Categoría especial: 660 €'],
      what: 'Cada año que tengáis el título de familia numerosa o la condición de familia monoparental, la Generalitat descuenta una cantidad en la renta.',
      requirements: [
        'Tener a la fecha de devengo (normalmente el 31 de diciembre) el título de familia numerosa (Ley 40/2003) o la condición de familia monoparental (Decreto 19/2018, del Consell). La aplica quien convive con los demás miembros.',
        'Categoría general: ' + LIMITE_COMUN,
        'Categoría especial: que la suma de las bases liquidables general y del ahorro no pase de 35.000 € en individual o 58.000 € en conjunta. Por debajo de 31.000 € (54.000 € en conjunta) se aplica entera; entre esas cifras y el límite, reducida.',
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunitat Valenciana.'],
      when: 'En la renta de cada año con el título o la condición vigentes.',
      notes: ['Si conviven varias personas con derecho, se reparte a partes iguales entre las que cumplen todos los requisitos.', 'Compatible con las de nacimiento, parto múltiple y discapacidad.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CV}/familia-numerosa-monoparental.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Comunitat Valenciana: por familia numerosa o monoparental', url: `${AEAT_CV}/familia-numerosa-monoparental.html` }],
    },
    {
      id: 'comunitat-valenciana-deduccion-guarderia',
      title: 'Deducción valenciana por guardería y escuela infantil (menores de 3 años)',
      group: 'renta',
      level: 'comunitat-valenciana',
      who: 'ambos',
      amount: '15 % de lo pagado, hasta 297 € por hijo',
      what: 'En la renta, el 15 % de lo que pagáis en el año por la custodia no ocasional del bebé en una guardería o centro de primer ciclo de educación infantil, hasta 297 € por hijo.',
      requirements: [
        'Convivir con el menor de 3 años y trabajar por cuenta propia o ajena (con rendimientos del trabajo o de actividades económicas).',
        'Pagar con tarjeta, transferencia, cheque nominativo o ingreso en cuenta.',
        LIMITE_COMUN,
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunitat Valenciana.'],
      when: 'En la renta de cada año con estos gastos, hasta el año en que cumple 3.',
      notes: [
        'Incompatible con la deducción por contratar empleada de hogar para cuidados.',
        'Si dos personas tienen derecho, el límite se reparte. El año en que nace o cumple 3 años, se prorratea por días.',
        'Si la plaza es gratis por el Bono Infantil, lo que no se paga no cuenta: se deduce lo satisfecho.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CV}/cantidades-destinadas-custodia-no-ocasional-guarderias.html`,
      sources: [
        {
          title: 'Agencia Tributaria · Deducciones autonómicas 2025, Comunitat Valenciana: por las cantidades destinadas a la custodia no ocasional en guarderías y centros de primer ciclo de educación infantil',
          url: `${AEAT_CV}/cantidades-destinadas-custodia-no-ocasional-guarderias.html`,
        },
      ],
    },
    {
      id: 'comunitat-valenciana-deduccion-conciliacion',
      title: 'Deducción valenciana por conciliación (hijo de 3 a 5 años)',
      group: 'renta',
      level: 'comunitat-valenciana',
      who: 'madre',
      amount: '460 € al año por hijo',
      what: 'Sigue a la de guardería cuando el hijo cumple 3 años: 460 € al año por hijo de más de 3 y menos de 5 años, para la madre que trabaja.',
      requirements: [
        'Madre (o acogedora o guardadora) de un hijo de más de 3 y menos de 5 años, de alta en la Seguridad Social o en una mutualidad. El padre, solo si la madre ha fallecido o tiene él la guarda y custodia exclusiva.',
        'Que el hijo dé derecho al mínimo por descendientes.',
        LIMITE_COMUN,
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunitat Valenciana.'],
      when: 'En la renta de los años en que el hijo tiene entre 3 y 5 años.',
      notes: [
        'Proporcional a los meses en que se cumplen los requisitos (se mira el último día de cada mes). Tope: las cotizaciones íntegras devengadas desde que cumple 3 años hasta el día antes de cumplir 5.',
        'Incompatible con la deducción por contratar empleada de hogar para cuidados.',
        'En adopción o acogimiento, se aplica el cuarto y el quinto año desde la inscripción o la resolución.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CV}/conciliacion-trabajo-vida-familiar.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Comunitat Valenciana: por conciliación del trabajo con la vida familiar', url: `${AEAT_CV}/conciliacion-trabajo-vida-familiar.html` }],
    },
    {
      id: 'comunitat-valenciana-deduccion-dos-descendientes',
      title: 'Deducción valenciana para quien tiene dos o más descendientes',
      group: 'renta',
      level: 'comunitat-valenciana',
      who: 'ambos',
      amount: '10 % de la cuota autonómica',
      what: 'Con dos hijos o más que den derecho al mínimo por descendientes, la Generalitat descuenta el 10 % de su parte del IRPF que queda tras restar las demás deducciones autonómicas y algunas estatales.',
      requirements: [
        'Dos o más descendientes que den derecho al mínimo por descendientes.',
        'Que la suma de las bases imponibles general y del ahorro (casillas 0435 y 0460) no pase de 30.000 €, sumando las de quienes aplican el mínimo por esos descendientes, las de los propios descendientes y, en conjunta, las del resto de la unidad familiar.',
      ],
      how: ['En Renta Web, en las deducciones autonómicas de la Comunitat Valenciana.'],
      when: 'En la renta de cada año.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CV}/contribuyentes-dos-descendientes.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Comunitat Valenciana: por contribuyentes con dos o más descendientes', url: `${AEAT_CV}/contribuyentes-dos-descendientes.html` }],
    },
    {
      id: 'comunitat-valenciana-minimo-descendientes',
      title: 'Mínimo por descendiente, tramo valenciano',
      group: 'renta',
      level: 'comunitat-valenciana',
      who: 'ambos',
      amount: 'Menos impuestos cada año',
      amounts: ['Primer hijo: 2.640 €', 'Segundo: 2.970 €', 'Tercero: 4.400 €', 'Cuarto y siguientes: 4.950 €', 'Por cada menor de 3 años: 3.080 € más (en el tramo estatal, 2.800 €)'],
      what: 'No es dinero que se cobre: en la parte valenciana del IRPF, una parte de vuestros ingresos no paga impuestos por cada hijo, y mientras es menor de 3 años esa parte es mayor que en la estatal.',
      requirements: ['Los mismos que el mínimo por descendiente del Estado: esta es su parte valenciana.'],
      how: ['Renta Web lo aplica cuando el bebé figura en los datos familiares de la declaración: comprobad que aparece.'],
      when: 'En cada declaración de la renta, empezando por la del año en que nace.',
      notes: ['Los mismos importes siguen en 2026 (Ley 13/1997, art. 2 bis).'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: MINIMO_CV,
      sources: [{ title: 'Agencia Tributaria · Manual de Renta 2025: mínimo personal y familiar en la Comunitat Valenciana', url: MINIMO_CV }, SOURCE_HISENDA],
    },
    {
      id: 'comunitat-valenciana-bono-infantil',
      title: 'Bono Infantil: escuela infantil 0-3 pagada por la Generalitat',
      group: 'salud',
      level: 'comunitat-valenciana',
      who: 'familia',
      amount: 'El coste de la plaza, hasta 460, 350 o 300 € al mes',
      amounts: [
        'Nacidos en 2026 (0-1 años): hasta 460 € al mes',
        'Nacidos en 2025 (1-2 años): hasta 350 € al mes',
        'Nacidos en 2024 (2-3 años): hasta 300 € al mes',
      ],
      what: 'La Generalitat paga el coste de la plaza de 0 a 3 años en escuelas infantiles municipales y en centros privados autorizados. El dinero lo recibe el centro cada mes, no la familia. En las escuelas municipales, la ayuda la pide el ayuntamiento y vosotros no pagáis la plaza.',
      requirements: [
        'Representantes legales de un hijo matriculado en primer ciclo de Educación Infantil en un centro autorizado de la Comunitat Valenciana.',
        'Nacido antes del 31 de diciembre de 2026 (o mayor, con resolución de flexibilización).',
        'Estar al corriente con Hacienda y la Seguridad Social, y mantener los requisitos todo el curso.',
        'No hay límite de renta.',
      ],
      how: [
        'En línea, con certificado digital, en la sede de la Generalitat. Hacen falta el código de matrícula que da el centro y el número SIP del bebé.',
        'Sin medios electrónicos, la puede presentar el centro con vuestra autorización, o se presenta en un registro.',
        'Consultas: bonoinfantil@gva.es.',
      ],
      documents: ['Acreditación oficial de la fecha de nacimiento', 'Tarjeta SIP de la Comunitat Valenciana', 'Código de matrícula del centro'],
      when: 'Se convoca cada curso, a mediados de julio. La del curso 2026-27: plazo ordinario cerrado el 30 de julio de 2026. La solicitud extraordinaria sigue abierta hasta el 31 de mayo de 2027, si queda presupuesto, en casos tasados: entre ellos, nacidos en 2026 después del plazo ordinario, acogimiento o guarda, traslado de residencia, incorporación de un progenitor al trabajo o discapacidad sobrevenida. La ayuda surte efecto desde el mes siguiente a la solicitud. La de 2027-28, sin publicar.',
      closed: 'Abre cada año; la de 2026-27, plazo ordinario cerrado y extraordinario abierto hasta el 31 de mayo de 2027',
      stillOpen: '2027-05-31',
      notes: [
        'Cubre el coste que declara el centro hasta el máximo mensual: lo que pase de ese precio no lo cubre.',
        'Interacciona con la deducción por guardería: si la plaza es gratis, no hay gasto que deducir.',
        'Resolución de 13 de julio de 2026, de la Conselleria de Educación, Cultura y Universidades (DOGV 10405, de 15/07/2026); Orden 14/2024.',
      ],
      applyUrl: BONO_EXTRAORDINARIA,
      applyLabel: 'Ir a la solicitud extraordinaria',
      infoUrl: BONO_CEICE,
      sources: [
        { title: 'DOGV · Resolución de 13 de julio de 2026 (Bono Infantil, curso 2026-2027)', url: BONO_DOGV },
        { title: 'Sede de la Generalitat · Bono Infantil, solicitud ordinaria', url: BONO_SEDE_FICHA },
        { title: 'Sede de la Generalitat · Bono Infantil, solicitud extraordinaria', url: BONO_EXTRAORDINARIA },
        { title: 'Conselleria de Educación · Educación Infantil primer ciclo (Bono Infantil)', url: BONO_CEICE },
        { title: 'Generalitat Valenciana · Procedimiento del Bono Infantil', url: BONO_ORDINARIA },
      ],
    },
    {
      id: 'comunitat-valenciana-familia-numerosa',
      title: 'Título de familia numerosa (Comunitat Valenciana)',
      group: 'casos',
      level: 'comunitat-valenciana',
      who: 'familia',
      amount: 'Título, gratis',
      what: 'El título que acredita que sois familia numerosa. Lo expiden las Direcciones Territoriales de Servicios Sociales, Familia e Infancia (Alicante, Castellón y Valencia).',
      requirements: [
        'Cualquier ascendiente, tutor, acogedor o guardador, u otro miembro con capacidad de obrar, puede pedirlo.',
        'Tener domicilio en la Comunitat Valenciana y ser familia numerosa según la Ley 40/2003.',
      ],
      how: ['En línea, con certificado digital o Cl@ve, o en persona en las Direcciones Territoriales.'],
      documents: ['Filiación (libro de familia)', 'Solicitud firmada y declaración responsable', 'Según el caso: ingresos, discapacidad, separación, mayores de 21 años…'],
      when: 'En cualquier momento. La renovación por cambio de circunstancias, en 3 meses.',
      notes: ['Ley 40/2003; Real Decreto 1621/2005; Decreto 14/2021, del Consell; Decreto ley 14/2025, de 26 de diciembre.'],
      applyUrl: FAMILIA_NUMEROSA,
      applyLabel: 'Ir a la sede de la Generalitat',
      infoUrl: FAMILIA_NUMEROSA,
      sources: [{ title: 'Sede de la Generalitat · Título de familia numerosa', url: FAMILIA_NUMEROSA }],
    },
    {
      id: 'comunitat-valenciana-familia-monoparental',
      title: 'Familia monoparental (Comunitat Valenciana)',
      group: 'casos',
      level: 'comunitat-valenciana',
      who: 'familia',
      amount: 'Reconocimiento, gratis',
      what: 'El reconocimiento de familia monoparental da los mismos beneficios que la familia numerosa de su categoría. Lo resuelven las Direcciones Territoriales de Servicios Sociales, Familia e Infancia.',
      requirements: [
        'Ser la persona que encabeza la familia, con hijos a cargo menores de 26 años (o con discapacidad del 33 % o más) que convivan y dependan económicamente.',
        'Residencia efectiva en la Comunitat Valenciana de todos los miembros durante los 12 meses seguidos anteriores a pedirlo.',
        'También se reconocen situaciones de monoparentalidad (custodia exclusiva, violencia de género, pareja en prisión, hospitalizada o dependiente; límite del 150 % del IPREM).',
        'Categoría especial: dos o más hijos, víctima de violencia de género con la custodia, ingresos de hasta el 100 % del IPREM por unidad de consumo, o discapacidad o incapacidad de un hijo o de quien encabeza.',
      ],
      how: ['En línea o en persona. Resolución en 6 meses; si no contestan, es que sí.'],
      documents: [
        'Libro de familia o certificado literal de nacimiento',
        'Certificados históricos de empadronamiento de 12 meses',
        'Solicitud y declaración responsable',
        'Según el caso: sentencias de custodia o pensión, discapacidad, violencia de género o ingresos',
      ],
      when: 'En cualquier momento.',
      notes: ['Se pierde al casarse o formar pareja de hecho.', 'Decreto 19/2018, de 9 de marzo, del Consell (DOGV 8260, de 23/03/2018).'],
      applyUrl: MONOPARENTAL,
      applyLabel: 'Ir a la sede de la Generalitat',
      infoUrl: MONOPARENTAL,
      sources: [{ title: 'Sede de la Generalitat · Reconocimiento de familia monoparental', url: MONOPARENTAL }],
    },
  ],
  notes: [
    {
      title: 'No hay cheque bebé',
      text: 'La Generalitat no tiene una ayuda general por nacimiento: llega por la deducción de la renta. Las ayudas por nacimiento de la dana se cerraron el 31 de enero de 2026.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria SIP y pediatra (Conselleria de Sanidad)',
      when: 'Antes, inscribir al bebé como beneficiario en el INSS (en línea o con cita). El hospital donde nace suele darle de alta en el SIP con una tarjeta provisional de 3 meses.',
      where: 'Si el hospital no lo hizo, en el centro de salud más cercano, con documentación que identifique al bebé y el documento del INSS. También existe el trámite en línea «Alta o reactivación en el SIP», con certificado digital, y se recoge en el centro de salud.',
      url: SIP_FAQ,
      source: 'GVA Sanitat · Tarjeta sanitaria, preguntas frecuentes',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, entre las 24 y las 72 horas de vida (idealmente hacia las 48) y siempre antes del alta.',
      where: 'En el hospital. La muestra se analiza en el Laboratorio de Cribado Neonatal del Hospital Universitario y Politécnico La Fe.',
      notes: 'El programa es universal y gratuito, y cubre 28 enfermedades. Si todo es normal, el resultado llega por carta; si es dudoso, os llaman para repetirla; si es sospechoso, se avisa al pediatra y a una unidad especializada. Para no hacerla hace falta la firma de los dos progenitores.',
      deadlineDays: 3,
      url: TALON,
      source: 'Conselleria de Sanidad · Programa de cribado neonatal de enfermedades congénitas',
    },
  },
  healthService: { title: 'GVA Sanitat · Tarjeta sanitaria SIP', url: SIP_FAQ },
}
