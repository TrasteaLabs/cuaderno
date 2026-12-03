import type { TerritoryContent } from './base'

/**
 * Navarra: `docs/investigacion/ayudas-comunidades/navarra.md`, consultado el 2026-11-30.
 *
 * Régimen foral, como el País Vasco: el IRPF es de la Hacienda Foral de Navarra (Decreto Foral Legislativo 4/2008) y
 * las fichas fiscales del Estado marcadas `notForal` no salen aquí. Las que las sustituyen son las deducciones forales:
 * por descendientes, por la prestación por nacimiento, por contratar a quien cuide de los hijos y el mínimo de
 * familia monoparental. Además, la ayuda de conciliación para familias monoparentales, la gratuidad de las escuelas
 * infantiles públicas y los títulos de familia numerosa y monoparental. Todo lo da el Gobierno de Navarra.
 *
 * Fuera, por no estar vigente: las ayudas de apoyo a familias con menores de 0 a 3 años (100 € al mes), que solo se
 * convocaron en 2023 y figuran como finalizadas.
 *
 * Fuera, por NO VERIFICADO: la cuantía y la renta de la ayuda por excedencia para el cuidado de familiares (están en
 * anexos de la convocatoria que no se pudieron leer, así que no hay ficha); los cambios en las deducciones familiares
 * para 2026 y 2027; la gratuidad de la escuela infantil pública (solo una nota de prensa del 25-11-2026, sin decir
 * desde cuándo, qué edades ni cómo se pide plaza);
 * cuándo se toma la muestra de la prueba del talón; el alta del recién nacido y la asignación de pediatra; y la visita
 * puerperal y la primera revisión del niño sano (no hay página oficial del programa). Por eso `procedures` solo trae la
 * tarjeta sanitaria y los cribados, y no hay `healthService`: sin una página verificada del servicio de salud que
 * sirva para todo, la visita puerperal se enseña en su versión general.
 */

const MANUAL = 'https://www.navarra.es/documents/48192/35409067/Manual+te%C3%B3rico+de+la+campa%C3%B1a+de+2025.pdf/c9e11ce5-ae6f-eb9a-040b-265f1f040525'
const RENTA = 'En la declaración de la renta de Navarra (Renta Navarra).'
const MONOPARENTAL_AYUDA = 'https://www.navarra.es/es/tramites/on/-/line/ayudas-a-familias-monoparentales-para-favorecer-la-conciliacion'
const NUMEROSA = 'https://www.navarra.es/es/tramites/on/-/line/Acreditacion-de-familia-numerosa'
const MONOPARENTAL = 'https://www.navarra.es/es/tramites/on/-/line/Acreditacion-de-familia-monoparental'
const TIS = 'https://www.navarra.es/es/tramites/on/-/line/Solicitud-de-la-tarjeta-individual-sanitaria-TIS'
const TALON = 'https://portalsalud.navarra.es/es/ciudadania/me-cuido/etapas-de-la-vida/embarazo-parto-postparto/prueba-talon'

