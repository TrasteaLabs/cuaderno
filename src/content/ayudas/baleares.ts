import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Illes Balears: `docs/investigacion/ayudas-comunidades/baleares.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones y el mínimo por descendientes
 * salen del Manual de Renta 2025 de la Agencia Tributaria; el anticipo de la deducción por nacimiento, de la Orden
 * 37/2024 (BOIB); la gratuidad de la escoleta, del Decreto-ley 5/2023 (BOE) y de la Conselleria d'Educació; los
 * títulos, del IMAS (Mallorca).
 *
 * Fuera: las ayudas por parto múltiple o adopción del artículo 20 de la Llei 8/2018 (la ley manda convocarlas cada
 * año, pero no se ha encontrado ninguna convocatoria, ni su cuantía ni su plazo); la subida de la deducción por
 * nacimiento a 900, 1.200, 1.500 y 1.800 € (solo prensa, con versiones contradictorias); el mínimo del contribuyente
 * (dos páginas del manual dan cifras distintas); y de salud, la tarjeta del recién nacido y el pediatra, cuándo se
 * hace la prueba del talón, el cribado auditivo, la visita puerperal y las revisiones (sin página de IB-Salut). Los
 * títulos de Menorca, Eivissa y Formentera tampoco se abrieron: solo hay el de Mallorca.
 */

const AEAT_BAL = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-illes-balears'
const CUADRO_MINIMOS = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c14-adecuacion-impuesto-circunstancias-personales/minimo-autonomico-personal-familiar/cuadro-minimos-personales-familiares-estatal-autonomicos.html'
const SEDE_ATIB = 'https://sede.atib.es/'
const ORDEN_ANTICIPO = 'https://www.atib.es/normas/OrdreDAIRPFs.pdf'
const DECRETO_LEY_GRATUIDAD = 'https://www.boe.es/buscar/doc.php?id=BOE-A-2023-24417'
const ESCOLARIZACION_FUERA_PLAZO = 'https://www.caib.es/sites/escolaritzacio03/ca/solalicitud_fora_de_termini/'
const ESCOLARIZACION_NORMATIVA = 'https://www.caib.es/sites/escolaritzacio03/ca/normativa/'
const LLEI_FAMILIES = 'https://www.caib.es/sites/institutestudisautonomics/f/310266'
const IMAS = 'https://www.imasmallorca.net/familias-numerosas-y-familias-monoparentales/'
const TSI = 'https://www.ibsalut.es/ciutadania-ca/targeta-sanitaria-individual-tsi'
const DECRETO_TALON =
  'https://www.caib.es/sites/instruccionsicirculars/es/n/decreto_492024_de_22_de_noviembre_por_el_que_se_establece_la_prestacian_sanitaria_complementaria_del_programa_de_cribado_neonatal_de_enfermedades_endocrino-metabalicas_de_las_illes_balears/'

const HOW = (name: string) => [`En Renta Web, en las deducciones autonómicas de las Illes Balears, «${name}».`]
const ORDEN_HIJO = 'El orden cuenta los hijos, naturales y adoptivos, que conviven con vosotros y dan derecho al mínimo por descendientes a 31 de diciembre.'

export const BALEARES: TerritoryContent = {
  level: 'baleares',
  authority: 'Govern de les Illes Balears',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'baleares-deduccion-nacimiento',
      title: 'Deducción balear por nacimiento',
      group: 'renta',
      level: 'baleares',
      who: 'ambos',
      amount: 'De 800 € a 1.400 € por hijo',
      amounts: ['Primer hijo: 800 €', 'Segundo: 1.000 €', 'Tercero: 1.200 €', 'Cuarto y siguientes: 1.400 €', 'Si se pasa del límite de renta (abajo): el 50 %'],
      what: 'En la renta del año en que nace, las Illes Balears descuentan una cantidad por hijo según su orden. Se puede cobrar por adelantado (ficha siguiente). Si la cuota no llega para aplicarla entera, se puede pedir el resto.',
      requirements: [
        'Haber sido residente fiscal en las Illes Balears el año anterior al del nacimiento.',
        'Que el hijo dé derecho al mínimo por descendientes.',
        ORDEN_HIJO,
        'Base imponible general y del ahorro (casillas 0435 y 0460) de hasta 52.800 € en individual o 84.480 € en conjunta; 63.360 € y 101.376 € en familias numerosas o monoparentales con dos o más hijos. Por encima, se aplica el 50 %.',
      ],
      how: HOW('Por nacimiento'),
      when: 'En la declaración del año en que nace, o por adelantado en los 15 días hábiles siguientes al nacimiento.',
      notes: [
        'Si los dos tenéis derecho y no declaráis en conjunta, cada uno aplica el 50 %; si el número de hijos previos es distinto, cada uno aplica la mitad de lo que le correspondería.',
        'Se aplica antes que las demás deducciones autonómicas. Si la cuota no llega, se pide el resto con el modelo IB52 desde el día siguiente al fin del plazo de la renta hasta el 30 de septiembre de ese año; lo cobrado así es una prestación pública por nacimiento, exenta.',
        'No se suma a otras ayudas o prestaciones públicas que la Comunidad dé por el nacimiento.',
        'En la declaración, los datos pasan al anexo B.13.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_BAL}/nacimiento.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Illes Balears: por nacimiento', url: `${AEAT_BAL}/nacimiento.html` }],
    },
    {
      id: 'baleares-anticipo-nacimiento',
      title: 'Cobrar por adelantado la deducción balear por nacimiento (modelo IB50)',
      group: 'nacer',
      level: 'baleares',
      who: 'ambos',
      amount: 'La de la deducción: de 800 € a 1.400 €',
      amounts: [
        'Primer hijo: 800 €; segundo: 1.000 €; tercero: 1.200 €; cuarto y siguientes: 1.400 €, repartidos entre los dos progenitores',
        'Familia monoparental: el 100 %',
        'Pago por transferencia a una cuenta española (IBAN que empiece por ES) a nombre de quien lo pide',
      ],
      what: 'Es la forma de cobrar la deducción por nacimiento sin esperar a la renta: en la práctica, el cheque bebé de las Illes Balears. Cada progenitor con derecho pide el suyo, una solicitud por recién nacido.',
      requirements: [
        'Haber sido residente fiscal en las Illes Balears el año anterior al nacimiento.',
        'Para el anticipo no se mira el límite de renta, pero sí después, en la declaración del año del nacimiento.',
        'En parto múltiple, una solicitud por cada hijo, numerados en orden.',
        'Con dos progenitores, el abono se reparte según el orden que el hijo tenga para cada uno.',
      ],
      how: [
        'En la sede electrónica de la Agencia Tributaria de las Illes Balears (ATIB), módulo «deducción autonómica del IRPF por nacimiento: abono y reintegro», con DNI electrónico, certificado o Cl@ve.',
        'O en papel, en el registro de la ATIB.',
      ],
      documents: [
        'Ninguno, si autorizáis a la ATIB a consultar los datos',
        'Si no: la declaración de la renta del año anterior (o el certificado de imputaciones y de residencia fiscal de la Agencia Tributaria, si no estabais obligados)',
        'Certificado de nacimiento',
      ],
      when: 'Hay que pedirlo en los 15 días hábiles siguientes al nacimiento. Fuera de plazo se deniega automáticamente, pero conserváis la deducción en la declaración.',
      notes: [
        'Se regulariza en la declaración del año del nacimiento. Si perdéis el derecho (pasaros de renta, perder el mínimo por descendientes, mudaros fuera de las Illes Balears, no presentar la declaración, cobrar ayudas autonómicas por nacimiento…) y no se regulariza en la renta, se devuelve con el modelo IB51 en el mes siguiente al fin del plazo de la renta.',
        'Orden 37/2024, de 21 de octubre (BOIB n.º 139, de 24-10-2024), en vigor desde el 1 de noviembre de 2024.',
      ],
      applyUrl: SEDE_ATIB,
      applyLabel: 'Ir a la sede de la ATIB',
      infoUrl: ORDEN_ANTICIPO,
      sources: [{ title: 'BOIB · Orden 37/2024, de abono anticipado de la deducción autonómica por nacimiento', url: ORDEN_ANTICIPO }],
    },
    {
      id: 'baleares-deduccion-adopcion',
      title: 'Deducción balear por adopción',
      group: 'renta',
      level: 'baleares',
      who: 'ambos',
      amount: 'De 800 € a 1.400 € por hijo',
      amounts: ['Primer hijo: 800 €', 'Segundo: 1.000 €', 'Tercero: 1.200 €', 'Cuarto y siguientes: 1.400 €'],
      what: 'En la renta del año en que adoptáis, las Illes Balears descuentan una cantidad por hijo según su orden, como en la deducción por nacimiento.',
      requirements: [
        'Que la adopción se inscriba en el Registro Civil en el mismo año. No vale la adopción del hijo del cónyuge o de la pareja de hecho.',
        ORDEN_HIJO,
        'Base imponible general y del ahorro (casillas 0435 y 0460) de hasta 33.000 € en individual o 52.800 € en conjunta; 39.600 € y 63.360 € en familias numerosas o monoparentales con dos o más hijos.',
      ],
      how: HOW('Por adopción'),
      when: 'En la declaración del año en que adoptáis.',
      notes: [
        'Si los dos tenéis derecho y no declaráis en conjunta, 50 % cada uno. Si la cuota no llega, se puede pedir el abono del resto (exento).',
        'No se suma a las ayudas autonómicas por nacimiento.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_BAL}/adopcion.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Illes Balears: por adopción', url: `${AEAT_BAL}/adopcion.html` }],
    },
    {
      id: 'baleares-deduccion-conciliacion',
      title: 'Deducción balear por gastos de hijos menores de 6 años (conciliación)',
      group: 'renta',
      level: 'baleares',
      who: 'ambos',
      amount: 'Hasta 660 € al año (900 € en algunos casos)',
      amounts: [
        'General: 40 % de lo pagado en el año, hasta 660 €',
        '50 % hasta 900 € si a 31 de diciembre tenéis menos de 36 años, una discapacidad del 33 % o más, derecho al mínimo por discapacidad de ascendientes o descendientes, sois familia numerosa o monoparental con dos o más hijos, o autónomos de alta al menos 183 días del año',
      ],
      what: 'En la renta, una parte de lo que pagáis por un hijo menor de 6 años mientras trabajáis: la escuela infantil o guardería (0 a 3 años), la custodia, el comedor y las extraescolares en centros educativos (3 a 6) o una persona contratada para cuidarlo.',
      requirements: [
        'Trabajar (rendimientos del trabajo o de actividades económicas) y pagar los gastos de un hijo menor de 6 años. La persona contratada, de alta como empleada de hogar.',
        'Pago con tarjeta, transferencia, cheque nominativo o ingreso en cuenta.',
        'Base imponible general y del ahorro (casillas 0435 y 0460) de hasta 33.000 € en individual o 52.800 € en conjunta. Familia numerosa general o monoparental: 39.600 € y 63.360 €. Familia numerosa especial: 42.900 € y 68.640 €.',
      ],
      how: HOW('Por gastos relativos a los descendientes o acogidos menores de seis años por motivos de conciliación'),
      when: 'En la renta de cada año con estos gastos.',
      notes: [
        'Si dos tenéis derecho y declaráis por separado, el límite se reparte a partes iguales. El límite se prorratea por días el año del nacimiento y el año en que cumple 6.',
        'No se suma a la deducción por gastos de personas mayores de 65 años o con discapacidad.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_BAL}/gastos-descendientes-acogidos-menores-seis-conciliacion.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Illes Balears: por gastos de descendientes o acogidos menores de seis años por motivos de conciliación', url: `${AEAT_BAL}/gastos-descendientes-acogidos-menores-seis-conciliacion.html` }],
    },
    {
      id: 'baleares-deduccion-discapacidad',
      title: 'Deducción balear por discapacidad del declarante o de un hijo',
      group: 'renta',
      level: 'baleares',
      who: 'ambos',
      amount: '88 € o 165 € por persona',
      amounts: ['Discapacidad física o sensorial del 33 % al 65 %: 88 €', 'Física o sensorial del 65 % o más: 165 €', 'Psíquica del 33 % o más: 165 €'],
      what: 'En la renta, una cantidad por cada persona de la unidad familiar con discapacidad reconocida, incluidos los hijos.',
      requirements: ['Residir en las Illes Balears y tener la discapacidad reconocida.', 'Base imponible general y del ahorro (casillas 0435 y 0460) de hasta 33.000 € en individual o 52.800 € en conjunta.'],
      how: HOW('Para los declarantes con discapacidad física, psíquica o sensorial o con descendientes con esta condición'),
      when: 'En la renta de cada año.',
      notes: ['Con declaración individual, cada cónyuge con derecho al mínimo por descendientes la aplica entera.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_BAL}/declarantes-discapacidad-descendientes-condicion.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Illes Balears: para declarantes con discapacidad o con descendientes con esta condición', url: `${AEAT_BAL}/declarantes-discapacidad-descendientes-condicion.html` }],
    },
    {
      id: 'baleares-minimo-descendientes',
      title: 'Mínimo por descendiente, tramo balear',
      group: 'renta',
      level: 'baleares',
      who: 'ambos',
      amount: 'Menos impuestos cada año',
      amounts: ['Primer hijo: 2.400 €', 'Segundo: 2.970 €', 'Tercero: 4.400 €', 'Cuarto y siguientes: 4.950 €', 'Por cada menor de 3 años: 2.800 € más'],
      what: 'No es dinero que se cobre: en la parte balear del IRPF, una parte de vuestros ingresos no paga impuestos por cada hijo. El primero y el aumento por menor de 3 años coinciden con los del Estado; del segundo al cuarto, los importes son un 10 % más altos.',
      requirements: ['Los mismos que el mínimo por descendiente del Estado: esta es su parte balear.'],
      how: ['Renta Web lo aplica cuando el bebé figura en los datos familiares de la declaración: comprobad que aparece.'],
      when: 'En cada declaración de la renta, empezando por la del año en que nace.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: CUADRO_MINIMOS,
      sources: [{ title: 'Agencia Tributaria · Manual de Renta 2025: cuadro comparativo de mínimos personales y familiares', url: CUADRO_MINIMOS }],
    },
    {
      id: 'baleares-escoleta-gratuita',
      title: 'Escoleta gratis: cuatro horas al día (0 a 3 años)',
      group: 'salud',
      level: 'baleares',
      who: 'familia',
      amount: '4 horas al día gratis, 10 meses al año',
      amounts: ['Gratis: un mínimo de 4 horas diarias de escolarización básica, sin comidas, de septiembre a junio, entre las 8:00 y las 14:00', 'Se puede cobrar lo que uséis por encima: más horas, comedor'],
      what: 'En las escoletes de la red pública y en las privadas de la red complementaria (con convenio o concierto), los tres cursos del primer ciclo tienen gratis un mínimo de 4 horas al día. La cuota del centro tiene que indicar qué tramo es gratuito.',
      requirements: [
        'Una plaza en una escoleta pública o de la red complementaria. En las privadas que no están en esa red no se aplica.',
        'Admisión del curso 2026-27: los nacidos en 2026 van a primero, en 2025 a segundo y en 2024 a tercero.',
      ],
      how: [
        'Proceso ordinario: solicitud por internet, con hasta 10 centros.',
        'Fuera de plazo: en la oficina de escolarización o por internet con Cl@ve o GestIB. En primer curso (nacidos en 2026), hay que tener 17 semanas cumplidas antes del 7 de enero y no haber participado en el ordinario; se ordena por baremo. En segundo y tercero, por orden de llegada.',
      ],
      when: 'Cada año. La del curso 2026-27: ordinario del 13 al 21 de abril de 2026; fuera de plazo, en seis rondas, la última del 10 al 30 de noviembre de 2026, con llamadas del 9 al 11 de diciembre. La del 2027-28, sin publicar.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: [
        'Decreto-ley 5/2023, de 28 de agosto (BOIB n.º 120, de 29-08-2023), en vigor desde el 1 de septiembre de 2023.',
        'Contacto de la Conselleria: Servei d’Escolarització 0-3, esco03@ibeducacio.eu, 971 176 104.',
      ],
      applyUrl: ESCOLARIZACION_FUERA_PLAZO,
      applyLabel: 'Ver la admisión',
      infoUrl: ESCOLARIZACION_NORMATIVA,
      sources: [
        { title: 'BOE · Decreto-ley 5/2023, de medidas urgentes en el ámbito educativo y en el sanitario', url: DECRETO_LEY_GRATUIDAD },
        { title: 'Conselleria d’Educació · Escolarització 0-3, solicitud fuera de plazo', url: ESCOLARIZACION_FUERA_PLAZO },
        { title: 'Conselleria d’Educació · Escolarització 0-3, normativa', url: ESCOLARIZACION_NORMATIVA },
      ],
    },
    {
      id: 'baleares-familia-numerosa',
      title: 'Título de familia numerosa (Mallorca)',
      group: 'casos',
      level: 'baleares',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En las Illes Balears no lo da el Govern, sino el consell insular de la isla donde estáis empadronados; aquí, el de Mallorca (IMAS). En Menorca, Eivissa y Formentera lo da su consell.',
      requirements: [
        'Ser familia numerosa según la ley estatal (Ley 40/2003). En las Illes Balears también lo son las familias monoparentales con un hijo con discapacidad del 33 % o más.',
        'Estar empadronados en la isla.',
      ],
      how: [
        'En Mallorca, con cita previa en la web del IMAS o en el 900 100 444 (de lunes a viernes, de 9 a 14 h), o por la sede del Consell de Mallorca.',
        'Llevad toda la documentación: el IMAS no puede consultar datos de otras administraciones.',
      ],
      when: 'Cuando lo necesitéis.',
      notes: ['Ley 40/2003; Real Decreto 1621/2005; Decreto 28/2020, de 21 de septiembre.'],
      infoUrl: IMAS,
      sources: [{ title: 'IMAS · Familias numerosas y familias monoparentales', url: IMAS }],
    },
    {
      id: 'baleares-familia-monoparental',
      title: 'Título de familia monoparental (Mallorca)',
      group: 'casos',
      level: 'baleares',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título propio de las Illes Balears para familias monoparentales. Lo expide el consell insular de la isla; aquí, el de Mallorca (IMAS), con el mismo canal de cita que el de familia numerosa. Con dos o más hijos, se equiparan a familia numerosa en las ayudas y exenciones autonómicas.',
      requirements: [
        'Uno o más hijos que dependen económicamente de una sola persona (progenitora, tutora, acogedora o adoptante) con quien conviven. Cuenta también, por ejemplo, si el progenitor vive con otras personas con las que no tiene relación de pareja, si no cobra la pensión de alimentos fijada por un juez y lo ha denunciado o reclamado, o si ha habido abandono de familia.',
        'Hijos menores de 21 años (25 si estudian) o con discapacidad. Todos, residentes en las Illes Balears.',
        'Categoría general (un hijo) y especial (más de uno, o uno con discapacidad del 33 % o más).',
      ],
      how: ['En Mallorca, con cita previa en la web del IMAS o en el 900 100 444, o por la sede del Consell de Mallorca.'],
      when: 'Cuando lo necesitéis.',
      notes: ['Llei 8/2018, de 31 de julio, de suport a les famílies, artículo 7; Decreto 28/2020, de 21 de septiembre.'],
      infoUrl: IMAS,
      sources: [
        { title: 'IMAS · Familias numerosas y familias monoparentales', url: IMAS },
        { title: 'Govern de les Illes Balears · Llei 8/2018, de suport a les famílies (versión consolidada)', url: LLEI_FAMILIES },
      ],
    },
  ],
  notes: [
    {
      title: 'La deducción por nacimiento hace de cheque bebé',
      text: 'Las Illes Balears no dan otra ayuda directa por nacimiento: la deducción por nacimiento se puede cobrar por adelantado, pidiéndola en los 15 días hábiles siguientes al nacimiento, y la ley la declara incompatible con otras ayudas autonómicas por nacimiento.',
    },
  ],
  procedures: {
    'cribados-neonatales': {
      notes: 'Las Illes Balears añaden 33 enfermedades endocrino-metabólicas a las 7 de la cartera común del Sistema Nacional de Salud: la prueba del talón busca 40 en total, desde el 24 de noviembre de 2024. El decreto no dice cuándo se hace: preguntadlo en la maternidad al dar el alta.',
      url: DECRETO_TALON,
      source: 'Govern de les Illes Balears · Decreto 49/2024, de 22 de noviembre, del cribado neonatal',
    },
  },
  healthService: { title: 'IB-Salut · Tarjeta sanitaria individual', url: TSI },
}
