import type { Source, TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Región de Murcia: `docs/investigacion/ayudas-comunidades/murcia.md`, consultado el 2026-11-30. Solo lo fiscal.
 *
 * Las deducciones autonómicas salen del Manual de Renta 2025 de la Agencia Tributaria y coinciden con la Guía de
 * Beneficios Fiscales de la Agencia Tributaria de la Región de Murcia (junio de 2026). Murcia no tiene mínimo por
 * descendientes propio: vale el del Estado.
 *
 * Qué falta y por qué: las webs de la Comunidad (carm.es, sede.carm.es, murciasalud.es, educarm.es y borm.es) piden
 * resolver un CAPTCHA y no se pudieron leer. Quedan sin comprobar las ayudas directas (nacimiento, parto múltiple,
 * 0-3, conciliación), los trámites del Servicio Murciano de Salud (tarjeta sanitaria, pediatra, prueba del talón,
 * cribado auditivo, visitas) y el órgano y el enlace del título de familia numerosa y del de familia monoparental.
 * Por eso no hay `procedures` ni `healthService`: los trámites se enseñan en su versión general.
 *
 * Verificado pero fuera de esta primera tanda, que es solo lo fiscal: la gratuidad del servicio educativo en las
 * escuelas infantiles de la Comunidad desde 2025 (Ley 3/2025, en el BOE; sin saber qué escuelas ni cómo se pide) y el
 * título de familia monoparental de la Ley 1/2023 (la norma, en el BOE; sin el trámite de la sede).
 */

const AEAT_MUR = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-region-murcia'
const GUIA_ATRM: Source = {
  title: 'Agencia Tributaria de la Región de Murcia · Guía de Beneficios Fiscales (junio de 2026)',
  url: 'https://agenciatributaria.carm.es/documents/348044/388652/GUIA+BENEFICIOS+FISCALES+ATRM.pdf/a0f4c45e-13ea-4db7-8899-446bd15505dd',
}
const HOW = (name: string) => [`En Renta Web, en las deducciones autonómicas de la Región de Murcia, «${name}».`]
const RESIDENCIA = 'Vivir en la Región de Murcia durante el año de la declaración.'

export const MURCIA: TerritoryContent = {
  level: 'murcia',
  authority: 'Región de Murcia',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'murcia-deduccion-nacimiento',
      title: 'Deducción murciana por nacimiento',
      group: 'renta',
      level: 'murcia',
      who: 'ambos',
      amount: 'De 100 € a 300 €, una vez',
      amounts: ['Primer hijo: 100 €', 'Segundo: 200 €', 'Tercero y siguientes: 300 €'],
      what: 'En la declaración de la renta del año en que nace, la Región descuenta una cantidad según el orden del hijo. Si convive con los dos y los dos tenéis derecho, la mitad cada uno; en conjunta, el total.',
      requirements: [
        RESIDENCIA,
        'Haber nacido en el año de la declaración.',
        'Base imponible general y del ahorro (casillas 0435 y 0460) de hasta 30.000 € en individual o 50.000 € en conjunta.',
      ],
      how: HOW('Por nacimiento o adopción'),
      when: 'En la declaración del año en que nace, que se presenta en la primavera siguiente.',
      notes: [
        'Si uno de los dos no cumple el límite de renta, el otro aplica el importe entero.',
        'Si el orden del hijo es distinto para cada uno, cada uno aplica la cuantía según los hijos que ya tenía.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MUR}/nacimiento-adopcion.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Región de Murcia: por nacimiento o adopción', url: `${AEAT_MUR}/nacimiento-adopcion.html` }, GUIA_ATRM],
    },
    {
      id: 'murcia-deduccion-guarderia',
      title: 'Deducción murciana por guardería',
      group: 'renta',
      level: 'murcia',
      who: 'ambos',
      amount: 'Hasta 1.000 € al año por hijo',
      what: 'El 20 % de lo que pagáis por la escuela infantil de 0 a 3 años, hasta 1.000 € al año por hijo. Es distinta de la deducción estatal por guardería, que va con la de maternidad.',
      requirements: [
        RESIDENCIA,
        'Convivir con el bebé, escolarizado a 31 de diciembre, y pagar los gastos.',
        'Primer ciclo de educación infantil en un centro autorizado e inscrito por la Consejería de Educación.',
        'Base imponible general y del ahorro de hasta 30.000 € en individual o 50.000 € en conjunta.',
      ],
      how: HOW('Por gastos de guardería'),
      when: 'En la renta de cada año en que vaya a la escuela infantil.',
      notes: [
        'Cuentan la custodia (también la preinscripción y la matrícula), la comida y la ropa de uso exclusivo escolar. Se resta lo que cubran becas o ayudas públicas.',
        'Si pagáis los dos, el 20 % de lo que paga cada uno, hasta 500 € cada uno. En gananciales se presume pagado por los dos; en conjunta, sobre el total. En custodia compartida, cada uno por lo que pague.',
        'Se puede sumar al incremento estatal por guardería de la deducción por maternidad: los dos restan lo subvencionado.',
        'Guardad las facturas mientras Hacienda pueda revisar la declaración.',
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MUR}/gastos-guarderia.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Región de Murcia: por gastos de guardería', url: `${AEAT_MUR}/gastos-guarderia.html` }, GUIA_ATRM],
    },
    {
      id: 'murcia-deduccion-conciliacion',
      title: 'Deducción murciana por empleada de hogar (conciliación)',
      group: 'renta',
      level: 'murcia',
      who: 'ambos',
      amount: 'Hasta 400 € al año',
      what: 'Si contratáis a una persona empleada de hogar para cuidar de vuestros hijos, la Región deduce el 20 % de lo que pagáis a la Seguridad Social por ella, hasta 400 € al año.',
      requirements: [
        RESIDENCIA,
        'Alta como empleador titular de un hogar familiar, y la persona contratada en el Sistema Especial de Empleados de Hogar.',
        'Al menos un hijo menor de 12 años con derecho al mínimo por descendientes (solo cuentan los meses en que se cumple).',
        'Que los dos tengáis ingresos del trabajo o de una actividad económica.',
        'Que la suma de las bases imponibles general y del ahorro de la unidad familiar no pase de 34.000 €.',
      ],
      how: HOW('Por conciliación'),
      when: 'En la renta de cada año en que la tengáis contratada.',
      notes: ['Junto con la deducción por cuidado de ascendientes, hasta 800 € en total si son personas distintas (o la misma, una después de otra).'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MUR}/conciliacion.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Región de Murcia: por conciliación', url: `${AEAT_MUR}/conciliacion.html` }, GUIA_ATRM],
    },
    {
      id: 'murcia-deduccion-mujeres-trabajadoras',
      title: 'Deducción murciana para mujeres trabajadoras',
      group: 'renta',
      level: 'murcia',
      who: 'madre',
      amount: 'De 300 € a 400 € al año',
      amounts: ['Primer hijo: 300 €', 'Segundo: 350 €', 'Tercero y siguientes: 400 €'],
      what: 'Para las mujeres que trabajan y tienen hijos menores de 18 años, una cantidad al año según el orden de cada hijo, en proporción a los días trabajados.',
      requirements: [
        RESIDENCIA,
        'Trabajar por cuenta propia o ajena, de alta en la Seguridad Social o en una mutualidad.',
        'Hijos menores de 18 años. El orden es por fecha de nacimiento, cuenten o no para la deducción.',
        'Base imponible general y del ahorro de hasta 20.000 € en individual o 40.000 € en conjunta.',
      ],
      how: HOW('Para mujeres trabajadoras'),
      when: 'En la renta de cada año en que trabajéis.',
      notes: ['También 400 € por persona dependiente a cargo (ascendientes mayores de 75 años o con discapacidad del 65 % o más que convivan más de 183 días).'],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MUR}/mujeres-trabajadoras.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Región de Murcia: para mujeres trabajadoras', url: `${AEAT_MUR}/mujeres-trabajadoras.html` }, GUIA_ATRM],
    },
    {
      id: 'murcia-deduccion-monoparental',
      title: 'Deducción murciana por familia monoparental',
      group: 'renta',
      level: 'murcia',
      who: 'familia',
      amount: '303 € al año',
      what: 'Para quien vive solo con sus hijos, 303 € al año en la renta. No hace falta el título autonómico de familia monoparental: Hacienda usa su propia definición.',
      requirements: [
        RESIDENCIA,
        'Tener hijos a cargo y no convivir con ninguna otra persona ajena a ellos (salvo ascendientes que den derecho al mínimo por ascendientes).',
        'Hijos menores (o mayores con discapacidad) que convivan con vosotros y no ganen más de 8.000 € al año (sin contar las rentas exentas). También en tutela y acogimiento.',
        'Base imponible general y del ahorro, más las anualidades por alimentos exentas de esos hijos, de hasta 35.240 €.',
      ],
      how: HOW('Por familia monoparental'),
      when: 'En la renta de cada año. Si la situación cambia durante el año, cuenta haber convivido al menos 183 días.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_MUR}/familia-monoparental.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Región de Murcia: por familia monoparental', url: `${AEAT_MUR}/familia-monoparental.html` }],
    },
  ],
  notes: [
    {
      title: 'Lo que aún falta',
      text: 'Las ayudas directas de la Región y cómo se hacen aquí los trámites de salud no se han podido comprobar en sus webs oficiales (30/11/2026). Mientras, aquí están las deducciones de la renta, y los trámites se enseñan en su versión general.',
    },
  ],
}