export const NAVARRA: TerritoryContent = {
  level: 'navarra',
  authority: 'Gobierno de Navarra',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'navarra-deduccion-descendientes',
      title: 'Deducción navarra por descendientes',
      group: 'renta',
      level: 'navarra',
      who: 'ambos',
      amount: '483 € al año por el primero, y 644 € más hasta los 3 años',
      amounts: [
        'Primero: 483 €',
        'Segundo: 512 €',
        'Tercero: 732 €',
        'Cuarto: 981 €',
        'Quinto: 1.111 €',
        'Sexto y siguientes: 1.286 €',
        'Por cada menor de 3 años: 644 € más (en adopción, el año de la inscripción en el Registro Civil y los dos siguientes; en adopción internacional, 1.170 €)',
        'Si las rentas, incluidas las exentas, no pasan de 30.000 €: la deducción sube un 40 % hasta 20.000 € de renta; entre 20.000,01 y 30.000 €, el porcentaje es 40 % − 50 × [(renta − 20.000) / 20.000]',
      ],
      what: 'En la renta foral de Navarra, una cantidad fija que se resta directamente de la cuota por cada hijo que viva con vosotros, más otra mientras es menor de 3 años. Con rentas bajas, sube.',
      requirements: [
        'Convivir con el hijo, soltero y menor de 30 años (sin límite de edad si tiene discapacidad), que no tenga rentas anuales por encima del IPREM (8.400 € en 2025), sin contar las exentas. Valen también la tutela, el acogimiento y la guarda judicial.',
        'Si convive con los dos progenitores, cada uno aplica la mitad; igual en custodia compartida. En separación o divorcio, quien tenga la guarda y custodia.',
        'Cuenta la situación a 31 de diciembre. Hay que poner el NIF de los hijos en la declaración.',
      ],
      how: [RENTA],
      when: 'En la declaración de cada año, empezando por la del año en que nace.',
      notes: [
        'El incremento por renta baja no se reparte a medias: cada progenitor aplica el suyo.',
        'Ejemplo oficial: un tercer hijo menor de 3 años da (732 + 644) / 2 = 688 € a cada progenitor.',
        'Son los importes de la renta de 2025 (art. 62.9.b del Texto Refundido de la Ley Foral del IRPF). Comprobad al hacer la de 2026 si han cambiado.',
      ],
      infoUrl: MANUAL,
      sources: [{ title: 'Hacienda Foral de Navarra · Manual teórico de la campaña de 2025, cap. XI «Deducciones de la cuota», págs. 227-229', url: MANUAL }],
    },
    {
      id: 'navarra-deduccion-prestacion-nacimiento',
      title: 'Deducción navarra por la prestación por nacimiento',
      group: 'renta',
      level: 'navarra',
      who: 'ambos',
      amount: '25 % de la prestación por nacimiento y cuidado de menor',
      amounts: [
        'Rentas de hasta 30.000 €: el 25 % de la prestación',
        'Rentas de más de 30.000 €: 25 % − 10 × [(rentas − 30.000) / 30.000]',
        'Base máxima: la prestación máxima de la Seguridad Social por cada hijo',
      ],
      what: 'En Navarra, la prestación por nacimiento y cuidado de menor de la Seguridad Social tributa en el IRPF, a diferencia del resto de España. Esta deducción compensa una parte: el 25 % de lo cobrado.',
      requirements: [
        'Cobrar una prestación pública por nacimiento y cuidado de menor: de la Seguridad Social o de las mutualidades sustitutivas de funcionarios, las mutualidades alternativas de profesionales o las entidades de previsión de socios de cooperativas.',
        'Para calcular el límite de renta cuenta todo, incluida la prestación y las rentas exentas.',
      ],
      how: [RENTA, 'Se aplica como pago a cuenta, una vez calculada la cuota diferencial: puede salir a devolver (capítulo XII del manual, «Otros pagos a cuenta»).'],
      when: 'En la declaración del año en que cobráis la prestación.',
      notes: [
        'Ejemplo oficial: 3.360 € de prestación dan 840 € de deducción.',
        'Están exentas del IRPF las prestaciones públicas por nacimiento, adopción, hijos a cargo y parto múltiple, y las ayudas de familia para fomentar la natalidad y la conciliación.',
        'Art. 68 quater (deducción) y art. 7 (exenciones) del Texto Refundido de la Ley Foral del IRPF.',
      ],
      infoUrl: MANUAL,
      sources: [{ title: 'Hacienda Foral de Navarra · Manual teórico de la campaña de 2025, cap. XII, pág. 285, y cap. I (rentas exentas y ejemplo F)', url: MANUAL }],
    },
    {
      id: 'navarra-deduccion-cuidado-menores',
      title: 'Deducción navarra por contratar a alguien que cuide de los hijos',
      group: 'renta',
      level: 'navarra',
      who: 'ambos',
      amount: '75 % de las cotizaciones del empleador',
      what: 'Si tenéis contratada a una persona que trabaje en el hogar cuidando de hijos menores de 16 años, la renta foral deduce el 75 % de las cotizaciones a la Seguridad Social a cargo del empleador. No cuentan las del trabajador.',
      requirements: ['Tener contratada a una persona que trabaje en el hogar cuidando de descendientes menores de 16 años, sin importar sus rentas.', 'En matrimonio o pareja estable, cada uno aplica la mitad, figure quien figure como empleador.'],
      how: [RENTA],
      when: 'En la renta de cada año con el contrato.',
      notes: ['El manual no menciona un límite de renta.', 'Art. 62.9.c del Texto Refundido de la Ley Foral del IRPF. Esta deducción cubre también el cuidado de ascendientes y de personas con discapacidad.'],
      infoUrl: MANUAL,
      sources: [{ title: 'Hacienda Foral de Navarra · Manual teórico de la campaña de 2025, págs. 230-231', url: MANUAL }],
    },
    {
      id: 'navarra-minimo-monoparental',
      title: 'Mínimo personal más alto para familias monoparentales en la renta navarra',
      group: 'renta',
      level: 'navarra',
      who: 'familia',
      amount: '668 € más en el mínimo personal',
      amounts: ['Mínimo personal: 1.752 € en lugar de 1.084 €', '150 € más si las rentas no pasan de 30.000 €'],
      what: 'En la renta foral de Navarra, quien cría solo a sus hijos menores tiene un mínimo personal más alto, que se resta de la cuota.',
      requirements: [
        'Ser el padre o la madre de una unidad familiar formada por ese progenitor y los hijos menores, sin matrimonio ni pareja estable (o en separación).',
        'Presentar la declaración conjunta con los hijos y no convivir con el otro progenitor.',
        'No se aplica en custodia compartida.',
      ],
      how: [RENTA],
      when: 'En la renta de cada año.',
      notes: ['Art. 62.9.a y art. 75.4.ª del Texto Refundido de la Ley Foral del IRPF.'],
      infoUrl: MANUAL,
      sources: [{ title: 'Hacienda Foral de Navarra · Manual teórico de la campaña de 2025, pág. 226', url: MANUAL }],
    },
    {
      id: 'navarra-ayuda-monoparentales-conciliacion',
      title: 'Ayuda para familias monoparentales para favorecer la conciliación',
      group: 'trabajo',
      level: 'navarra',
      who: 'familia',
      amount: '800 € una vez al año',
      what: 'El Gobierno de Navarra paga un pago único al año a las familias monoparentales en las que la persona adulta trabaja y la renta por persona no llega a un límite.',
      requirements: [
        'Tener la acreditación de familia monoparental vigente.',
        'Empadronamiento de toda la familia en Navarra desde hace al menos 2 años.',
        'Trabajar, por cuenta propia o ajena, al menos media jornada, con 3 meses de antigüedad en los últimos 6.',
        'Renta per cápita de menos de 21.000 € en unidades de dos personas, o de menos de 16.800 € con tres o más (renta de 2025 o de 2026, según cuándo se pida).',
      ],
      how: ['En la sede electrónica del Gobierno de Navarra, durante el plazo de la convocatoria.'],
      documents: [
        'Solicitud',
        'Empadronamiento de menos de 3 meses',
        'Tres nóminas de los últimos seis meses o certificado de la empresa (autónomos: cuotas y alta en el IAE)',
        'Abono por transferencia',
        'Declaración de otras ayudas',
        'Acreditación monoparental vigente',
      ],
      when: 'Convocatoria anual. La de 2026 está en resolución (ya no se puede pedir); la de 2027, sin publicar.',
      closed: 'Abre cada año; la de 2026, cerrada',
      notes: ['Orden Foral 13/2026 (convocatoria de 2026); bases en la Orden Foral 101/2024, modificada por la Orden Foral 7/2026.'],
      applyUrl: MONOPARENTAL_AYUDA,
      applyLabel: 'Ver el trámite',
      infoUrl: MONOPARENTAL_AYUDA,
      sources: [{ title: 'Gobierno de Navarra · Ayudas a familias monoparentales para favorecer la conciliación', url: MONOPARENTAL_AYUDA }],
    },
    {
      id: 'navarra-familia-numerosa',
      title: 'Título de familia numerosa (Navarra)',
      group: 'casos',
      level: 'navarra',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En Navarra lo tramita la Agencia Navarra de Autonomía y Desarrollo de las Personas, del Departamento de Derechos Sociales.',
      requirements: ['Ser familia numerosa según la ley estatal (Ley 40/2003) y vivir en Navarra.'],
      how: [
        'En línea, con certificado, DNI electrónico o Cl@ve.',
        'O en persona: en la Agencia (con cita), en los servicios sociales de base, con el trabajador social del centro de salud o en las oficinas de registro.',
      ],
      documents: ['Formulario', 'DNI o NIE', 'Libro de familia', 'Certificado de convivencia'],
      when: 'Cuando lo necesitéis. Para renovarlo, pedidlo con tres meses de antelación.',
      notes: ['Ley Foral 20/2003 de familias numerosas, modificada por la Ley Foral 6/2005.'],
      applyUrl: 'https://administracionelectronica.navarra.es/RGE2/gestorinstancia.aspx?idinstancia=2000556&idioma=es',
      applyLabel: 'Pedirlo en línea',
      infoUrl: NUMEROSA,
      sources: [{ title: 'Gobierno de Navarra · Acreditación de familia numerosa', url: NUMEROSA }],
    },
    {
      id: 'navarra-familia-monoparental',
      title: 'Acreditación de familia monoparental (Navarra)',
      group: 'casos',
      level: 'navarra',
      who: 'familia',
      amount: 'Acreditación, sin cuantía',
      what: 'Desde 2019, Navarra acredita a las familias monoparentales y a las que están en situación de monoparentalidad (custodia exclusiva con ingresos bajos, violencia de género, otro progenitor en prisión y otros casos), en categoría general o especial. Da acceso a deducciones, ayudas de conciliación y alquiler, tarifas reducidas en escuela infantil y prioridad en la admisión escolar. La expide la Agencia Navarra de Autonomía y Desarrollo de las Personas.',
      requirements: ['Estar en uno de los supuestos de la Ley Foral 5/2019 y vivir en Navarra.'],
      how: [
        'En línea, en la sede electrónica del Gobierno de Navarra.',
        'O en persona, con cita (848 425 046), en los servicios sociales de base, con el trabajador social del centro de salud o en las oficinas de registro. El carné llega a casa.',
      ],
      documents: ['Solicitud', 'Empadronamiento y convivencia de menos de 2 meses', 'Libro de familia', 'Declaraciones responsables', 'Según el caso: sentencia de custodia o patria potestad, documentos de violencia de género…'],
      when: 'Cuando lo necesitéis.',
      notes: [
        'Ley Foral 5/2019, de 7 de febrero, modificada por la Ley Foral 9/2022.',
        'El Real Decreto-ley 35/2026 crea un título estatal desde el 1 de enero de 2027. La fuente no dice cómo encaja con esta acreditación.',
      ],
      applyUrl: 'https://administracionelectronica.navarra.es/RGE2/gestorinstancia.aspx?idinstancia=2003477&idioma=es',
      applyLabel: 'Pedirla en línea',
      infoUrl: MONOPARENTAL,
      sources: [
        { title: 'Gobierno de Navarra · Acreditación de familia monoparental', url: MONOPARENTAL },
        { title: 'Real Decreto-ley 35/2026, de 10 de noviembre (BOE 11/11/2026)', url: 'https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-23604' },
      ],
    },
  ],
  notes: [
    {
      title: 'La renta, de la Hacienda Foral',
      text: 'En Navarra el IRPF es foral, con su propia ley. No se aplican la deducción por maternidad del Estado ni su abono anticipado, ni el mínimo por descendientes del Estado: aquí los mínimos familiares se restan directamente de la cuota, como deducciones.',
    },
    {
      title: 'La prestación por nacimiento tributa',
      text: 'En Navarra la prestación por nacimiento y cuidado de menor de la Seguridad Social está sujeta al IRPF, a diferencia del resto de España. Hay una deducción que la compensa en parte.',
    },
    {
      title: 'No hay cheque bebé en Navarra',
      text: 'En el listado de ayudas a familias del Gobierno de Navarra (30/11/2026) no hay una ayuda directa por nacimiento ni por parto múltiple. La de 100 € al mes para menores de 3 años solo se convocó en 2023.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (Osasunbidea)',
      where:
        'En línea, con el formulario de administración electrónica o la Carpeta Personal de Salud. O en persona, en el centro de salud, en la oficina de la TIS (Plaza de la Paz s/n, 4.ª planta, Pamplona) o en las oficinas de registro.',
      documents: ['Certificado de empadronamiento de hace 15 días como máximo', 'Libro de familia, para un hijo menor de 14 años'],
      notes:
        'Se asigna un profesional de atención primaria del centro de salud que toca por vuestro domicilio. La tarjeta no caduca. Dudas: tarjetasanitaria@navarra.es o 848 429 007. La ficha oficial no describe el alta del recién nacido: preguntadlo en el hospital o en vuestro centro de salud.',
      url: TIS,
      source: 'Gobierno de Navarra · Solicitud de la tarjeta individual sanitaria (TIS)',
    },
    'cribados-neonatales': {
      when:
        'El cribado auditivo (otoemisiones acústicas), al tercer día de vida; si no se pasa, se repite a los 15 días y, si tampoco, a los 90. Para la prueba del talón, la página oficial no dice cuándo se toma la muestra: preguntadlo en la maternidad.',
      where: 'El cribado auditivo, en el Hospital Universitario de Navarra, el Reina Sofía, el García Orcoyen, la Clínica Universidad de Navarra o la Clínica San Miguel.',
      notes:
        'La prueba del talón busca 33 enfermedades (21 del panel recomendado y 12 del cribado ampliado). El resultado normal llega por correo postal en 1 o 2 semanas; si hay algo, llaman por teléfono para repetirla (Centro de Detección Precoz, 848 429 819). Si el cribado auditivo no se pasa, la confirmación es con potenciales evocados auditivos; el objetivo es detectar las sorderas congénitas antes del tercer mes.',
      url: TALON,
      source: 'Portal de Salud de Navarra · Prueba del talón · Prueba del oído (cribado auditivo)',
    },
  },
}
