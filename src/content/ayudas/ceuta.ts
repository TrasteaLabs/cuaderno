import type { TerritoryContent } from './base'

/**
 * Ciudad Autónoma de Ceuta: `docs/investigacion/ayudas-comunidades/ceuta.md`, consultado el 2026-11-30.
 *
 * Ceuta no tiene tramo autonómico de deducciones del IRPF: sus residentes usan la escala de la Ley del IRPF y el
 * mínimo por descendientes del Estado (la ficha del Estado). Lo propio de la ciudad en la renta es la deducción del
 * art. 68.4 de la LIRPF por rentas obtenidas en Ceuta o Melilla, que no depende de tener hijos. La sanidad pública
 * es del Estado, por el INGESA.
 *
 * Fuera, por NO VERIFICADO: una ayuda por nacimiento de la Ciudad («cheque bebé»: no aparece en ninguna fuente
 * oficial); la cuantía de la ayuda de leche maternizada (está en un reglamento que no se pudo leer); ayudas económicas
 * para familias numerosas; el precio o la gratuidad de las escuelas infantiles; el laboratorio y las enfermedades de
 * la prueba del talón; el cribado auditivo; los pasos del alta sanitaria del recién nacido; el día de la visita
 * puerperal y de la primera revisión; y el órgano del título de familia monoparental (el real decreto-ley deja la
 * expedición a la Ciudad desde el 1 de enero de 2027, y ya está en la ficha del Estado). Por eso `procedures` solo
 * trae la tarjeta sanitaria y la visita puerperal, y los cribados se enseñan con el enlace del INGESA.
 */

const AEAT_DEDUCCION = 'https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c16-deducciones-generales-cuota/deduccion-rentas-obtenidas-ceuta-melilla.html'
const LECHE = 'https://sede.ceuta.es/controlador/controlador?cmd=tramite&modulo=tramites&tramite=AAYV'
const ESCUELAS_SEDE = 'https://sede.ceuta.es/controlador/controlador?cmd=tramite&modulo=tramites&tramite=SDAEE'
const BOCCE_6590 = 'https://www.ceuta.es/ceuta/component/jdownloads/finish/1967-febrero/23053-bocce-6590-10-02-2026?Itemid=0'
const BOCCE_6578 = 'https://www.ceuta.es/ceuta/component/jdownloads/finish/1964-diciembre/23020-bocce-6578-30-12-2025?Itemid=0'
const NUMEROSA_SEDE = 'https://sede.ceuta.es/controlador/controlador?cmd=tramite&modulo=tramites&tramite=TDFN'
const NUMEROSA_WEB = 'https://www.ceuta.es/ceuta/familia-numerosa'
const LIBRE_ELECCION = 'https://sede.mscbs.gob.es/ciudadanos/procAdministrativos.do?tipo=detallar&cod=080630'
const INGESA_GUIA = 'https://ingesa.sanidad.gob.es/ceuta/ca/Ciudadano/Ciudadanos/Gu-a-del-Usuario.html'
const INGESA_CARTERA = 'https://ingesa.sanidad.gob.es/ceuta/ca/Ciudadano/Atenci-n-Primaria/Cartera-de-Servicios.html'

