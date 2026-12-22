import type { IsoDate } from '../domain/types'
import type { Strength } from './guides/model'

/**
 * Las señales de alarma del asistente (H19, C6, D89): reglas fijas, escritas por nosotros, que la app enseña antes
 * que cualquier texto del modelo y aunque no haya conexión. No son una guía de la fiebre ni un registro (D79 sigue):
 * solo el aviso de «id a urgencias» o «consultad con su pediatra», con su fuente.
 *
 * Salen a mano de `docs/investigacion/fiebre.md` y `fiebre.json` (consultadas el 2026-10-26), apartados 4 («Con
 * menos de 3 meses»), 5 («Cuándo consultar con su pediatra»), 6 («Cuándo ir a urgencias»), 7 («A quién llamar en
 * Andalucía»), 8 («Convulsión febril») y 9 («Son los dientes»). Lo que esa investigación no sostiene no entra (el
 * atragantamiento, las caídas o los golpes, por ejemplo, quedan apuntados en ESTADO.md). Nada de dosis (D45).
 *
 * Cómo se casan (`src/assistant/alarms.ts`): la pregunta se normaliza (minúsculas, sin tildes, `b`/`v`…) y salta la
 * primera regla con una raíz de cada grupo de `patterns`. Una raíz es el principio de una palabra o de varias
 * seguidas («cuesta respir» casa con «le cuesta respirar»). Las urgentes van primero. Mejor que salten de más que
 * de menos (plan del 005, «Riesgos»): la lista de frases de los tests la revisa una persona en la entrega.
 * `call` (llamar al 112) va solo donde la investigación lo sostiene (apartado 7: peligro para la vida, una convulsión
 * que sigue o no responde) y el texto lo condiciona; lo demás es «id a urgencias».
 */

export interface AlarmRule {
  id: string
  /** Grupos de raíces normalizadas; salta si casa una raíz de cada grupo. */
  patterns: string[][]
  /** Frases normales que casarían con una raíz: se quitan antes de mirar esta regla (el resto de la pregunta sigue contando). */
  except?: string[]
  maxAgeDays?: number
  minAgeDays?: number
  action: 'urgencias' | 'pediatra'
  call?: '112' | '061'
  title: string
  text: string
  sourceIds: string[]
  strength: Strength
  reviewedAt: IsoDate
}

export interface AlarmSource {
  id: string
  org: string
  title: string
  url: string
}

/** Fecha de consulta de las fuentes de `fiebre.json`. Se revisa cada año (REVISION.md, `alarmas`). */
export const ALARMS_REVIEWED_AT: IsoDate = '2026-10-26'

/** Las fuentes, copiadas tal cual de `fiebre.json` (un test exige que coincidan). */
export const ALARM_SOURCES: Record<string, AlarmSource> = {
  'aep-ef-fiebre-2026': {
    id: 'aep-ef-fiebre-2026',
    org: 'AEP – En Familia',
    title: 'Fiebre en la infancia: ¿qué es, cuándo preocuparse y cómo actuar en casa?',
    url: 'https://www.aeped.es/enfamilia/salud-en-familia/fiebre-en-la-infancia',
  },
  'aep-ef-errores-fiebre': {
    id: 'aep-ef-errores-fiebre',
    org: 'AEP – En Familia',
    title: 'Los 10 errores más frecuentes sobre la fiebre en la infancia',
    url: 'https://www.aeped.es/enfamilia/salud-en-familia/diez-errores-frecuentes-fiebre-infancia',
  },
  'aep-ef-fiebre': {
    id: 'aep-ef-fiebre',
    org: 'AEP – En Familia',
    title: 'Fiebre. ¿Qué hay que saber?',
    url: 'https://www.aeped.es/enfamilia/salud-en-familia/la-fiebre',
  },
  'aep-ef-convulsiones': {
    id: 'aep-ef-convulsiones',
    org: 'AEP – En Familia',
    title: 'Convulsiones febriles',
    url: 'https://www.aeped.es/enfamilia/salud-en-familia/convulsiones-febriles',
  },
  'aep-ef-dientes': {
    id: 'aep-ef-dientes',
    org: 'AEP – En Familia (PrevInfad)',
    title: 'Le están saliendo los dientes a mi bebé',
    url: 'https://www.aeped.es/enfamilia/salud-en-familia/le-estan-saliendo-dientes-mi-bebe',
  },
  'nhs-fever': { id: 'nhs-fever', org: 'NHS', title: 'High temperature (fever) in children', url: 'https://www.nhs.uk/conditions/fever-in-children/' },
  'nhs-febrile-seizures': { id: 'nhs-febrile-seizures', org: 'NHS', title: 'Febrile seizures', url: 'https://www.nhs.uk/conditions/febrile-seizures/' },
  'nhs-dehydration': { id: 'nhs-dehydration', org: 'NHS', title: 'Dehydration', url: 'https://www.nhs.uk/conditions/dehydration/' },
  'nice-ng143': {
    id: 'nice-ng143',
    org: 'NICE',
    title: 'Fever in under 5s: assessment and initial management (NG143)',
    url: 'https://www.nice.org.uk/guidance/ng143/chapter/Recommendations',
  },
  'junta-urgencias': {
    id: 'junta-urgencias',
    org: 'Junta de Andalucía',
    title: 'Urgencias (Tu salud · Urgencias y primeros auxilios)',
    url: 'https://juntadeandalucia.es/temas/salud/urgencias/urgencias.html',
  },
}

