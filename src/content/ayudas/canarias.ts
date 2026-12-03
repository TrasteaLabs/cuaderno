import type { TerritoryContent } from './base'
import { RENTA_WEB } from './estado'

/**
 * Canarias: `docs/investigacion/ayudas-comunidades/canarias.md`, consultado el 2026-11-30.
 *
 * Régimen común: además de estas valen las fichas fiscales del Estado. Las deducciones y el mínimo por descendientes
 * salen del Manual de Renta 2025 de la Agencia Tributaria (las cifras son las del ejercicio 2025); el Bono infantil,
 * de la Consejería de Educación y su convocatoria; el título de familia numerosa, del Gobierno de Canarias.
 *
 * Fuera: el importe por niño del Bono infantil (está en las bases, Orden 519/2024, que no se pudieron leer); las aulas
 * públicas de primer ciclo de la Consejería (existen, pero ni la web ni la orden dicen que sean gratis); una prestación
 * directa por nacimiento (solo se revisó el listado de Bienestar Social: no se puede descartar que haya otra); el
 * título autonómico de familia monoparental (sus páginas no lo mencionan; la deducción no lo exige); los cambios
 * fiscales de 2026 y 2027 (sin revisar); y los trámites de salud del recién nacido (tarjeta y pediatra, prueba del
 * talón, cribado auditivo, visita puerperal y revisiones). Por eso no hay `procedures`: los trámites se enseñan en su
 * versión general, con el enlace general del Servicio Canario de la Salud.
 */

const AEAT_CAN = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025-deducciones-autonomicas/comunidad-autonoma-canarias'
const MINIMO_CAN = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c14-adecuacion-impuesto-circunstancias-personales/minimo-autonomico-personal-familiar/comunidad-autonoma-canarias-minimo-ppf.html'
const BONO_INFANTIL = 'https://www.gobiernodecanarias.org/educacion/web/infantil/subvenciones-primer-ciclo-infantil/escolarizacion-temprana/ayudas-bono-infantil/index.html'
const BONO_ORDEN = 'https://www.gobiernodecanarias.org/cmsgob1/export/sites/educacion/web/_galerias/descargas/normativa-internas/20260911_convocatoria_878.pdf'
const BONO_FAMILIAS = 'https://www.gobiernodecanarias.org/cmsgob1/export/sites/educacion/web/_galerias/descargas/otros/20260909_convoc26-27_instrucciones_familias.pdf'
const FAMILIA_NUMEROSA = 'https://www.gobiernodecanarias.org/bienestarsocial/infanciayfamilia/familias_numerosas/carnet/'
const SEDE_CANARIAS = 'https://sede.gobiernodecanarias.org/sede/'
const TARJETA_SCS = 'https://www3.gobiernodecanarias.org/sanidad/scs/contenidoGenerico.jsp?idDocument=9090ca1f-a9bb-11de-ae50-15aa3b9230b7&idCarpeta=61e907e3-d473-11e9-9a19-e5198e027117'

const HOW = (name: string) => [`En Renta Web, en las deducciones autonómicas de Canarias, «${name}».`]
const LIMITE_RENTA = 'Base imponible general y del ahorro (casillas 0435 y 0460) de hasta 46.455 € en individual o 61.770 € en conjunta.'
const SUMA_CUOTA = 'La suma de las deducciones autonómicas no puede pasar de la cuota autonómica del impuesto: si no hay cuota, no hay devolución. Guardad los justificantes mientras Hacienda pueda revisar la declaración.'