export const CEUTA: TerritoryContent = {
  level: 'ceuta',
  authority: 'Ciudad Autónoma de Ceuta',
  aidsReviewedAt: '2026-11-30',
  proceduresReviewedAt: '2026-11-30',
  aids: [
    {
      id: 'ceuta-deduccion-rentas',
      title: 'Deducción por rentas obtenidas en Ceuta',
      group: 'renta',
      level: 'ceuta',
      who: 'ambos',
      amount: '60 % de la cuota que corresponde a esas rentas',
      amounts: [
        'Residentes desde hace menos de 3 años: solo sobre las rentas obtenidas en Ceuta o Melilla',
        'Residentes desde hace 3 años o más: también sobre rentas obtenidas fuera, si al menos una tercera parte del patrimonio neto está en esas ciudades; tienen como tope el importe neto de lo obtenido en Ceuta o Melilla',
        'Quien vive allí solo parte del año: en proporción al tiempo de residencia',
      ],
      what: 'No es una ayuda por hijo: es el principal beneficio fiscal de vivir en Ceuta. La renta descuenta el 60 % de la parte de la cuota (estatal y autonómica) que corresponde a las rentas obtenidas en Ceuta o Melilla, con tope en el 60 % de esa suma.',
      requirements: [
        'Residencia habitual y efectiva en Ceuta o Melilla.',
        'Sin límite de renta.',
        'La Agencia Tributaria detalla qué rentas se consideran obtenidas allí (trabajo prestado allí, actividades económicas efectivamente realizadas allí, depósitos en entidades situadas allí…).',
      ],
      how: ['En la declaración de la renta, casilla [0727] del anexo A.2.'],
      when: 'En la declaración de cada año.',
      notes: ['No se aplica una escala autonómica propia: la cuota «autonómica» se calcula con la escala de la Ley del IRPF para residentes en Ceuta y Melilla, y el mínimo por descendientes es el del Estado.', 'Art. 68.4 de la Ley 35/2006 del IRPF y art. 58 de su Reglamento.'],
      applyUrl: 'https://sede.agenciatributaria.gob.es/Sede/Renta.html',
      applyLabel: 'Ir a Renta Web',
      infoUrl: AEAT_DEDUCCION,
      sources: [{ title: 'Agencia Tributaria · Manual práctico de Renta 2025, cap. 16, «Deducción por rentas obtenidas en Ceuta o Melilla»', url: AEAT_DEDUCCION }],
    },
    {
      id: 'ceuta-ayuda-leche-maternizada',
      title: 'Ayuda para leche maternizada o cereales (menores de 1 año)',
      group: 'mes',
      level: 'ceuta',
      who: 'familia',
      amount: 'Según valoración',
      what: 'Una de las modalidades de las ayudas económicas para necesidades básicas de los Servicios Sociales de la Ciudad: comprar leche maternizada o cereales para menores de 1 año. No es universal: hay una valoración económica y social.',
      requirements: [
        'Ser mayor de edad y estar empadronado en Ceuta con un año continuado de antigüedad.',
        'Pasar la valoración económica y social de los Servicios Sociales. La página no da umbrales de renta.',
      ],
      how: [
        'En la sede electrónica, con certificado o Cl@ve.',
        'O en persona, en las Oficinas de Registro y Atención al Ciudadano.',
        'Lleva la solicitud el impreso específico «Leche maternizada». La tramitan los Servicios Sociales Comunitarios (Consejería de Sanidad y Servicios Sociales).',
      ],
      documents: [
        'DNI, NIE o pasaporte',
        'Cuenta bancaria',
        'Impreso «Leche maternizada»',
        'Según el caso: certificados de estar al corriente, de situación laboral y de empadronamiento familiar, declaración de la renta y nóminas',
      ],
      when: 'Sin plazo en la ficha: se puede pedir cuando haga falta.',
      notes: ['La ficha del trámite no da la cuantía.', 'Reglamento de Prestaciones Económicas de los Servicios Sociales de la Ciudad (BOCCE n.º 6621, de 29/05/2026).'],
      applyUrl: LECHE,
      applyLabel: 'Ir a la sede de Ceuta',
      infoUrl: LECHE,
      sources: [{ title: 'Ciudad Autónoma de Ceuta · Sede electrónica, «Ayudas económicas para necesidades básicas (alimentos, higiene y leche maternizada)»', url: LECHE }],
    },
    {
      id: 'ceuta-escuela-infantil',
      title: 'Plaza en una escuela infantil de 0 a 3 años',
      group: 'salud',
      level: 'ceuta',
      who: 'familia',
      amount: 'Plaza; las bases no recogen el precio',
      what: 'La Ciudad convoca cada año las plazas de primer ciclo de Educación Infantil en sus escuelas (Nuestra Señora de África, La Pecera y Juan Carlos I) y en centros privados que contrata (África, Globitos, Manzanita, Solete y Wendy). El curso va de septiembre a julio; las tres escuelas de la Ciudad incluyen comedor, y las contratadas no.',
      requirements: [
        'Que el bebé tenga al menos 16 semanas y no cumpla 3 años antes del 31 de diciembre del año de la solicitud.',
        'Toda la unidad familiar con el empadronamiento en Ceuta; quienes tienen la guarda, con DNI o tarjeta de residencia en España, o ciudadanos de la UE.',
        'Se puede pedir plaza para un bebé que aún no ha nacido si el parto se espera hasta 8 semanas antes de empezar el curso (con informe médico de la fecha prevista): la plaza queda condicionada al nacimiento y se reserva hasta el 31 de octubre.',
        'Las plazas se dan por baremo: hermanos en el centro o padres que trabajan en él, renta anual de la unidad familiar (ejercicio 2024, con dos umbrales calculados sobre el IPREM de 2024, 8.400 €, según el número de miembros), discapacidad, conciliación, monoparentalidad acreditada (1,5 puntos), parto múltiple, familia numerosa, violencia de género y otras situaciones sociales.',
      ],
      how: [
        'En la sede electrónica, o en la Oficina de Atención al Ciudadano del Registro General (Edificio Ceuta Center) y en los registros auxiliares, con cita previa.',
        'Una solicitud única con todos los hijos y los centros por orden de preferencia.',
        'La renovación se pide en el propio centro.',
      ],
      documents: [
        'DNI, NIE o pasaporte de padres o tutores',
        'Solicitud',
        'Libro de familia',
        'Si procede: título de familia numerosa, certificado de discapacidad, acogimiento o informe médico de la fecha prevista de parto',
        'Certificado de la Seguridad Social de la situación laboral y la jornada de ambos',
        'Documentos que acrediten la monoparentalidad, si es el caso',
        'Matrícula, si los padres estudian',
      ],
      when: 'Cada año, en febrero y principios de marzo. La de 2026-27: convocatoria publicada el 10 de febrero de 2026, con 15 días hábiles para pedir plaza nueva y 10 para renovar. La de 2027-28, sin fecha publicada.',
      closed: 'Abre cada año; la de 2026-27, cerrada',
      notes: ['Bases: BOCCE n.º 6578 (30/12/2025). Convocatoria: BOCCE n.º 6590 (10/02/2026). Orden EDU/1965/2010.'],
      applyUrl: ESCUELAS_SEDE,
      applyLabel: 'Ir a la sede de Ceuta',
      infoUrl: ESCUELAS_SEDE,
      sources: [
        { title: 'Ciudad Autónoma de Ceuta · BOCCE n.º 6590, de 10/02/2026 (convocatoria 2026-2027)', url: BOCCE_6590 },
        { title: 'Ciudad Autónoma de Ceuta · BOCCE n.º 6578, de 30/12/2025 (bases)', url: BOCCE_6578 },
      ],
    },
    {
      id: 'ceuta-familia-numerosa',
      title: 'Título de familia numerosa (Ceuta)',
      group: 'casos',
      level: 'ceuta',
      who: 'familia',
      amount: 'Título, sin cuantía',
      what: 'El título que acredita que sois familia numerosa. En Ceuta lo gestiona la Consejería de Sanidad y Servicios Sociales de la Ciudad (la sede nombra la unidad «Asuntos Sociales»).',
      requirements: ['Ser mayor de edad y cumplir los requisitos de la Ley 40/2003 (por ejemplo, uno o dos ascendientes con tres o más hijos, o con dos si uno tiene discapacidad).', 'Residir en Ceuta.'],
      how: ['En la sede electrónica, «Gestión del Título de Familia Numerosa» (expedición, renovación y carné individual), con su impreso.', 'O en persona, en el Registro General de la Ciudad.'],
      documents: [
        'Libro de familia (original)',
        'DNI o NIE del titular y del cónyuge',
        'Una foto familiar reciente',
        'Certificado de discapacidad, si lo hay',
        'Matrícula del curso, para hijos mayores de 21 años',
        'Para renovar: el título caducado',
      ],
      when: 'Cuando lo necesitéis.',
      applyUrl: NUMEROSA_SEDE,
      applyLabel: 'Ir a la sede de Ceuta',
      infoUrl: NUMEROSA_WEB,
      sources: [
        { title: 'Ciudad Autónoma de Ceuta · Sede electrónica, «Gestión del Título de Familia Numerosa»', url: NUMEROSA_SEDE },
        { title: 'Ciudad Autónoma de Ceuta · Familia numerosa', url: NUMEROSA_WEB },
      ],
    },
  ],
  notes: [
    {
      title: 'La renta de Ceuta',
      text: 'Ceuta no tiene deducciones propias por hijos: aquí valen las del Estado, con el mínimo por descendientes estatal. Lo propio de la ciudad es la deducción del 60 % por rentas obtenidas en Ceuta.',
    },
    {
      title: 'La sanidad es del INGESA',
      text: 'La sanidad pública de Ceuta la presta el INGESA (Ministerio de Sanidad), no la Ciudad: tarjeta sanitaria, pediatra y revisiones se piden en sus centros de salud.',
    },
  ],
  procedures: {
    'tarjeta-sanitaria-pediatra': {
      title: 'Tarjeta sanitaria y pediatra (INGESA)',
      when: 'Tras el alta en la Seguridad Social. Para elegir médico de familia o pediatra, el INGESA resuelve en 3 meses; si no contesta, se entiende concedido.',
      where:
        'En los centros de salud del INGESA en Ceuta (I, en el Recinto Sur; II, en Otero; y III, en el Tarajal) y en el Hospital Universitario. Elegir médico o pediatra, en la sede del Ministerio de Sanidad (procedimiento «Libre elección de Médico General y Pediatra en el ámbito territorial de Ceuta y Melilla»), con certificado, DNIe o Cl@ve.',
      notes:
        'Para pedir cita en citaweb-ingesa o en la app «Cita INGESA» hace falta el código CIP de la tarjeta sanitaria del niño. Ninguna página oficial del INGESA describe los pasos ni los documentos para dar de alta a un recién nacido: preguntadlo en el INGESA.',
      url: LIBRE_ELECCION,
      source: 'Ministerio de Sanidad · Sede electrónica, procedimiento 080630 · INGESA Ceuta · Guía del Usuario',
    },
    'visita-puerperal': {
      when:
        'La cartera de servicios de atención primaria del INGESA incluye la visita en el primer mes de posparto y las revisiones del niño sano de 0 a 23 meses. No publica el día exacto de la primera visita ni de la primera revisión: preguntadlo al dar el alta.',
      where: 'Vuestro centro de salud del INGESA.',
      url: INGESA_CARTERA,
      source: 'INGESA Ceuta · Cartera de Servicios de Atención Primaria',
    },
  },
  healthService: { title: 'INGESA Ceuta · Guía del Usuario', url: INGESA_GUIA },
}