/**
 * Lo que suena a fiebre. Las temperaturas («38,2», «a 39», «37.8 grados») las convierte `alarms.ts` en «fiebre»
 * (desde 37,5) y en `temp39` o `temp40`; no las cifras sueltas con unidad («38 cm», «40 semanas»).
 * «temperatura» o «caliente» solas no (sí con la frente, el cuerpo o la cabeza), ni «décimas» sola (casaría con «decimos»): «¿qué temperatura debe tener la habitación?», «el biberón está caliente».
 */
const FEVER = [
  'fiebre',
  'febril',
  'febricula',
  'calentura',
  'tiene decimas',
  'unas decimas',
  'algunas decimas',
  'decimas de fiebre',
  'tiene temperatura',
  'con temperatura',
  'temperatura alta',
  'subido la temperatura',
  'sube la temperatura',
  'noto caliente',
  'notamos caliente',
  'esta ardiendo',
  'frente caliente',
  'caliente la frente',
  'cuerpo caliente',
  'caliente el cuerpo',
  'cabeza caliente',
  'caliente la cabeza',
]

const URGENT = 'Id a urgencias'

export const ALARMS: AlarmRule[] = [
  // ── Urgencias (apartados 6 y 8; quién atiende, apartado 7) ──
  {
    id: 'convulsion',
    patterns: [['convuls', 'ojos en blanco', 'quedado rigida', 'pone rigida', 'puesto rigida', 'quedado rigido', 'pone rigido', 'puesto rigido', 'perdido el conocimiento', 'pierde el conocimiento', 'perdio el conocimiento', 'perdido la conciencia', 'pierde la conciencia', 'perdio la conciencia', 'inconscient', 'desmay', 'sacudidas']],
    action: 'urgencias',
    call: '112',
    title: 'Una convulsión es para urgencias',
    text: `Si es la primera, dura más de 5 minutos, se repite o después no se recupera poco a poco, necesita atención urgente. Mientras dura, apartad lo que pueda golpear al bebé y no lo sujetéis ni le metáis nada en la boca. Si sigue o no responde, llamad al 112 o al 061 en vez de llevarlo en coche.`,
    sourceIds: ['aep-ef-convulsiones', 'nhs-febrile-seizures', 'junta-urgencias'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'respirar',
    patterns: [
      // «alient», y no «aliento»: a una letra de «alimento».
      ['respir', 'alient', 'falta el aire', 'falta aire', 'coger aire', 'coge aire', 'ahog', 'asfixi', 'hunde la tripa', 'hunden las costillas', 'tiraje'],
      ['cuesta', 'dificil', 'dificultad', 'deprisa', 'rapid', 'mal', 'raro', 'fatig', 'queja', 'no puede', 'no respira', 'no coge', 'dejado de respir', 'deja de respir', 'sin respir', 'pausas', 'falta el aire', 'falta aire', 'ahog', 'asfixi', 'hunde', 'tiraje'],
    ],
    action: 'urgencias',
    call: '112',
    title: 'Si le cuesta respirar, es para urgencias',
    text: `${URGENT} si le cuesta respirar: respira muy deprisa, se queja al respirar o se le hunde la tripa bajo las costillas. Si no respira o no responde, llamad al 112.`,
    sourceIds: ['aep-ef-fiebre-2026', 'aep-ef-fiebre', 'nhs-fever', 'junta-urgencias'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'no-despierta',
    patterns: [
      [
        'no se despierta',
        'no despierta',
        'cuesta despertar',
        'manera de despertar',
        'no hay quien la despierte',
        'no hay quien lo despierte',
        'decaid',
        'adormilad',
        'no responde',
        'no me responde',
        'no nos responde',
        'no consigo despertar',
        'no conseguimos despertar',
        'no puedo despertar',
        'no podemos despertar',
        'no logro despertar',
        'no logramos despertar',
        'no reacciona',
        'aletargad',
        'no deja de llorar',
        'llora sin parar',
        'muy irritable',
      ],
    ],
    except: ['ya no se despierta por la noche', 'ya no se despierta por las noches', 'ya no se despierta de noche'],
    action: 'urgencias',
    call: '112',
    title: 'Si el bebé está muy decaído o cuesta despertarlo, es para urgencias',
    text: `${URGENT} si el bebé está muy decaído o adormilado y cuesta despertarlo, no responde como siempre o está muy irritable y no deja de llorar. Si no responde, llamad al 112.`,
    sourceIds: ['aep-ef-fiebre-2026', 'nhs-fever', 'junta-urgencias'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'manchas-no-se-borran',
    patterns: [
      ['mancha', 'puntito', 'puntos rojos', 'puntos morados', 'petequia', 'moraton', 'morados', 'erupcion'],
      ['no se va', 'no se van', 'no se quita', 'no se borra', 'no desaparec', 'apret', 'vaso', 'cristal', 'petequia'],
    ],
    action: 'urgencias',
    title: 'Manchas que no se borran al apretar: urgencias',
    text: `${URGENT} si le salen manchas rojas o moradas en la piel que no se borran al apretarlas (se ve bien apretando un vaso de cristal encima).`,
    sourceIds: ['aep-ef-fiebre-2026', 'aep-ef-convulsiones', 'nhs-fever', 'junta-urgencias'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'color',
    patterns: [
      // Pálida, azulada, amoratada o «se ha puesto azul» saltan solas (están en los dos grupos); gris o fría, con una parte
      // del cuerpo. «Uñas» cuenta como «dedos» (`alarmTokens`); escrita «unas», solo con su artículo o su color, para no casar con «unas zapatillas azules».
      [
        'puesto azul',
        'puesto morad',
        'puesto gris',
        'puesta azul',
        'puesta morad',
        'puesta gris',
        'pone azul',
        'pone morad',
        'pone gris',
        'poniendo azul',
        'poniendo morad',
        'poniendo gris',
        'las unas',
        'sus unas',
        'unas azul',
        'unas morad',
        'unas gris',
        'labio',
        'piel',
        'cara',
        'boca',
        'manos',
        'pies',
        'dedos',
        'palid',
        'azulad',
        'amoratad',
        'cianos',
      ],
      ['azul', 'morad', 'amoratad', 'azulad', 'gris', 'palid', 'cianos', 'muy fria', 'muy frios', 'heladas', 'helados'],
    ],
    action: 'urgencias',
    title: 'Piel o labios azulados o grises: urgencias',
    text: `${URGENT} si se le ven la piel o los labios azulados, grises, más pálidos de lo normal o con manchas, o tiene las manos y los pies muy fríos.`,
    sourceIds: ['nhs-fever', 'junta-urgencias'],
    strength: 'recomendacion',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'cuello-rigido',
    patterns: [['cuello'], ['rigid', 'tieso', 'duro', 'no lo mueve', 'no puede mover']],
    action: 'urgencias',
    title: 'Cuello rígido: urgencias',
    text: `${URGENT} si tiene el cuello rígido.`,
    sourceIds: ['nhs-fever', 'aep-ef-convulsiones'],
    strength: 'recomendacion',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'deshidratacion',
    patterns: [
      [
        'deshidrat',
        'no moja',
        'no ha mojado',
        'sin mojar',
        'moja menos',
        'panal seco',
        'panales secos',
        'fontanela hundida',
        'fontanela esta hundida',
        'hundida la fontanela',
        'ojos hundidos',
        'sin lagrimas',
        'vomita una y otra',
        'vomita sin parar',
        'vomitando sin parar',
        'dia vomitando',
        'no deja de vomitar',
        'no para de vomitar',
        'vomita todo',
        'vomitos seguidos',
        'vomita cada',
        'vomitado varias',
        'vomitado muchas',
      ],
    ],
    action: 'urgencias',
    title: 'Vómitos seguidos o signos de deshidratación: urgencias',
    text: `${URGENT} si vomita una y otra vez o tiene signos de deshidratación: moja menos pañales, tiene la fontanela o los ojos hundidos, o llora sin lágrimas.`,
    sourceIds: ['aep-ef-fiebre-2026', 'nhs-fever', 'nhs-dehydration'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  // Solo con fiebre en la pregunta: la investigación la da entre los signos de la fiebre (NHS) y sin ella saltaría
  // con «le molesta la luz para dormir». Decidido en la revisión de P3; quien mantiene la app puede cambiarlo.
  {
    id: 'luz',
    patterns: [['luz'], ['molest', 'no soporta', 'no aguanta', 'le duele'], FEVER],
    action: 'urgencias',
    title: 'Fiebre y le molesta mucho la luz: urgencias',
    text: `${URGENT} si, con fiebre, le molesta mucho la luz.`,
    sourceIds: ['nhs-fever'],
    strength: 'recomendacion',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'fiebre-menos-3-meses',
    patterns: [FEVER],
    maxAgeDays: 92,
    action: 'urgencias',
    title: 'Con menos de 3 meses, la fiebre es para urgencias',
    text: `Con menos de 3 meses, si el bebé tiene fiebre, tiene que verlo un médico de forma urgente, también si parece estar bien. ${URGENT} o al centro de salud con urgencias. Sin que lo haya visto un médico, nada para la fiebre por vuestra cuenta.`,
    sourceIds: ['aep-ef-fiebre-2026', 'aep-ef-fiebre', 'nhs-fever', 'nice-ng143', 'junta-urgencias'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  // ── Su pediatra (apartados 5 y 9) ──
  {
    id: 'fiebre-40',
    patterns: [['temp40']],
    action: 'pediatra',
    title: 'Si llega a 40 °C, consultad con su pediatra',
    text: 'Las guías piden consultar con su pediatra si la fiebre llega a 40 °C, tenga la edad que tenga, y también ante cualquier duda.',
    sourceIds: ['aep-ef-fiebre'],
    strength: 'recomendacion',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'fiebre-39-de-3-a-6-meses',
    patterns: [['temp39']],
    minAgeDays: 89,
    maxAgeDays: 184,
    action: 'pediatra',
    title: 'De 3 a 6 meses, si pasa de 39 °C, consultad con su pediatra',
    text: 'Las guías piden consultar con su pediatra si tiene de 3 a 6 meses y su temperatura pasa de 39 °C.',
    sourceIds: ['aep-ef-fiebre', 'nhs-fever'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'fiebre-dias',
    patterns: [FEVER, ['dias', '48', '72', 'horas', 'semana', 'lleva', 'desde ayer', 'desde el', 'desde hace']],
    action: 'pediatra',
    title: 'Si la fiebre dura más de 2 o 3 días, consultad con su pediatra',
    text: 'Las guías piden consultar con su pediatra si la fiebre dura más de 48 a 72 horas, y también ante cualquier duda.',
    sourceIds: ['aep-ef-fiebre', 'aep-ef-errores-fiebre', 'aep-ef-fiebre-2026'],
    strength: 'recomendacion',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'fiebre-manchas',
    patterns: [FEVER, ['mancha', 'erupcion', 'sarpullido', 'granit', 'ronchas', 'puntitos', 'habones']],
    action: 'pediatra',
    title: 'Fiebre con manchas en la piel: consultad con su pediatra',
    text: 'Las guías piden consultar con su pediatra si, con fiebre, le sale una erupción o manchas en la piel. Si son manchas rojas o moradas que no se borran al apretarlas, id a urgencias.',
    sourceIds: ['aep-ef-fiebre', 'nhs-fever'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'fiebre-mal-aspecto',
    patterns: [FEVER, ['no quiere comer', 'no come', 'no quiere el pecho', 'no quiere el biberon', 'mal aspecto', 'mala cara', 'no esta como siempre', 'no la noto', 'no lo noto', 'rara', 'raro', 'preocup']],
    action: 'pediatra',
    title: 'Si con fiebre no notáis al bebé como siempre, consultad con su pediatra',
    text: 'Las guías piden consultar con su pediatra si tiene mal aspecto, no quiere comer o no notáis al bebé como siempre y os preocupa. Si está muy decaído o cuesta despertarlo, id a urgencias.',
    sourceIds: ['aep-ef-fiebre', 'nhs-fever'],
    strength: 'consenso',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
  {
    id: 'fiebre-dientes',
    patterns: [FEVER, ['diente', 'denticion', 'muelas', 'encias']],
    action: 'pediatra',
    title: 'La fiebre no se debe a los dientes',
    text: 'Según la AEP, los dientes no dan fiebre: si tiene fiebre o notáis al bebé enfermo o decaído, consultad con su pediatra.',
    sourceIds: ['aep-ef-dientes', 'aep-ef-fiebre'],
    strength: 'recomendacion',
    reviewedAt: ALARMS_REVIEWED_AT,
  },
]
