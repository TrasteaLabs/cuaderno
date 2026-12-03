import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Castilla y León: `docs/investigacion/ayudas-comunidades/castilla-y-leon.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025
 * de la Agencia Tributaria (Decreto Legislativo 1/2013); el Bono Nacimiento, el Bono Concilia, la excedencia y el
 * título de familia numerosa, de las páginas de Familia y de la sede de la Junta; la escuela infantil, del Portal de
 * Educación; los trámites de salud, de las páginas de Sacyl. Castilla y León no tiene mínimo por descendientes propio ni
 * deducción por familia monoparental.
 *
 * Fuera: la subida de la deducción por nacimiento para 2027 y la ampliación de la prueba del talón a 29 enfermedades
 * (solo en prensa, NO VERIFICADO); que no haya cambios en las deducciones de 2026 (no se pudo revisar el BOCYL entero);
 * el título de familia monoparental (proyecto de decreto sin publicar); el momento de la visita puerperal; el límite de
 * renta del Bono Concilia para familias monoparentales (la sede y la Junta dan cifras distintas); la subvención por
 * reducción de jornada (no se leyó su cuantía); el Bono Infantil (de 4 a 12 años) y los programas Conciliamos y Crecemos.
 */

const AEAT_CYL = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-castilla-leon'
const MUNICIPIOS = 'https://tributos.jcyl.es/web/es/beneficios-fiscales/poblaciones-municipios-beneficios-fiscales.html'
const TRIBUTOS = 'https://tributos.jcyl.es/web/es/beneficios-fiscales/impuesto-sobre-renta-personas.html'
const BONO_NACIMIENTO = 'https://familia.jcyl.es/web/es/bono-nacimiento.html'
const BONO_NACIMIENTO_SEDE = 'https://www.tramitacastillayleon.jcyl.es/web/jcyl/AdministracionElectronica/es/Plantilla100Detalle/1251181050732/Ayuda012/1285613048295/Propuesta'
const BONO_CONCILIA = 'https://familia.jcyl.es/web/es/bono-concilia.html'
const BONO_CONCILIA_SEDE = 'https://www.tramitacastillayleon.jcyl.es/web/jcyl/AdministracionElectronica/es/Plantilla100Detalle/1251181050732/Ayuda012/1285526808311/Propuesta'
const EXCEDENCIA = 'https://familia.jcyl.es/web/es/ayudas-reduccion-jornada-excedencia.html'
const EXCEDENCIA_SEDE = 'https://www.tramitacastillayleon.jcyl.es/web/jcyl/AdministracionElectronica/es/Plantilla100Detalle/1251181050732/Ayuda012/1285616185115/Propuesta'
const ADMISION_0_3 = 'https://www.educa.jcyl.es/es/admision-alumnado/admision-alumnado-0-3-anos'
const ADMISION_CENTROS = 'https://www.educa.jcyl.es/es/ei-ep-bach-tva-27f5b'
const FN = 'https://familia.jcyl.es/web/es/familia/titulo-familia-numerosa.html'
const FN_SEDE = 'https://www.tramitacastillayleon.jcyl.es/web/jcyl/AdministracionElectronica/es/Plantilla100Detalle/1251181050732/Tramite/1201782392242/Tramite'
const SACYL_NACER = 'https://www.saludcastillayleon.es/ventanafamilias/es/temas-interes/tramites-administrativos-nacer'
const SACYL_TARJETA = 'https://www.saludcastillayleon.es/en/serviciosonline/tarjeta-sanitaria/informacion-procedimiento'
const SACYL_TALON = 'https://www.saludcastillayleon.es/en/protege-salud/salud-infantil/programa-cribado-neonatal-enfermedades-congenitas-prueba-ta'
const SACYL_CARTERA = 'https://www.saludcastillayleon.es/institucion/en/catalogo-prestaciones/cartera-servicios/cartera-servicios-atencion-primaria/actividades-preventivas'

const HOW = ['En Renta Web, en las deducciones autonómicas de Castilla y León.']
const HOW_B5 = [...HOW, 'Hay que indicar el NIF del centro o de la empleada en el anexo B.5.']
const RESIDENCIA = 'Vivir de forma habitual en Castilla y León.'
const INCOMPATIBLE_BONO = 'Incompatible con el Bono Nacimiento por el mismo hijo: la Junta dice que hay que comparar cuál conviene.'

export const CASTILLA_Y_LEON: TerritoryContent = {
  level: 'castilla-y-leon',
  authority: 'Junta de Castilla y León',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'castilla-y-leon-bono-nacimiento',
      title: 'Bono Nacimiento (Tarjeta Familia)',
      group: 'nacer',
      level: 'castilla-y-leon',
      who: 'familia',
      amount: 'De 500 € a 2.500 € por hijo',
      amounts: [
        'Renta de hasta 40.000 €: 1.500 € el primer hijo, 2.000 € el segundo, 2.500 € el tercero y siguientes',
        'Renta de 40.001 a 60.000 €: 1.000 €, 1.500 € y 2.000 €',
        'Renta de 60.001 € o más: 500 €, 1.000 € y 1.500 €',
        'Si el hijo tiene una discapacidad del 33 % o más: el doble',
      ],
      what: 'Una tarjeta prepago, la Tarjeta Familia, a nombre del primer progenitor, para gastar en comercios de Castilla y León en productos de infancia (alimentación infantil, pañales, higiene, ropa, farmacia, ortopedia). No permite sacar efectivo. No hay límite máximo de renta: la renta solo fija el tramo.',
      requirements: [
        'Que los progenitores (o el único responsable en familias monoparentales, o la mujer víctima de violencia de género) estén empadronados en un municipio de Castilla y León en la fecha del nacimiento o la adopción, y el niño también.',
        'Estar al corriente con Hacienda y con la Seguridad Social.',
        'La renta que cuenta en la convocatoria de 2026 es la del ejercicio 2024.',
        'Una solicitud por familia: la firman los dos progenitores si los dos tienen la patria potestad.',
      ],
      how: [
        'La solicitud es obligatoria en la aplicación web de la sede electrónica.',
        'Con firma electrónica de los dos, se registra en línea. Si no, se imprime, se firma a mano y se registra en persona, en las Gerencias Territoriales de Servicios Sociales o en oficinas de registro.',
        'Información en el 012.',
      ],
      documents: ['La lista está en un PDF de la convocatoria', 'En adopciones: la resolución de adopción y el libro de familia o certificado de nacimiento'],
      when: 'Convocatoria de 2026, para nacimientos y adopciones del 1 de enero al 31 de diciembre de 2026: 3 meses desde el nacimiento o la adopción. La de 2027, sin publicar.',
      notes: [
        'Resuelven en 6 meses como máximo; si no contestan, es que no.',
        'Exenta de IRPF.',
        'Incompatible con las deducciones autonómicas por nacimiento, partos múltiples y adopción por el mismo hijo: la Junta dice que hay que comparar cuál conviene.',
        'Se duplica también como ayuda complementaria si la discapacidad se reconoce después, antes de los 5 años y dentro de los 3 meses siguientes al reconocimiento.',
        'Solo se puede renunciar si cambian las circunstancias (por ejemplo, mudarse fuera de la comunidad). Hay que guardar los tiques seis meses.',
        'Orden FAM/1972/2022, modificada por la Orden FAM/83/2024; convocatoria de 2026: Resolución de 20 de febrero de 2026 (extracto del BOCyL del 2 de marzo).',
      ],
      applyUrl: BONO_NACIMIENTO_SEDE,
      applyLabel: 'Ir a la sede de la Junta',
      infoUrl: BONO_NACIMIENTO,
      sources: [
        { title: 'Junta de Castilla y León · Familia, Bono Nacimiento', url: BONO_NACIMIENTO },
        { title: 'Junta de Castilla y León · Sede, Bono Nacimiento (convocatoria 2026)', url: BONO_NACIMIENTO_SEDE },
      ],
    },
    {
      id: 'castilla-y-leon-deduccion-nacimiento',
      title: 'Deducción de Castilla y León por nacimiento o adopción',
      group: 'renta',
      level: 'castilla-y-leon',
      who: 'ambos',
      amount: 'De 1.010 € a 3.300 € una vez',
      amounts: [
        'Primer hijo: 1.010 €; segundo: 1.475 €; tercero y siguientes: 2.351 €',
        'Municipio o entidad local menor de hasta 5.000 habitantes: 1.420 €, 2.070 € y 3.300 €',
        'Si el hijo tiene una discapacidad del 33 % o más: el doble',
      ],
      what: 'En la renta del año en que nace, la Junta descuenta una cantidad que depende del orden del hijo y de si vivís en un municipio pequeño. El orden cuenta los demás hijos de cualquiera de los dos que convivan con vosotros el 31 de diciembre.',
      requirements: [
        RESIDENCIA,
        'Hijo nacido o adoptado en el año que dé derecho al mínimo por descendientes.',
        'La ficha de la Agencia Tributaria no recoge límite de renta.',
        'Si el municipio tiene hasta 5.000 habitantes, el importe es el mayor; hay una lista de municipios y entidades locales menores excluidos en la web de tributos de la Junta.',
      ],
      how: HOW,
      when: 'En la declaración del año en que nace.',
      notes: [
        'Si los dos tenéis derecho y declaráis por separado, mitad cada uno.',
        INCOMPATIBLE_BONO,
        'Compatible con las deducciones por partos múltiples, gastos de adopción y cuidado de hijos menores.',
        'Si la discapacidad se reconoce después del año de nacimiento y antes de los 5 años, se aplica en el año del reconocimiento. Si el bebé fallece antes del 31 de diciembre, da derecho a 1.010 € aunque no haya convivencia.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CYL}/nacimiento-adopcion-hijos.html`,
      sources: [
        { title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla y León: por nacimiento o adopción de hijos', url: `${AEAT_CYL}/nacimiento-adopcion-hijos.html` },
        { title: 'Junta de Castilla y León · Tributos, Deducciones sobre la cuota íntegra autonómica en el IRPF', url: TRIBUTOS },
        { title: 'Junta de Castilla y León · Tributos, municipios y entidades locales menores', url: MUNICIPIOS },
      ],
    },
    {
      id: 'castilla-y-leon-deduccion-partos-multiples',
      title: 'Deducción de Castilla y León por partos o adopciones múltiples',
      group: 'renta',
      level: 'castilla-y-leon',
      who: 'ambos',
      amount: 'Más el 50 % o el 100 % de la de nacimiento, y 901 € dos años',
      amounts: [
        'Dos hijos: el 50 % de la deducción por nacimiento',
        'Tres o más: el 100 %',
        'Además, 901 € en cada uno de los dos años siguientes al último nacimiento o adopción',
      ],
      what: 'Si tenéis un parto o una adopción múltiple, o dos nacimientos o adopciones independientes en un plazo de 12 meses (viviendo con los dos hijos), la Junta suma a la deducción por nacimiento un porcentaje más y 901 € cada uno de los dos años siguientes.',
      requirements: [RESIDENCIA, 'Parto o adopción múltiple, o dos en 12 meses con convivencia con los dos hijos.', 'La ficha de la Agencia Tributaria no recoge límite de renta.'],
      how: HOW,
      when: 'En la declaración del año de nacimiento y en las dos siguientes (los 901 €).',
      notes: [
        'Si en un parto múltiple se cobra el Bono Nacimiento por uno o los dos hijos, no hay derecho ni a esta deducción ni a la de nacimiento.',
        'Compatible con las de nacimiento, adopción y cuidado de hijos.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CYL}/partos-adopciones-multiples.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla y León: por partos o adopciones múltiples', url: `${AEAT_CYL}/partos-adopciones-multiples.html` }],
    },
    {
      id: 'castilla-y-leon-deduccion-adopcion',
      title: 'Deducción de Castilla y León por gastos de adopción',
      group: 'renta',
      level: 'castilla-y-leon',
      who: 'ambos',
      amount: '784 € (3.625 € si es internacional)',
      amounts: ['Adopción: 784 €', 'Adopción internacional: 3.625 €'],
      what: 'Para quien adopta, una cantidad en la renta del año en que se inscribe al menor en el Registro Civil. Si varios tienen derecho, a partes iguales.',
      requirements: [RESIDENCIA, 'Inscripción de la adopción en el Registro Civil en el año.', 'La ficha de la Agencia Tributaria no recoge límite de renta.'],
      how: HOW,
      when: 'En la declaración del año en que se inscribe.',
      notes: ['Incompatible con el Bono Nacimiento y con ayudas análogas de la Junta. Compatible con las demás deducciones de familia.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CYL}/gastos-adopcion.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla y León: por gastos de adopción', url: `${AEAT_CYL}/gastos-adopcion.html` }],
    },
    {
      id: 'castilla-y-leon-deduccion-cuidado-hijos',
      title: 'Deducción de Castilla y León por cuidado de hijos menores',
      group: 'renta',
      level: 'castilla-y-leon',
      who: 'ambos',
      amount: 'Hasta 1.320 € (escuela infantil) o 322 € (empleada de hogar)',
      amounts: [
        'Escuela infantil: el 100 % de la preinscripción, la matrícula, la asistencia (horario general y ampliado) y la comida, por meses completos, hasta 1.320 €',
        'Empleada de hogar: el 30 % de lo pagado, hasta 322 €',
        'Se elige una de las dos',
      ],
      what: 'Si por trabajo dejáis a un hijo menor de 4 años al cuidado de una empleada de hogar o en una escuela infantil, la Junta deduce una parte en la renta. Es para menores de 4 años a 31 de diciembre, no de 3.',
      requirements: [
        RESIDENCIA,
        'Hijo menor de 4 años a 31 de diciembre.',
        'Que los dos trabajéis y estéis de alta en la Seguridad Social o en una mutualidad.',
        'Empleada de hogar de alta en el Sistema Especial de Empleados del Hogar, o escuela o centro infantil de Castilla y León inscrito en el Registro de centros para la conciliación.',
        'Base imponible general más la del ahorro, menos el mínimo personal y familiar, de hasta 18.900 € (individual) o 31.500 € (conjunta).',
      ],
      how: HOW_B5,
      when: 'En la renta de cada año hasta el de sus 4 años.',
      notes: [
        'Los límites de 1.320 € y 322 € son los mismos en individual y en conjunta.',
        'En la escuela infantil se restan las subvenciones recibidas y el incremento de la deducción estatal por maternidad por gastos de guardería, que también rebaja el tope de 1.320 €. La suma de deducción, incremento y ayudas no puede superar el gasto.',
        'Incompatible con ayudas autonómicas análogas para el cuidado de menores; el Bono Concilia y las ayudas por reducción de jornada y excedencia son compatibles y no cuentan para ese tope.',
        'En gananciales, mitad por cónyuge; si no, la aplica quien paga.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CYL}/cuidado-hijos-menores.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla y León: por cuidado de hijos menores', url: `${AEAT_CYL}/cuidado-hijos-menores.html` }],
    },
    {
      id: 'castilla-y-leon-deduccion-empleados-hogar',
      title: 'Deducción de Castilla y León por cuotas de la Seguridad Social de empleados del hogar',
      group: 'renta',
      level: 'castilla-y-leon',
      who: 'ambos',
      amount: 'Hasta 300 € al año',
      amounts: ['15 % de las cuotas pagadas a la Seguridad Social, hasta 300 €'],
      what: 'Si tenéis contratada a una persona empleada de hogar y un hijo menor de 4 años, la Junta deduce el 15 % de las cuotas que pagáis a la Seguridad Social por ella.',
      requirements: [
        RESIDENCIA,
        'Persona empleada en el Sistema Especial del Régimen General de empleados del hogar.',
        'Hijo menor de 4 años a 31 de diciembre por el que aplicáis el mínimo por descendientes.',
        'Base imponible total menos el mínimo personal y familiar, de hasta 18.900 € (individual) o 31.500 € (conjunta).',
      ],
      how: HOW_B5,
      when: 'En la renta de cada año en que la tengáis contratada.',
      notes: ['Incompatible con ayudas autonómicas análogas; según la Junta, el Bono Concilia no lo es.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CYL}/cuotas-seguridad-social-empleados-hogar.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla y León: por cuotas a la Seguridad Social de empleados del hogar', url: `${AEAT_CYL}/cuotas-seguridad-social-empleados-hogar.html` }],
    },
    {
      id: 'castilla-y-leon-deduccion-familia-numerosa',
      title: 'Deducción de Castilla y León por familia numerosa',
      group: 'renta',
      level: 'castilla-y-leon',
      who: 'ambos',
      amount: 'De 600 € a 2.500 € o más al año',
      amounts: [
        'General: 600 €',
        'Con cuatro descendientes: 1.500 €; con cinco: 2.500 €',
        'Por cada descendiente a partir del sexto: 1.000 € más',
        'Si el cónyuge o algún descendiente tiene una discapacidad del 65 % o más: 600 € más',
      ],
      what: 'Si sois familia numerosa con el título de Castilla y León vigente a 31 de diciembre, la Junta descuenta una cantidad en la renta.',
      requirements: [RESIDENCIA, 'Título de familia numerosa expedido por Castilla y León y vigente a 31 de diciembre. Lo aplica el miembro con quien conviven los demás.', 'La ficha de la Agencia Tributaria no recoge límite de renta.'],
      how: HOW,
      when: 'En la renta de cada año en que seáis familia numerosa.',
      notes: ['Si varios tienen derecho en declaración individual, a partes iguales; en custodia compartida, se reparte.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CYL}/familia-numerosa.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla y León: por familia numerosa', url: `${AEAT_CYL}/familia-numerosa.html` }],
    },
    {
      id: 'castilla-y-leon-bono-concilia',
      title: 'Bono Concilia (0 a 3 años)',
      group: 'nacer',
      level: 'castilla-y-leon',
      who: 'familia',
      amount: '750 € por menor',
      what: 'Ayuda de la Junta para conciliar la vida personal, familiar y laboral en el cuidado de menores de 0 a 3 años. Los requisitos de abajo son los de la convocatoria de 2025: la de 2026 no consta publicada.',
      requirements: [
        'Convocatoria de 2025: niños nacidos entre el 1 de enero de 2022 y el 31 de diciembre de 2024, empadronados en Castilla y León durante el curso 2024/2025.',
        'Los dos progenitores (o el único) de alta al menos 90 días en ese curso.',
        'Renta de 2024 (casillas 435 y 460) de hasta 55.000 €. Se descuentan 3.000 € por hijo con discapacidad del 33 % o más y 9.000 € si es del 65 % o más, y un 20 % en municipios de menos de 20.000 habitantes y en familias monoparentales, acogedoras o numerosas generales (30 % en numerosas especiales).',
      ],
      how: ['En la sede electrónica de la Junta, en el plazo de cada convocatoria.'],
      when: 'La convocatoria de 2025 se pidió hasta el 4 de julio de 2025 (extracto del BOCyL del 4 de junio). La de 2026 no consta publicada a 30 de noviembre de 2026 en la web de Familia.',
      closed: 'La de 2025, cerrada; la de 2026, sin publicar',
      notes: [
        'Compatible con la deducción por cuidado de hijos menores y con la de cuotas de empleados del hogar, y no cuenta para su tope.',
        'Bases: Orden FAM/882/2021, de 12 de julio.',
      ],
      applyUrl: BONO_CONCILIA_SEDE,
      applyLabel: 'Ir a la sede de la Junta',
      infoUrl: BONO_CONCILIA,
      sources: [
        { title: 'Junta de Castilla y León · Familia, Bono Concilia', url: BONO_CONCILIA },
        { title: 'Junta de Castilla y León · Sede, Bono Concilia (convocatoria 2025)', url: BONO_CONCILIA_SEDE },
      ],
    },
    {
      id: 'castilla-y-leon-excedencia',
      title: 'Subvención por excedencia para el cuidado de hijos',
      group: 'trabajo',
      level: 'castilla-y-leon',
      who: 'ambos',
      amount: '1.500 € por tres meses (más 1.000 € en algunas familias)',
      amounts: ['Excedencia de tres meses: 1.500 €', 'Familias numerosas, monoparentales o con acogimiento o guarda preadoptiva: 1.000 € más'],
      what: 'Ayuda de la Junta para trabajadores por cuenta ajena que piden una excedencia para cuidar de un hijo. La reducción de jornada tiene su propia ayuda, con su ficha en la web de Familia.',
      requirements: [
        'Trabajar por cuenta ajena (no autónomos) y estar empadronado en Castilla y León desde al menos el 10 de marzo de 2025, con la excedencia iniciada en 2025 (convocatoria de 2026).',
        'Para hijos menores de 3 años, que la tomen los dos progenitores, al menos mes y medio cada uno (tres meses el único progenitor en familias monoparentales).',
        'Renta de 2024 del solicitante y su pareja de hasta 36.540 € (18.270 € sin pareja).',
      ],
      how: ['En la sede electrónica de la Junta, en el plazo de cada convocatoria.'],
      when: 'Abre cada año. La de 2026 fue del 11 de marzo al 30 de abril de 2026. La de 2027, sin publicar.',
      closed: 'Abre cada año; la de 2026, cerrada',
      notes: ['Orden FAM/1454/2023, de 18 de diciembre; convocatoria de 2026: Resolución de 5 de marzo de 2026 (extracto del BOCyL del 10 de marzo).'],
      applyUrl: EXCEDENCIA_SEDE,
      applyLabel: 'Ir a la sede de la Junta',
      infoUrl: EXCEDENCIA,
      sources: [
        { title: 'Junta de Castilla y León · Familia, Ayudas por reducción de jornada y excedencia', url: EXCEDENCIA },
        { title: 'Junta de Castilla y León · Sede, Subvención por excedencia', url: EXCEDENCIA_SEDE },
      ],
    },
    {
      id: 'castilla-y-leon-escuela-infantil',
      title: 'Primer ciclo de Educación Infantil gratis (0 a 3 años)',
      group: 'salud',
      level: 'castilla-y-leon',
      who: 'familia',
      amount: 'Escolaridad gratis; comedor aparte',
      what: 'En las escuelas infantiles de la Junta, en las municipales adheridas y en los centros privados adheridos, el primer ciclo de Educación Infantil es gratis a todas las edades (0-1, 1-2 y 2-3). La gratuidad es del servicio educativo: el comedor se paga aparte, con precios públicos, exenciones y ayudas en centros privados y municipales adheridos.',
      requirements: [
        'Una solicitud por niño en el proceso de admisión, que puede incluir centros de la Junta y adheridos.',
        'Solo hace falta para entrar en un centro nuevo: quien sigue en el suyo renueva de oficio.',
        'La admisión 0-3 no reserva plaza para 3-6.',
      ],
      how: ['En el proceso de admisión de cada año, en el Portal de Educación. Una vez empezado el curso, en la Dirección Provincial de Educación.'],
      when: 'Cada año, en marzo y abril. La de 2026-27: solicitudes del 17 de marzo al 8 de abril, listas el 23 de junio, matrícula del 24 al 30 de junio y periodo extraordinario del 14 de julio al 28 de agosto de 2026 (también para los nacidos entre el 1 de junio y el 30 de septiembre). La de 2027-28: marzo y abril de 2027, con las fechas por fijar.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: ['Decreto 52/2018, de 27 de diciembre; Orden EDU/95/2022, de 14 de febrero. Comedor: Orden EDU/1859/2022, modificada por la Orden EDU/505/2025.'],
      applyUrl: ADMISION_0_3,
      applyLabel: 'Ver la admisión',
      infoUrl: ADMISION_0_3,
      sources: [
        { title: 'Junta de Castilla y León · Portal de Educación, Admisión del alumnado 0-3 años', url: ADMISION_0_3 },
        { title: 'Junta de Castilla y León · Portal de Educación, Admisión en centros que imparten el primer ciclo de educación infantil', url: ADMISION_CENTROS },
      ],
    },
    {
      id: 'castilla-y-leon-familia-numerosa',
      title: 'Título de familia numerosa (Castilla y León)',
      group: 'casos',
      level: 'castilla-y-leon',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. Lo reconoce la Consejería de Familia, en las secciones de Familia de las Gerencias Territoriales de Servicios Sociales.',
      requirements: ['Ser familia numerosa según la Ley 40/2003 y vivir en Castilla y León.'],
      how: [
        'Todo el año, en la aplicación «Gestión familias» de la sede, con firma electrónica.',
        'O se guarda en línea y se registra en persona, con el anexo «Modelo de firmas» firmado por todos los mayores de 14 años.',
        'Los carnés individuales se emiten solos.',
      ],
      when: 'Cuando lo necesitéis. Los cambios (un nacimiento, por ejemplo) se comunican en 3 meses; la renovación se pide en los 3 meses anteriores a la caducidad. El plazo de resolución no está claro: la ficha dice un mes y el decreto de 2025 podría haberlo cambiado.',
      notes: ['Decreto 1/2025, de 23 de enero; Ley 40/2003 y Real Decreto 1621/2005.'],
      applyUrl: FN_SEDE,
      applyLabel: 'Ir a la sede de la Junta',
      infoUrl: FN,
      sources: [
        { title: 'Junta de Castilla y León · Familia, Título de familia numerosa', url: FN },
        { title: 'Junta de Castilla y León · Sede, Título de Familia Numerosa', url: FN_SEDE },
      ],
    },
  ],
  notes: [
    {
      title: 'Conviene saber',
      text: 'Bono Nacimiento y deducción por nacimiento no se pueden sumar por el mismo hijo: hay que comparar cuál conviene. Castilla y León no tiene deducción propia por familia monoparental ni título de familia monoparental publicado.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (Sacyl)',
      when: 'Primero, el alta del bebé en la Seguridad Social como beneficiario de uno de vosotros.',
      where: 'En el centro de salud que corresponde a vuestro domicilio, con el documento de alta: se rellena la solicitud de la Tarjeta Individual Sanitaria y se pide el pediatra. La copia sellada de la solicitud sirve para recibir asistencia hasta que llega la tarjeta, que es gratuita. Por internet solo se gestionan duplicados y cambios, no la primera tarjeta.',
      url: SACYL_NACER,
      source: 'Sacyl · Trámites administrativos al nacer, y Tarjeta sanitaria: información y procedimiento',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, al tercer día, entre las 48 y las 72 horas de vida. El cribado auditivo, antes del alta del hospital.',
      where: 'En el hospital. La prueba del talón es voluntaria y gratuita, y la madre, el padre o el tutor firman el consentimiento. Si el cribado auditivo no se pudo hacer allí, hay que contactar con el servicio de Otorrinolaringología del hospital.',
      notes: 'La prueba del talón busca 20 enfermedades y se analiza en el laboratorio de cribado neonatal del Centro de Hemoterapia y Hemodonación de Castilla y León. Si hace falta repetirla, avisan por teléfono o carta para ir al centro de salud. Si todo es normal, llega una carta unos 20 días después; si no llega, el teléfono es 983 418 823, extensión 89675 (lunes a viernes, de 11 a 14 h). En el cribado auditivo, una sonda en el oído mientras el bebé duerme o está tranquilo; si no lo pasa, se repite antes del mes de vida (no significa que haya sordera), y se anota con un sello en el Documento de Salud Infantil.',
      deadlineDays: 3,
      url: SACYL_TALON,
      source: 'Sacyl · Programa de cribado neonatal de enfermedades congénitas en prueba de talón, y Detección precoz de la hipoacusia infantil',
    },
    'visita-puerperal': {
      title: 'Primera revisión del recién nacido',
      when: 'La cartera de servicios de Atención Primaria fija al menos una revisión en los primeros 15 días.',
      where: 'Vuestro centro de salud.',
      notes: 'La cartera de servicios incluye la visita puerperal dentro de la atención al embarazo, pero la página no dice cuándo es ni si es en casa.',
      deadlineDays: 15,
      url: SACYL_CARTERA,
      source: 'Sacyl · Cartera de servicios de Atención Primaria, actividades preventivas',
    },
  },
  healthService: { title: 'Sacyl · Tarjeta sanitaria', url: SACYL_TARJETA },
}
