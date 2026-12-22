import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * La Rioja: `docs/investigacion/ayudas-comunidades/la-rioja.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025
 * de la Agencia Tributaria (Ley 10/2017), contrastadas con la página de deducciones para familias del Gobierno de La
 * Rioja; el Bono Infantil y la plaza en la escuela infantil, de la oficina electrónica y las páginas de Educación; los
 * trámites de salud, de Rioja Salud. La Rioja solo cambia el mínimo por descendientes de las personas con discapacidad:
 * el ordinario y el aumento por menor de 3 años son los estatales.
 *
 * Fuera: la deducción por acogimiento familiar (no es por nacimiento y no se leyó su ficha); una ayuda directa por
 * nacimiento (no se encontró ninguna y no se pudo buscar en el BOR: NO VERIFICADO que no exista); si la deducción del
 * 20 % y la del 30 % se pueden sumar (el manual no lo dice); los cambios de 2027; la asignación de pediatra y los papeles
 * de la tarjeta del recién nacido; la prueba y el momento del cribado auditivo; la visita puerperal y el calendario de
 * revisiones del niño sano (NO VERIFICADOS).
 */

const AEAT_RIO = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-rioja'
const DEDUCCIONES_FAMILIAS = 'https://www.larioja.org/servicios-sociales/es/haz-gestiones/familia-menores-cd015/deducciones-fiscales-familias-deducciones-fiscales-dirigida'
const BONO_FICHA = 'https://www.larioja.org/educacion/es/oficina-electronica?web=110&proc=24555'
const BONO_BOR = 'https://ias1.larioja.org/boletin/Bor_Boletin_visor_Servlet?referencia=40818678-1-PDF-577926'
const BONO_BDNS = 'https://www.infosubvenciones.es/bdnstrans/GE/es/convocatoria/911024'
const ESCOLARIZACION = 'https://www.larioja.org/edu-alumnos-familia/es/informacion/proceso-escolarizacion-primer-ciclo-educacion-infantil'
const CALENDARIO = 'https://www.larioja.org/edu-alumnos-familia/es/informacion/calendario-proceso-escolarizacion-primer-ciclo-educacion-in'
const FAMILIA_NUMEROSA = 'https://web.larioja.org/oficina-electronica/tramite?n=00438'
const FAMILIAS_NUMEROSAS_INFO = 'https://www.larioja.org/servicios-sociales/es/haz-gestiones/familia-menores-cd015/familias-numerosas-cda77'
const MONOPARENTAL = 'https://web.larioja.org/oficina-electronica/tramite?n=25422'
const MONOPARENTAL_INFO = 'https://www.larioja.org/servicios-sociales/es/haz-gestiones/familia-menores-cd015/familias-monoparentales'
const TARJETA = 'https://www.riojasalud.es/ciudadanos/informacion/tarjeta-sanitaria'
const CRIBADO = 'https://www.riojasalud.es/escuela-salud/cuida-tu-salud/prevencion/recomendaciones/programa-de-cribado-neonatal'

const HOW = (name: string) => [`En Renta Web, en las deducciones autonómicas de La Rioja, «${name}».`]
const SOURCE_FAMILIAS = { title: 'Gobierno de La Rioja · Servicios Sociales, Deducciones fiscales para familias', url: DEDUCCIONES_FAMILIAS }
const LIMITE_ESCUELA =
  'Que la base liquidable general (casilla 0500) no pase de 18.030 € en individual o 30.050 € en conjunta, y la base liquidable del ahorro (casilla 0510), de 1.800 €.'
const PEQUENOS_MUNICIPIOS =
  'Vivir a 31 de diciembre en un pequeño municipio de la lista de un anexo de la Ley 10/2017 (actualizado por la Ley 9/2025 para 2026; la Consejería podrá cambiarlo por resolución).'

export const LA_RIOJA: TerritoryContent = {
  level: 'la-rioja',
  authority: 'Gobierno de La Rioja',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'la-rioja-deduccion-nacimiento',
      title: 'Deducción riojana por nacimiento o adopción',
      group: 'renta',
      level: 'la-rioja',
      who: 'ambos',
      amount: 'De 600 € a 900 €, una vez',
      amounts: ['Primer hijo: 600 €', 'Segundo: 750 €', 'Tercero y siguientes: 900 €', 'Nacimiento o adopción múltiples: 60 € más por hijo'],
      what: 'En la declaración de la renta del año en que nace, La Rioja descuenta una cantidad según el orden del hijo. Para el orden se cuentan todos los hijos, convivan o no con vosotros.',
      requirements: ['Convivir con el hijo nacido o adoptado en el año, a 31 de diciembre.', 'El manual de la Agencia Tributaria no señala límite de renta.'],
      how: HOW('Por nacimiento y adopción de hijos'),
      when: 'En la declaración del año en que nace. Solo se aplica ese año.',
      notes: [
        'Si tributáis por separado, a partes iguales; en conjunta, el importe entero.',
        'Si cada progenitor tiene distinto número de hijos previos, cada uno aplica la suya (ejemplo del manual: 600 € para una persona y 750 € para la otra; por separado, 300 € y 375 €; en conjunta, 675 €).',
        'Ley 10/2017, art. 32.1.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_RIO}/nacimiento-adopcion-hijos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, La Rioja: por nacimiento y adopción de hijos', url: `${AEAT_RIO}/nacimiento-adopcion-hijos.html` }, SOURCE_FAMILIAS],
    },
    {
      id: 'la-rioja-deduccion-escuela-infantil',
      title: 'Deducción riojana por escuela infantil (0 a 3 años), en cualquier municipio',
      group: 'renta',
      level: 'la-rioja',
      who: 'ambos',
      amount: '20 % del gasto, hasta 600 € al año por hijo',
      what: 'En la renta, el 20 % de lo que pagáis y no os subvencionan por la preinscripción, la matrícula, la asistencia (horario general o ampliado) y la alimentación en una escuela o centro de educación infantil de La Rioja.',
      requirements: [
        'Residir en La Rioja y convivir con el hijo a 31 de diciembre, con derecho al mínimo por descendientes por él (en custodia compartida basta con tener derecho al mínimo).',
        'Que esté matriculado en una escuela o centro de educación infantil de cualquier municipio de La Rioja.',
        LIMITE_ESCUELA,
      ],
      how: [...HOW('Por hijo de 0 a 3 años en escuelas infantiles'), 'Se pone el NIF de la escuela en la casilla 1076 del anexo B.7.'],
      when: 'En la renta de cada año en que vaya a la escuela infantil. Si cumple 3 años en el año, cuentan los gastos hasta el mes anterior.',
      notes: [
        'Solo cuenta lo que no está subvencionado: con el Bono Infantil, lo que pagáis por encima del bono (horas extra, comedor no cubierto).',
        'No cuentan los gastos que paga la empresa como retribución en especie exenta.',
        'Con declaraciones individuales, a partes iguales entre los progenitores.',
        'El manual no dice si se puede sumar a la deducción del 30 % de los pequeños municipios.',
        'Ley 10/2017, art. 32.6.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_RIO}/hijo-0-3-anos-escuelas-inf.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, La Rioja: por hijo de 0 a 3 años en escuelas infantiles', url: `${AEAT_RIO}/hijo-0-3-anos-escuelas-inf.html` }],
    },
    {
      id: 'la-rioja-deduccion-guarderia-pequenos-municipios',
      title: 'Deducción riojana del 30 % por escuela infantil o cuidador (0 a 3 años), en pequeños municipios',
      group: 'renta',
      level: 'la-rioja',
      who: 'ambos',
      amount: '30 % del gasto, hasta 600 € al año por hijo',
      what: 'En la renta, el 30 % de lo que pagáis y no os subvencionan por una escuela infantil o por una persona que cuide al bebé, si vivís en un pequeño municipio de La Rioja.',
      requirements: [
        PEQUENOS_MUNICIPIOS,
        'Convivir con el menor de 3 años y tener derecho al mínimo por descendientes.',
        'Que los progenitores trabajéis fuera de casa (por cuenta propia o ajena) mientras el bebé está escolarizado o cuidado.',
        'El bebé, matriculado al menos media jornada en una escuela infantil de La Rioja, o cuidado por una persona con contrato y de alta en la Seguridad Social como empleada del hogar.',
        LIMITE_ESCUELA,
      ],
      how: [...HOW('Gastos en escuelas infantiles, centros infantiles o personal contratado'), 'Se pone el código del municipio en la casilla 1071 y el NIF del centro o de la persona empleada en la casilla 1070 del anexo B.7.'],
      when: 'En la renta de cada año con estos gastos. Si solo se trabaja parte del periodo, solo cuentan esos pagos.',
      notes: [
        'Cuentan la matrícula, la asistencia, la alimentación o el cuidador, sin subvención. No cuentan los gastos que sean retribución en especie exenta.',
        'Con declaraciones individuales, el límite de 600 € se reparte a partes iguales si los dos tenéis derecho al mínimo; si solo uno, aplica todo.',
        'Ley 10/2017, art. 32.3.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_RIO}/gastos-escuelas-infantiles-centros-infantiles-contratado.html`,
      sources: [
        {
          title: 'Agencia Tributaria · Deducciones autonómicas 2025, La Rioja: por gastos en escuelas infantiles, centros infantiles o personal contratado, en pequeños municipios',
          url: `${AEAT_RIO}/gastos-escuelas-infantiles-centros-infantiles-contratado.html`,
        },
      ],
    },
    {
      id: 'la-rioja-deduccion-100-euros-mes',
      title: 'Deducción riojana de 100 € al mes por hijo de 0 a 3 años, en pequeños municipios',
      group: 'renta',
      level: 'la-rioja',
      who: 'ambos',
      amount: '100 € al mes por hijo',
      what: 'En la renta, 100 € por cada mes y por cada hijo de 0 a 3 años, si vivís o os mudáis a un pequeño municipio de La Rioja y os quedáis al menos 3 años.',
      requirements: [
        PEQUENOS_MUNICIPIOS,
        'Quedaros a vivir allí al menos 3 años seguidos desde el mes en que empieza el derecho.',
        'Tener un hijo de 0 a 3 años que os dé derecho al mínimo por descendientes. Las dos condiciones se miran el último día de cada mes.',
        'El manual no señala límite de renta.',
      ],
      how: [...HOW('Por hijo de 0 a 3 años, residentes en pequeños municipios'), 'Se pone el código del municipio en la casilla 1162 del anexo B.7.'],
      when: 'En la renta de cada año, por los meses en que se cumplen las dos condiciones.',
      notes: [
        'Si dejáis el municipio antes de 3 años, hay que devolver lo deducido con intereses de demora, salvo fallecimiento o cambio obligado (separación, traslado laboral, primer empleo o uno mejor, y similares).',
        'En el mes de un fallecimiento no se aplica.',
        'Con declaraciones separadas, a partes iguales.',
        'Ley 10/2017, art. 32.5.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_RIO}/hijo-0-3-anos-residentes-municipios.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, La Rioja: por hijo de 0 a 3 años, residentes en pequeños municipios', url: `${AEAT_RIO}/hijo-0-3-anos-residentes-municipios.html` }],
    },
    {
      id: 'la-rioja-bono-infantil',
      title: 'Bono Infantil: escuela infantil 0-3 pagada por el Gobierno de La Rioja',
      group: 'salud',
      level: 'la-rioja',
      who: 'familia',
      amount: 'Hasta 286 € al mes (385 € con comedor)',
      amounts: ['Sin comedor (mínimo 4 horas): 286 € al mes', 'Con comedor (mínimo 4 horas y 30 minutos): 385 € al mes, ajustado al precio real de cada centro'],
      what: 'El Gobierno de La Rioja paga una parte de la escolarización de 0 a 3 años, de septiembre a junio. El dinero lo recibe el centro, no la familia. Lo que pase de ese horario o de ese precio no lo cubre. En los presupuestos figura como «Gratuidad escolarización 0 a 3 años».',
      requirements: [
        'Alumnado de primer ciclo de Educación Infantil (0 a 3 años, todos los cursos) matriculado en una escuela infantil municipal o en un centro privado autorizado de La Rioja.',
        'Todos los miembros de la familia, empadronados en La Rioja.',
        'Asistir de forma habitual al menos las 4 horas diarias de la propuesta pedagógica (entre las 9:00 y las 16:30) durante un mes natural completo. Un solo bono por hijo.',
        'No hay límite de renta.',
      ],
      how: [
        'Lo gestiona la escuela al matricular: la solicitud la presentan los centros, no las familias. Vosotros matriculáis al bebé y entregáis al centro los documentos.',
        'Después, cada mes, el centro da de alta al alumnado nuevo en los 5 primeros días hábiles del mes siguiente a la matrícula.',
      ],
      documents: [
        'Libro de familia',
        'Volante de empadronamiento de la unidad familiar (expedido desde el 1 de abril de 2026)',
        'Si procede, documentos de separación, monoparentalidad (el título de familia monoparental) o acogimiento',
      ],
      when: 'Se convoca cada curso, en junio. La de 2026-27: plazo ordinario del 12 al 25 de junio de 2026 (cerrado); las altas de alumnado nuevo, cada mes, por el centro. La de 2027-28, sin publicar.',
      closed: 'Abre cada año; la de 2026-27, plazo ordinario cerrado y altas mensuales por el centro',
      stillOpen: '9999-12-31',
      notes: ['Orden EDU/23/2019, de 24 de mayo (bases); Resolución 49/2026, de 5 de junio, de la Consejería de Educación y Empleo (BOR n.º 108, de 10/06/2026; BDNS 911024).'],
      infoUrl: BONO_FICHA,
      sources: [
        { title: 'Gobierno de La Rioja · Educación, Ayudas Bono Infantil', url: BONO_FICHA },
        { title: 'BOR n.º 108, de 10 de junio de 2026: extracto de la convocatoria', url: BONO_BOR },
        { title: 'BDNS · Convocatoria 911024', url: BONO_BDNS },
      ],
    },
    {
      id: 'la-rioja-plaza-escuela-infantil',
      title: 'Plaza en una escuela infantil de primer ciclo (0 a 3 años)',
      group: 'salud',
      level: 'la-rioja',
      who: 'familia',
      amount: 'Solicitud, sin cuantía',
      what: 'Cómo se pide una plaza en una escuela infantil de primer ciclo de La Rioja. Se hace una sola solicitud por municipio.',
      requirements: ['Si aún no ha nacido, se puede pedir con un informe médico de la fecha prevista de parto.'],
      how: [
        'Una sola solicitud por municipio, en la escuela de primera opción; se pueden añadir otras por orden de preferencia. También por medios telemáticos.',
      ],
      documents: [
        'DNI',
        'Libro de familia',
        'Títulos de familia numerosa o monoparental, discapacidad, si es el caso',
        'Datos de renta (autorizando la consulta a la Agencia Tributaria)',
        'Situación laboral y empadronamiento',
      ],
      when: 'Cada año, en primavera. La de 2026-27: reserva del 16 al 20 de marzo de 2026, solicitudes del 15 al 30 de abril, lista definitiva el 22 de mayo y matrícula del 12 al 24 de junio. La de 2027-28, sin publicar.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: ['Decreto 49/2009, de 3 de julio (art. 28); Orden 11/2010, de 28 de abril, modificada por la Orden 10/2013, de 12 de abril.'],
      infoUrl: ESCOLARIZACION,
      sources: [
        { title: 'Gobierno de La Rioja · Educación, Proceso de escolarización del primer ciclo de Educación Infantil', url: ESCOLARIZACION },
        { title: 'Gobierno de La Rioja · Educación, Calendario del proceso de escolarización del primer ciclo', url: CALENDARIO },
      ],
    },
    {
      id: 'la-rioja-familia-numerosa',
      title: 'Título de familia numerosa (La Rioja)',
      group: 'casos',
      level: 'la-rioja',
      who: 'familia',
      amount: 'Título, sin tasa',
      what: 'El título que acredita que sois familia numerosa. Lo expide la Dirección General de Servicios Sociales e Igualdad (Servicio de Infancia, Mujer y Familia) de la Consejería de Salud y Políticas Sociales.',
      requirements: ['Ser familia numerosa según la Ley 40/2003 y el Real Decreto 1621/2005.'],
      how: ['Presencial, o electrónico con certificado. La renovación es un trámite aparte.'],
      when: 'Todo el año.',
      applyUrl: FAMILIA_NUMEROSA,
      applyLabel: 'Ir a la oficina electrónica',
      infoUrl: FAMILIAS_NUMEROSAS_INFO,
      sources: [
        { title: 'Gobierno de La Rioja · Reconocimiento de familia numerosa: expedición de título', url: FAMILIA_NUMEROSA },
        { title: 'Gobierno de La Rioja · Servicios Sociales, Familias numerosas', url: FAMILIAS_NUMEROSAS_INFO },
      ],
    },
    {
      id: 'la-rioja-familia-monoparental',
      title: 'Título de familia monoparental (La Rioja)',
      group: 'casos',
      level: 'la-rioja',
      who: 'familia',
      amount: 'Título, sin tasa',
      what: 'El título de familia monoparental de La Rioja (Ley 3/2023, de 7 de marzo): una persona única responsable de la unidad familiar, con hijos (o menores en adopción, tutela, acogimiento o guarda) que dependen económicamente solo de esa persona.',
      requirements: [
        'Residencia efectiva e ininterrumpida en La Rioja de todos los miembros durante los 6 meses anteriores (salvo protección internacional).',
        'Se equiparan, entre otros: custodia exclusiva sin cobrar la pensión de alimentos durante 6 meses (o con ingresos de menos de 1,5 veces el IPREM), viudedad, víctima de violencia de género o de trata, otro progenitor en prisión u hospitalizado un año o más, gran invalidez del otro progenitor, abandono de familia y privación de la patria potestad.',
      ],
      how: ['Con solicitud electrónica, con certificado, o en un registro. Resuelven en 3 meses; si no contestan, es que sí.', 'La renovación es un trámite aparte.'],
      documents: ['Identidad', 'Libro de familia o certificados de nacimiento', 'Empadronamiento histórico de 6 meses', 'Declaración jurada de no tener pareja', 'Ingresos'],
      when: 'Todo el año.',
      notes: ['Servicio de Infancia y Familia: 941 29 17 69.'],
      applyUrl: MONOPARENTAL,
      applyLabel: 'Ir a la oficina electrónica',
      infoUrl: MONOPARENTAL_INFO,
      sources: [
        { title: 'Gobierno de La Rioja · Concesión del título de familia monoparental', url: MONOPARENTAL },
        { title: 'Gobierno de La Rioja · Servicios Sociales, Familias monoparentales', url: MONOPARENTAL_INFO },
      ],
    },
  ],
  notes: [
    {
      title: 'Lo que no hay',
      text: 'La Rioja no tiene deducción propia por familia numerosa ni por familia monoparental en el IRPF. Las familias numerosas tienen tipos reducidos en Transmisiones Patrimoniales al comprar vivienda habitual.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria (Rioja Salud)',
      where: 'En el centro de salud, o llamando a Salud Responde, 941 29 83 33. La Tarjeta Sanitaria Individual es gratuita.',
      url: TARJETA,
      source: 'Rioja Salud · Tarjeta sanitaria',
    },
    'cribados-neonatales': {
      when: 'La prueba del talón, entre las 48 y las 72 primeras horas de vida, a todos los recién nacidos. La medición del oxígeno en sangre, para detectar cardiopatías congénitas críticas, en las primeras horas de vida.',
      where: 'En el hospital (antes del alta) o en casa.',
      notes: 'También hay un programa de cribado de hipoacusia para todos los recién nacidos. La lista de enfermedades del talón es la del Ministerio de Sanidad.',
      deadlineDays: 3,
      url: CRIBADO,
      source: 'Rioja Salud · Programa de cribado neonatal',
    },
  },
  healthService: { title: 'Rioja Salud · Tarjeta sanitaria', url: TARJETA },
}