export const CANARIAS: TerritoryContent = {
  level: 'canarias',
  authority: 'Gobierno de Canarias',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'canarias-deduccion-nacimiento',
      title: 'Deducción canaria por nacimiento o adopción',
      group: 'renta',
      level: 'canarias',
      who: 'ambos',
      amount: 'De 265 € a 928 € por hijo',
      amounts: [
        'Primer o segundo hijo: 265 €',
        'Tercero: 530 €',
        'Cuarto: 796 €',
        'Quinto y siguientes: 928 €',
        'Hijo con discapacidad del 65 % o más: 600 € más (primer o segundo hijo) o 1.100 € más (tercero o posterior, si sobreviven los anteriores con discapacidad)',
      ],
      what: 'En la renta del año en que nace o se adopta un hijo, Canarias descuenta una cantidad según su orden. Si los dos tenéis derecho y no declaráis en conjunta, la mitad cada uno.',
      requirements: [
        'Convivir con el hijo nacido o adoptado en el año. Para la cantidad por discapacidad, que haya convivido sin interrupción desde el nacimiento o la adopción hasta fin de año.',
        'El orden cuenta los hijos, naturales y adoptivos, que conviven con vosotros a 31 de diciembre.',
        LIMITE_RENTA,
      ],
      how: HOW('Por nacimiento o adopción de hijos'),
      when: 'En la declaración del año en que nace o se adopta.',
      notes: ['Se puede sumar a la deducción por familia numerosa.', SUMA_CUOTA],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/nacimiento-adopcion-hijos.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Canarias: por nacimiento o adopción de hijos', url: `${AEAT_CAN}/nacimiento-adopcion-hijos.html` }],
    },
    {
      id: 'canarias-deduccion-guarderia',
      title: 'Deducción canaria por gastos de custodia en guarderías',
      group: 'renta',
      level: 'canarias',
      who: 'ambos',
      amount: 'Hasta 530 € al año por hijo',
      amounts: ['18 % de lo pagado por la custodia', 'Máximo: 530 € por hijo menor de 3 años'],
      what: 'En la renta, una parte de lo que pagáis por la guardería de un hijo menor de 3 años. El año en que cumple 3, la deducción y el límite se calculan por los meses en que se cumplen los requisitos.',
      requirements: [
        'Convivir con un hijo menor de 3 años (también en tutela o acogimiento no remunerado) y pagar una guardería autorizada.',
        'Factura conforme al Real Decreto 1619/2012, conservada, y declarar el NIF de la guardería y lo pagado: sin eso no se aplica.',
        LIMITE_RENTA,
      ],
      how: HOW('Por gastos de custodia en guarderías'),
      when: 'En la renta de cada año en que vaya a la guardería.',
      notes: [
        'Si los dos tenéis derecho y no declaráis en conjunta, la mitad cada uno.',
        'La base se reduce con las ayudas públicas exentas que cubran ese gasto.',
        SUMA_CUOTA,
      ],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/gastos-custodia-guarderias.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Canarias: por gastos de custodia en guarderías', url: `${AEAT_CAN}/gastos-custodia-guarderias.html` }],
    },
    {
      id: 'canarias-deduccion-familia-numerosa',
      title: 'Deducción canaria por familia numerosa',
      group: 'renta',
      level: 'canarias',
      who: 'ambos',
      amount: 'De 597 € a 1.459 € al año',
      amounts: ['Categoría general: 597 €', 'Categoría especial: 796 €', 'Si el cónyuge o algún descendiente tiene una discapacidad del 65 % o más: 1.326 € (general) o 1.459 € (especial)'],
      what: 'En la renta, Canarias descuenta una cantidad fija a quien tiene el título de familia numerosa, expedido por el Gobierno de Canarias o por otra comunidad.',
      requirements: ['Tener el título a 31 de diciembre y convivir con el resto de la familia. Las parejas de hecho se equiparan a los cónyuges.', 'El manual de la Agencia Tributaria no recoge límite de renta.'],
      how: HOW('Por familia numerosa'),
      when: 'En la renta de cada año.',
      notes: ['Si conviven con más de un contribuyente con derecho, a partes iguales. Se puede sumar a la deducción por nacimiento o adopción.', SUMA_CUOTA],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/familia-numerosa.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Canarias: por familia numerosa', url: `${AEAT_CAN}/familia-numerosa.html` }],
    },
    {
      id: 'canarias-deduccion-monoparental',
      title: 'Deducción canaria por familia monoparental',
      group: 'renta',
      level: 'canarias',
      who: 'familia',
      amount: '133 € al año',
      what: 'Para quien vive solo con sus hijos, 133 € al año en la renta. No hace falta ningún título de familia monoparental: Hacienda usa su propia definición.',
      requirements: [
        'Tener hijos menores a cargo (o mayores con discapacidad) que convivan con vosotros y tengan rentas de 8.000 € o menos.',
        'No convivir con ninguna otra persona, salvo ascendientes que den derecho al mínimo por ascendientes. Si la situación cambia durante el año, cuenta haber convivido al menos 183 días.',
        LIMITE_RENTA,
      ],
      how: HOW('Por familias monoparentales'),
      when: 'En la renta de cada año.',
      notes: [SUMA_CUOTA],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/familias-monoparentales.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Canarias: por familias monoparentales', url: `${AEAT_CAN}/familias-monoparentales.html` }],
    },
    {
      id: 'canarias-deduccion-empleada-hogar',
      title: 'Deducción canaria por empleada de hogar',
      group: 'renta',
      level: 'canarias',
      who: 'ambos',
      amount: 'Hasta 500 € al año',
      amounts: ['20 % de las cuotas pagadas a la Seguridad Social en el año', 'Máximo: 500 €, sean cuantas sean las personas que contratéis'],
      what: 'Si contratáis a una persona empleada de hogar, Canarias deduce en la renta una parte de lo que pagáis a la Seguridad Social por ella.',
      requirements: [
        'Ser empleador de una persona empleada de hogar (sistema especial) que trabaja en vuestra vivienda habitual.',
        'Tener derecho al mínimo por descendientes y cobrar rendimientos del trabajo o de actividades económicas (hay otros supuestos por edad o discapacidad).',
        'Declarar el NIF o NIE de la persona trabajadora.',
      ],
      how: HOW('Por cuotas satisfechas a la Seguridad Social por la contratación de empleados o empleadas de hogar'),
      when: 'En la renta de cada año en que la tengáis contratada.',
      notes: ['En gananciales, la mitad cada cónyuge; en conjunta, cada uno tiene su límite.', SUMA_CUOTA],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/cuotas-satisfechas-seguridad-social-contratacion-hogar.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Canarias: por cuotas satisfechas a la Seguridad Social por empleados de hogar', url: `${AEAT_CAN}/cuotas-satisfechas-seguridad-social-contratacion-hogar.html` }],
    },
    {
      id: 'canarias-deduccion-gasto-enfermedad',
      title: 'Deducción canaria por gastos de enfermedad (también embarazo y parto)',
      group: 'renta',
      level: 'canarias',
      who: 'ambos',
      amount: '12 % de lo pagado, hasta 500 € o 700 €',
      amounts: [
        'Renta dentro del límite: 12 %, hasta 500 € en individual o 700 € en conjunta',
        'Renta por encima del límite: hasta 150 € por contribuyente',
      ],
      what: 'En la renta, una parte de lo que pagáis por servicios médicos o sanitarios, vuestros o de las personas del mínimo familiar, incluidos los hijos. Entran los gastos de embarazo y nacimiento de hijos y aparatos como las gafas graduadas.',
      requirements: [
        'Servicios médicos o sanitarios (no farmacia). No entran las primas de seguros médicos ni los gastos estéticos.',
        'Factura a nombre de quien paga, pago por los medios establecidos y NIF de cada profesional en la declaración.',
        'El límite de renta del importe alto: base imponible general y del ahorro (casillas 0435 y 0460) de hasta 46.455 € en individual o 61.770 € en conjunta.',
      ],
      how: HOW('Por gasto de enfermedad'),
      when: 'En la renta de cada año con estos gastos.',
      notes: [SUMA_CUOTA],
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: `${AEAT_CAN}/gasto-enfermedad.html`,
      sources: [{ title: 'Agencia Tributaria · Deducciones autonómicas 2025, Canarias: por gasto de enfermedad', url: `${AEAT_CAN}/gasto-enfermedad.html` }],
    },
    {
      id: 'canarias-minimo-descendientes',
      title: 'Mínimo por descendiente, tramo canario',
      group: 'renta',
      level: 'canarias',
      who: 'ambos',
      amount: 'Menos impuestos cada año',
      amounts: ['Primer hijo: 2.424 €', 'Segundo: 2.727 €', 'Tercero: 4.040 €', 'Cuarto y siguientes: 4.545 €', 'Por cada menor de 3 años: 2.828 € más'],
      what: 'No es dinero que se cobre: en la parte canaria del IRPF, una parte de vuestros ingresos no paga impuestos por cada hijo, y mientras es menor de 3 años esa parte es mayor.',
      requirements: ['Los mismos que el mínimo por descendiente del Estado: esta es su parte canaria. El manual no fija límite de renta para estos importes.'],
      how: ['Renta Web lo aplica cuando el bebé figura en los datos familiares de la declaración: comprobad que aparece.'],
      when: 'En cada declaración de la renta, empezando por la del año en que nace.',
      applyUrl: RENTA_WEB,
      applyLabel: 'Ir a Renta Web',
      infoUrl: MINIMO_CAN,
      sources: [{ title: 'Agencia Tributaria · Manual de Renta 2025: mínimo personal y familiar en Canarias', url: MINIMO_CAN }],
    },
    {
      id: 'canarias-bono-infantil',
      title: 'Bono infantil (escuela infantil de 0 a 3 años)',
      group: 'salud',
      level: 'canarias',
      who: 'familia',
      amount: 'Reduce la cuota de la escuela infantil',
      amounts: [
        'Financia total o parcialmente el coste de escolarización de septiembre a junio, como reducción de la cuota del centro. El importe por niño está en las bases de la convocatoria (Orden 519/2024)',
        'La cuota incluye acogida temprana, recogida tardía y comedor; quedan fuera la matrícula y las extraescolares',
        'Renta familiar máxima de 2025, según los miembros: 40.000 € (2), 43.181 € (3), 46.362 € (4), 49.543 € (5), 52.724 € (6 o más)',
      ],
      what: 'Una ayuda del Gobierno de Canarias que baja lo que pagáis por la escuela infantil de vuestro hijo, de 0 a 3 años. La pedís vosotros, pero la presenta el centro.',
      requirements: [
        'Niño de 0 a 3 años (nacido desde el 1 de enero de 2024), matriculado en una escuela infantil municipal o en un centro privado autorizado de primer ciclo de Canarias que sea entidad colaboradora (lista en el anexo A de la convocatoria).',
        'La pide el padre, la madre o quien tenga la tutela.',
        'Renta familiar de 2025 dentro del máximo de arriba, calculada con casillas concretas de la renta de cada miembro.',
      ],
      how: [
        'En la escuela o centro donde está matriculado el niño: una solicitud por niño (anexo I). El centro la envía por la sede electrónica (trámite 9912).',
        'Las alegaciones también se presentan en el centro (anexo III).',
      ],
      documents: [
        'Libro de familia (o equivalente)',
        'Certificado de empadronamiento colectivo',
        'Si no autorizáis la consulta: DNI o NIE de cada miembro y certificado del IRPF de 2025 de la Agencia Tributaria',
        'Según el caso: sentencia y convenio (divorcio), convenio (separación), certificado de defunción (viudedad) y certificado de discapacidad',
        'Para marcar «familia monoparental», que conste así en el libro de familia',
      ],
      when: 'Cada curso, con su convocatoria. La del curso 2026-27: 10 días hábiles desde el 21 de septiembre de 2026 (la web de la Consejería dice que las familias tenían hasta el 6 de octubre, y los centros del 7 al 14). Resolución y primer pago, previstos para diciembre de 2026; segundo pago, en julio o agosto de 2027. La del 2027-28, sin publicar.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: [
        'Orden n.º 878/2026, de 11 de septiembre (extracto en el BOC n.º 199, de 5-10-2026); bases en la Orden 519/2024, de 22 de julio, modificada por las Órdenes 1378/2025 y 702/2026.',
      ],
      infoUrl: BONO_INFANTIL,
      sources: [
        { title: 'Consejería de Educación · Ayudas Bono infantil', url: BONO_INFANTIL },
        { title: 'Consejería de Educación · Orden 878/2026, convocatoria del curso 2026-2027', url: BONO_ORDEN },
        { title: 'Consejería de Educación · Instrucciones para las familias, curso 2026-2027', url: BONO_FAMILIAS },
      ],
    },
    {
      id: 'canarias-familia-numerosa',
      title: 'Título de familia numerosa (Canarias)',
      group: 'casos',
      level: 'canarias',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En Canarias lo reconoce la Consejería de Bienestar Social, Igualdad, Juventud, Infancia y Familias. El carné se descarga cuando se resuelve.',
      requirements: ['Ser familia numerosa según la ley estatal (Ley 40/2003).'],
      how: [
        'En la sede electrónica del Gobierno de Canarias, con certificado digital o DNI electrónico.',
        'Reconocimiento inicial: trámite 2058. Renovación o modificación de datos familiares (por ejemplo, al nacer un hijo): trámite 2061.',
        'Carné individual inmediato: trámite 4072. Duplicado del carné colectivo: trámite 4071.',
      ],
      when: 'Cuando lo necesitéis. Al nacer un hijo, se modifican los datos familiares.',
      applyUrl: SEDE_CANARIAS,
      applyLabel: 'Ir a la sede del Gobierno de Canarias',
      infoUrl: FAMILIA_NUMEROSA,
      sources: [{ title: 'Gobierno de Canarias · Cómo tramitar el carnet de familia numerosa', url: FAMILIA_NUMEROSA }],
    },
  ],
  notes: [
    {
      title: 'Lo que aún falta',
      text: 'Los trámites de salud del recién nacido (tarjeta, pediatra, prueba del talón, cribado auditivo y revisiones), la cuantía del Bono infantil por niño y los cambios fiscales de 2026 no se han podido comprobar en fuentes oficiales (30/11/2026). Las cifras de las deducciones son las de la renta de 2025. Los trámites se enseñan en su versión general.',
    },
  ],
  healthService: { title: 'Servicio Canario de la Salud · Tarjeta sanitaria individual', url: TARJETA_SCS },
}
