import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Castilla-La Mancha: `docs/investigacion/ayudas-comunidades/castilla-la-mancha.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones salen del Manual de Renta 2025
 * de la Agencia Tributaria (Ley 8/2013; la Ley 1/2026 no toca las de crianza); la escuela infantil, de la Consejería de
 * Educación; el título de familia numerosa, de la Consejería de Bienestar Social; la prueba del talón y el cribado
 * auditivo, de las páginas del SESCAM. Castilla-La Mancha no tiene mínimo por descendientes propio.
 *
 * Fuera: las ayudas económicas a las familias numerosas (la norma está, pero la cuantía, los requisitos, el plazo y el
 * trámite, NO VERIFICADO); que no haya ayuda directa por nacimiento (solo lo dicen páginas no oficiales: por eso no hay
 * nota que lo diga); la tarjeta sanitaria del recién nacido y la asignación de pediatra (la página del SESCAM solo da
 * el procedimiento general); la visita puerperal y la primera revisión del niño sano; el título de familia
 * monoparental (no aparece en las fuentes oficiales); la lista de ayuntamientos acogidos a +EscuelaCLM en 2026-27;
 * las deducciones de alquiler, discapacidad y acogimiento (no son de crianza).
 */

const AEAT_CLM = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-castilla-mancha'
const ESCUELAS = 'https://educacion.castillalamancha.es/admision-de-alumnado/escuelas-infantiles'
const DOCM_ESCUELAS = 'https://docm.jccm.es/docm/descargarArchivo.do?ruta=2026/02/13/pdf/2026_842.pdf&tipo=rutaDocm'
const ESCUELA_CLM = 'https://educacion.castillalamancha.es/educacion/tramites/estrategia-educacion-infantil-castilla-la-mancha-escuelaclm'
const FN = 'https://bienestarsocial.castillalamancha.es/actuaciones/titulo-de-familia-numerosa'
const FN_SEDE = 'https://www.jccm.es/tramites/1000349'
const TARJETA = 'https://sanidad.castillalamancha.es/ciudadanos/tarjetasanitaria/informacion'
const METABOLOPATIAS = 'https://sanidad.castillalamancha.es/ciudadanos/salud-publica/metabolopatias'

const HOW = ['En Renta Web, en las deducciones autonómicas de Castilla-La Mancha.']
const RESIDENCIA = 'Vivir de forma habitual en Castilla-La Mancha.'
const LIMITE = 'Que la suma de la base imponible general y la del ahorro (casillas 0435 y 0460) no pase de 27.000 € en declaración individual o 36.000 € en conjunta.'

export const CASTILLA_LA_MANCHA: TerritoryContent = {
  level: 'castilla-la-mancha',
  authority: 'Junta de Comunidades de Castilla-La Mancha',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'castilla-la-mancha-deduccion-nacimiento',
      title: 'Deducción manchega por nacimiento o adopción',
      group: 'renta',
      level: 'castilla-la-mancha',
      who: 'ambos',
      amount: 'De 100 € a 900 € una vez',
      amounts: ['Un hijo en el parto o la adopción: 100 €', 'Dos hijos a la vez: 500 €', 'Tres o más a la vez: 900 €'],
      what: 'En la renta del año en que nace, la Junta descuenta una cantidad que depende de cuántos hijos nacen en el mismo parto o adopción, no del orden. Dos partos de un hijo en el mismo año dan 100 € cada uno.',
      requirements: [RESIDENCIA, 'Hijo nacido o adoptado en el año que dé derecho al mínimo por descendientes.', LIMITE],
      how: HOW,
      when: 'En la declaración del año en que nace, que se presenta en la primavera siguiente. Solo ese año.',
      notes: [
        'Se siguen las reglas del mínimo por descendientes: si los dos tenéis derecho, se reparte.',
        'Si uno de los dos supera el límite de renta, la parte de los demás se reduce según el reparto del mínimo por descendientes.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CLM}/nacimiento-adopcion-hijos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla-La Mancha: por nacimiento o adopción de hijos', url: `${AEAT_CLM}/nacimiento-adopcion-hijos.html` }],
    },
    {
      id: 'castilla-la-mancha-deduccion-guarderia',
      title: 'Deducción manchega por gastos de guardería',
      group: 'renta',
      level: 'castilla-la-mancha',
      who: 'ambos',
      amount: 'Hasta 500 € al año por hijo',
      amounts: ['30 % de lo pagado, hasta 500 € al año por hijo menor de 3 años', 'El año en que cumple 3: hasta 250 €'],
      what: 'En la renta, el 30 % de lo que pagáis por la guardería o la escuela infantil, hasta 500 € al año por hijo menor de 3 años.',
      requirements: [
        RESIDENCIA,
        'Hijo menor de 3 años que dé derecho al mínimo por descendientes, en una guardería o centro de educación infantil autorizado por la Consejería de Educación para la custodia o el primer ciclo.',
        LIMITE,
      ],
      how: [...HOW, 'En la declaración se pone el NIF del centro (casilla 0210 del anexo B.4).'],
      when: 'En la renta de cada año en que vaya a la guardería.',
      notes: [
        'Cuentan la matrícula y la preinscripción, la asistencia (horario general y ampliado) y la alimentación, solo por meses completos.',
        'Se restan las becas o ayudas públicas que cubran la custodia. No cuentan las guarderías que paga la empresa como retribución en especie exenta.',
        'Si el hijo da derecho al mínimo a varios, el tope de 500 € se reparte a partes iguales y cada uno deduce lo que pagó (en gananciales, por mitad), aunque el otro no pueda deducir por renta o por vivir en otra comunidad.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CLM}/gastos-guarderia.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla-La Mancha: por gastos de guardería', url: `${AEAT_CLM}/gastos-guarderia.html` }],
    },
    {
      id: 'castilla-la-mancha-deduccion-familia-numerosa',
      title: 'Deducción manchega por familia numerosa',
      group: 'renta',
      level: 'castilla-la-mancha',
      who: 'ambos',
      amount: 'De 200 € a 900 € al año',
      amounts: [
        'Categoría general: 200 €',
        'Categoría especial: 400 €',
        'Con un cónyuge o descendiente con discapacidad del 65 % o más, con derecho al mínimo por discapacidad: 300 € (general) o 900 € (especial)',
      ],
      what: 'Si sois familia numerosa con el título vigente a 31 de diciembre, la Junta descuenta una cantidad en la renta según la categoría.',
      requirements: [RESIDENCIA, 'Título oficial de familia numerosa (Ley 40/2003) vigente a la fecha de devengo, normalmente el 31 de diciembre.', LIMITE],
      how: HOW,
      when: 'En la renta de cada año en que seáis familia numerosa.',
      notes: ['Incompatible con la deducción por alquiler de la vivienda habitual de las familias numerosas. Se reparte como el mínimo por descendientes.'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CLM}/familia-numerosa.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla-La Mancha: por familia numerosa', url: `${AEAT_CLM}/familia-numerosa.html` }],
    },
    {
      id: 'castilla-la-mancha-deduccion-monoparental',
      title: 'Deducción manchega por familia monoparental',
      group: 'renta',
      level: 'castilla-la-mancha',
      who: 'familia',
      amount: '200 € al año',
      what: 'La madre o el padre de una familia monoparental a la fecha de devengo descuenta 200 € al año en la renta. No hace falta ningún título: Hacienda usa su propia definición. Basta con un hijo.',
      requirements: [
        RESIDENCIA,
        'Estar separado legalmente o sin vínculo matrimonial, con hijos menores (salvo los independientes con su consentimiento) o mayores con medidas de apoyo, que convivan con vosotros.',
        'Que los hijos dependan económicamente solo de esa persona: tiene derecho a todo el mínimo por descendientes y no recibe anualidades por alimentos por ellos.',
        LIMITE,
      ],
      how: HOW,
      when: 'En la renta de cada año.',
      notes: [
        'Puede haber dos familias monoparentales si los hijos se reparten entre los progenitores.',
        'Incompatible con la deducción por alquiler de la vivienda habitual de las familias monoparentales.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CLM}/familia-monoparental.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Castilla-La Mancha: por familia monoparental', url: `${AEAT_CLM}/familia-monoparental.html` }],
    },
    {
      id: 'castilla-la-mancha-escuela-infantil',
      title: 'Escuelas infantiles de la Junta (0, 1 y 2 años)',
      group: 'salud',
      level: 'castilla-la-mancha',
      who: 'familia',
      amount: 'Precio público, con reducciones',
      what: 'La Junta tiene 38 escuelas infantiles. No son gratuitas: tienen un precio público, con reducciones por dos hijos en el centro, familia numerosa y parto múltiple, y se puede pedir la revisión de la cuota. Las escuelas municipales tienen su propio calendario y criterios, y se piden en cada ayuntamiento.',
      requirements: [
        'Vivir en Castilla-La Mancha y, para el curso 2026-27, haber nacido antes del 1 de septiembre de 2026 y no cumplir 3 años el 31 de diciembre.',
        'Se puede pedir plaza antes de nacer si el nacimiento se espera antes del 31 de agosto. El niño se incorpora con 4 meses cumplidos.',
      ],
      how: ['En la plataforma EducamosCLM, con certificado electrónico, Cl@ve o las credenciales de la plataforma.'],
      when: 'Cada año, en marzo. La de 2026-27: solicitudes del 2 al 27 de marzo de 2026 (del 16 al 25 de febrero para quienes ya estaban en una escuela de la Junta), lista definitiva el 11 de junio y matrícula del 16 al 30 de junio. La de 2027-28, sin fechas publicadas.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: ['Orden de 3 de febrero de 2011; convocatoria por Resolución de 5 de febrero de 2026 (DOCM de 13 de febrero).'],
      applyUrl: ESCUELAS,
      applyLabel: 'Ver la admisión',
      infoUrl: ESCUELAS,
      sources: [
        { title: 'Consejería de Educación · Admisión de Escuelas Infantiles de Titularidad Autonómica (0, 1 y 2 años), curso 2026/2027', url: ESCUELAS },
        { title: 'DOCM · Resolución de 5 de febrero de 2026', url: DOCM_ESCUELAS },
      ],
    },
    {
      id: 'castilla-la-mancha-escuelaclm',
      title: '+EscuelaCLM: aula de 2 a 3 años gratis en escuelas infantiles municipales',
      group: 'salud',
      level: 'castilla-la-mancha',
      who: 'familia',
      amount: 'Escolaridad de 2 a 3 años gratis, si el ayuntamiento se acoge',
      what: 'La Junta da subvenciones a los ayuntamientos con escuela infantil para que el servicio educativo de los niños de 2 a 3 años sea gratis (hasta 35.000 € por aula y curso). La gratuidad depende de que el ayuntamiento de vuestra escuela se haya acogido: la plaza se pide en la escuela municipal.',
      requirements: [
        'Niño de 2 a 3 años en una escuela infantil municipal cuyo ayuntamiento se haya acogido a la estrategia. No consta la lista de ayuntamientos acogidos en 2026-27.',
        'La escuela ofrece al menos 5 horas diarias de servicio educativo.',
        'En aulas mixtas, los niños de otras edades pueden ver reducido el coste o llegar a la gratuidad.',
      ],
      how: ['La plaza se pide en la escuela infantil municipal. La convocatoria de la Junta es para los ayuntamientos.'],
      when: 'Cubre del 1 de septiembre de 2026 al 31 de agosto de 2027. Desde el curso 2026-27 pueden acogerse todos los ayuntamientos; antes fueron los de hasta 2.000 habitantes (2024-25) y hasta 10.000 (2025-26).',
      closed: 'La convocatoria de 2026-27 para los ayuntamientos, del 2 al 23 de junio de 2026, cerrada',
      infoUrl: ESCUELA_CLM,
      sources: [{ title: 'Consejería de Educación · Estrategia Educación Infantil Castilla-La Mancha «+EscuelaCLM»', url: ESCUELA_CLM }],
    },
    {
      id: 'castilla-la-mancha-familia-numerosa',
      title: 'Título de familia numerosa (Castilla-La Mancha)',
      group: 'casos',
      level: 'castilla-la-mancha',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. Lo reconoce la Consejería de Bienestar Social, en sus Delegaciones Provinciales. Con el Decreto 14/2026, la resolución hace de título oficial, que puede durar hasta dos años en varios supuestos, y hay título digital.',
      requirements: ['Ser familia numerosa según la Ley 40/2003 y vivir en Castilla-La Mancha. Las parejas de hecho inscritas cuentan como dos ascendientes.'],
      how: [
        'Por internet, con certificado digital o Cl@ve (trámite 1000349 de la sede).',
        'O en el registro de la Consejería, en las Delegaciones Provinciales o en cualquier registro del artículo 16.4 de la Ley 39/2015.',
        'Os asesoran los Servicios Sociales de Atención Primaria.',
        'El título digital, para la cartera del móvil: fndigital.castillalamancha.es/fndigital.',
      ],
      when: 'El plazo está abierto todo el año.',
      notes: ['Ley 40/2003, Real Decreto 1621/2005, Ley 17/2010 de Castilla-La Mancha y Decreto 57/2020, modificado por el Decreto 14/2026.'],
      applyUrl: FN_SEDE,
      applyLabel: 'Ir a la sede de la Junta',
      infoUrl: FN,
      sources: [
        { title: 'Consejería de Bienestar Social · Título de Familia Numerosa', url: FN },
        { title: 'Junta de Comunidades de Castilla-La Mancha · Sede, trámite 1000349', url: FN_SEDE },
      ],
    },
  ],
  procedures: {
    'cribados-neonatales': {
      when: 'La prueba del talón, entre las 48 y las 72 horas tras el parto. El cribado auditivo, con otoemisiones acústicas en la maternidad, antes del alta y preferiblemente desde las 48 horas de vida.',
      where: 'En el hospital. Si la prueba del talón no se hizo allí, se va al centro de salud: conviene pedir la cita el mismo día del alta (en fin de semana o festivo, a urgencias del centro de salud).',
      notes: 'La prueba del talón busca 34 enfermedades (Resolución de 8 de enero de 2026) y los resultados llegan por correo a casa. El resultado del cribado auditivo se da en el momento y consta en el informe de alta; si no sale normal, se repite y se cita en el plazo de un mes.',
      deadlineDays: 3,
      url: METABOLOPATIAS,
      source: 'SESCAM · Metabolopatías, y Programa de detección precoz de hipoacusia neonatal',
    },
  },
  healthService: { title: 'SESCAM · Tarjeta sanitaria', url: TARJETA },
}
