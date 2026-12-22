import type { AidGuide } from './base'

/**
 * Ayudas que ya no se proponen (019): las municipales (fuera del alcance de la app) y las cerradas. Se conservan para
 * pintar el trámite de quien ya la apuntó; nunca salen en la lista de Ayudas.
 */
export const RETIRED_AIDS: AidGuide[] = [
  {
    id: 'cheque-bebe-cordoba',
    title: 'Cheque Bebé de Córdoba',
    group: 'nacer',
    level: 'andalucia',
    authority: 'Ayuntamiento de Córdoba',
    retired: 'Es del Ayuntamiento de Córdoba (la app no tiene ayudas municipales) y su convocatoria de 2026 está cerrada.',
    who: 'familia',
    amount: '500 € una vez',
    what: 'El Ayuntamiento de Córdoba da 500 € por cada niño o niña nacido o adoptado entre el 1 de noviembre de 2025 y el 31 de octubre de 2026. Se cobra en un solo pago, por transferencia, y no depende de los ingresos.',
    requirements: [
      'Haber nacido entre el 1 de noviembre de 2025 y el 31 de octubre de 2026.',
      'Quien la pide (uno de los dos) tiene vecindad en el municipio de Córdoba y está empadronado allí desde, al menos, el 1 de enero de 2025.',
      'El bebé, empadronado en el mismo domicilio que quien la pide, o con el empadronamiento ya solicitado.',
      'Solo la puede cobrar uno de los dos progenitores por cada hijo o hija.',
      'No estar en las prohibiciones generales de la Ley de Subvenciones. Las deudas con Hacienda o con la Seguridad Social no impiden pedirla.',
    ],
    how: [
      'Rellenad el formulario en la web del programa: solo se puede rellenar en línea. Adjuntad allí los documentos.',
      'Al pulsar «Enviar», descargad la solicitud que se genera (también llega por correo electrónico).',
      'Presentadla dirigida a «LA0003767 Administración de Servicios Sociales»: en el Registro Electrónico del Ayuntamiento (dándoos antes de alta como interesados) o en persona en una oficina de registro (OAMR).',
      'Resuelven en 6 meses como mucho y avisan por SMS cuando lo publican en la web del programa.',
    ],
    documents: [
      'DNI en vigor de quien la pide',
      'Todas las páginas del libro de familia o, si no hay, el certificado de nacimiento',
      'Certificado de empadronamiento histórico colectivo (no hace falta si en el formulario autorizáis que lo consulten)',
      'Si el bebé aún no está empadronado, la solicitud de su empadronamiento',
    ],
    when: 'Hasta el 16 de noviembre de 2026, o antes si se acaba el dinero de la convocatoria (un millón de euros). Se atiende por orden de llegada al registro, así que conviene no esperar.',
    deadline: '2026-11-16',
    birthWindow: { from: '2025-11-01', to: '2026-10-31' },
    notes: [
      'Es compatible con cualquier otra ayuda.',
      'No se declara en la renta: las ayudas familiares por nacimiento de cualquier Administración están exentas del IRPF.',
      'Dudas: 957 49 99 00 o chequebebe@ayuncordoba.es.',
    ],
    applyUrl: 'https://programachequebebe.cordoba.es',
    applyLabel: 'Rellenar la solicitud',
    infoUrl: 'https://chequebebe.cordoba.es',
    sources: [
      { title: 'Ayuntamiento de Córdoba · Bases y convocatoria del Cheque Bebé 2026', url: 'https://chequebebe.cordoba.es/wp-content/uploads/2026/02/BASES-Y-CONVOCATORIA-DE-AYUDAS-CHEQUE-BEBE-CORDOBA-ANO-2026.pdf' },
      { title: 'Ayuntamiento de Córdoba · Preguntas frecuentes del Cheque Bebé', url: 'https://chequebebe.cordoba.es/preguntas-frecuentes/' },
    ],
  },
]
