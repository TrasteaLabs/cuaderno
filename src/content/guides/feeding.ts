import type { Article, Block } from './model'
import { to } from '../../domain/paths'

/**
 * Guías de alimentación (S8, D29). Cada frase dice de qué punto verificado sale (`from`): de
 * feeding.json (etapas) o de feedingPrep.json (alérgenos y formas). Lo que sale tal cual de los datos
 * («cada vez que come» y qué evitar) se pinta desde ellos.
 */

const SENALES: Block[] = [
  { type: 'p', parts: [{ text: 'Por la edad y por estas cuatro señales, que tienen que darse juntas:', from: 'Señales de preparación' }] },
  {
    type: 'tiles',
    from: 'Señales de preparación',
    items: [
      { icon: 'sentada', text: 'Se sienta con apoyo y sostiene la cabeza' },
      { icon: 'interes', text: 'Muestra interés por la comida' },
      { icon: 'coge', text: 'Coge comida y se la lleva a la boca' },
      { icon: 'traga', text: 'Traga sin empujar la comida con la lengua' },
    ],
  },
  {
    type: 'p',
    muted: true,
    parts: [{ text: 'En cambio, morderse los puños, despertarse más o pedir más tomas no son, por sí solas, señales de que el bebé esté listo. Y empezar a comer no hace que duerma más.', from: 'Morderse los puños' }],
  },
]

const FORMAS: Block = {
  type: 'forms',
  items: [
    { picto: 'cuchara', title: 'Puré o chafado', text: { text: 'Triturado fino al principio; en cuanto lo maneje, chafado con tenedor y con grumos.', from: 'Triturado fino al principio' } },
    {
      picto: 'tira',
      title: 'Para coger con la mano',
      text: { text: 'Trozos alargados del tamaño de un dedo, que agarre con el puño y sobresalgan un poco. Blandos: que se deshagan en la boca.', from: 'Trozos alargados del tamaño de un dedo' },
    },
    { picto: 'trocitos', title: 'Trocitos', text: { text: 'Cuando ya coge cosas pequeñas: trocitos blandos de no más de 1,3 cm.', from: 'Cuando ya coge cosas pequeñas' } },
  ],
}

const ARCADAS: Block = {
  type: 'pair',
  from: 'Arcadas: normales al aprender',
  items: [
    { title: 'Arcada', text: 'Normal mientras aprende a comer.' },
    { title: 'Atragantamiento', text: 'No puede toser ni respirar. Es una emergencia.', tone: 'danger' },
  ],
}

const INTERVALO: Block = {
  type: 'disagree',
  title: '¿Cuántos días entre un alimento nuevo y otro?',
  from: 'Intervalo entre alimentos nuevos',
  rows: [
    { who: 'AEP', what: '«unos días», sin cifra' },
    { who: 'AAP y CDC', what: 'de 3 a 5 días' },
    { who: 'ESPGHAN y NHS', what: 'no fijan días' },
  ],
}

export const COMER_0_6: Article = {
  id: 'comer-0-6',
  module: 'alimentacion',
  kicker: 'Por etapas · 0–6 meses',
  title: 'Antes de empezar: solo leche',
  deck: 'Hasta unos 6 meses, su alimento es la leche. Aquí está lo que conviene saber antes de empezar: desde cuándo y cómo saber si el bebé está listo.',
  summary: 'Solo leche, y cómo saber si el bebé está listo',
  months: [0, 6],
  sections: [
    {
      id: 'leche',
      title: 'Solo leche',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'Lactancia materna exclusiva hasta unos 6 meses, y después seguir junto con los demás alimentos todo el tiempo que madre y bebé quieran.', from: 'Lactancia materna exclusiva hasta unos 6 meses' },
            { text: 'Antes de los 4 meses (17 semanas), nada que no sea leche.', from: 'No introducir alimentos distintos de la leche' },
          ],
        },
        { type: 'p', parts: [{ text: 'Con pecho a demanda no necesita agua ni otros líquidos, ni siquiera con calor.', from: 'Con lactancia materna a demanda' }] },
      ],
    },
    { id: 'lista', title: 'Cómo saber si el bebé está listo', blocks: SENALES },
  ],
  next: 'comer-6-8',
}

export const COMER_6_8: Article = {
  id: 'comer-6-8',
  module: 'alimentacion',
  kicker: 'Por etapas · 6–8 meses',
  title: 'Sus primeras comidas',
  deck: 'Hacia los 6 meses empieza a comer algo más que leche, aunque la leche seguirá siendo lo principal hasta el año. No hay un orden obligatorio: lo que importa es el hierro, no retrasar los alérgenos y que el bebé coma siempre sentado y acompañado.',
  summary: 'Cuándo empezar, qué ofrecer, texturas y seguridad',
  months: [6, 9],
  sections: [
    {
      id: 'cuando',
      title: 'Cuándo empezar',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'Alrededor de los 6 meses, y no más tarde de las 26 semanas.', from: 'Empezar alrededor de los 6 meses' },
            { text: 'Antes de los 4 meses, nada que no sea leche.', from: 'No introducir alimentos distintos de la leche' },
          ],
        },
        { type: 'figure', figure: 'empezar', caption: 'De la leche a la mesa', from: ['Empezar alrededor de los 6 meses', 'No introducir alimentos distintos de la leche', 'Lactancia materna exclusiva hasta unos 6 meses'] },
        {
          type: 'p',
          parts: [
            { text: 'La leche, materna o de fórmula, sigue siendo su alimento principal hasta los 12 meses.', from: 'La leche (materna o fórmula) sigue siendo' },
            { text: 'Si toma pecho, se puede seguir junto con los demás alimentos todo el tiempo que madre y bebé quieran.', from: 'Lactancia materna exclusiva hasta unos 6 meses' },
          ],
        },
        { type: 'h3', text: 'Cómo saber si el bebé está listo' },
        ...SENALES,
      ],
    },
    {
      id: 'que',
      title: 'Qué ofrecer primero',
      blocks: [
        { type: 'p', parts: [{ text: 'No hay un orden obligatorio. Lo que piden todas las fuentes es dar prioridad a los alimentos ricos en hierro.', from: 'No hay un orden obligatorio' }] },
        { type: 'chips', from: 'No hay un orden obligatorio', items: ['Carne', 'Huevo', 'Legumbres', 'Pescado', 'Cereales enriquecidos'] },
        { type: 'link', label: 'Ver lo que aún no ha probado', to: to.feeding },
        { type: 'h3', text: 'Alérgenos, sin retrasarlos' },
        {
          type: 'p',
          parts: [
            { text: 'Huevo bien cocido, cacahuete molido o en crema diluida, pescado, gluten…: se introducen sin retrasarlos, de uno en uno y en pequeñas cantidades.', from: 'Introducir los alimentos alergénicos' },
            { text: 'El gluten, entre los 4 y los 11–12 meses; mejor hacia los 6 y poco a poco al principio.', from: 'Gluten entre los 4 y 11-12 meses' },
          ],
        },
        INTERVALO,
        { type: 'h3', text: 'Para beber, y lo que no se añade' },
        {
          type: 'p',
          parts: [
            { text: 'Agua a sorbos, en vaso abierto, con las comidas.', from: 'Ofrecer agua a sorbos' },
            { text: 'Y en su comida, nada de esto:', from: 'No añadir sal, azúcar, miel' },
          ],
        },
        {
          type: 'tiles',
          crossed: true,
          from: 'No añadir sal, azúcar, miel',
          items: [
            { icon: 'sal', text: 'Sal' },
            { icon: 'azucar', text: 'Azúcar' },
            { icon: 'miel', text: 'Miel' },
            { icon: 'edulcorantes', text: 'Edulcorantes' },
          ],
        },
      ],
    },
    {
      id: 'texturas',
      title: 'Texturas y formas',
      blocks: [
        { type: 'p', parts: [{ text: 'Al principio, purés o alimentos blandos que pueda coger con la mano. Después, avanzar pronto a chafado y grumos.', from: 'Texturas: purés o alimentos blandos' }] },
        { type: 'figure', figure: 'texturas', caption: 'Cómo avanza la textura', from: 'Texturas: purés o alimentos blandos' },
        {
          type: 'disagree',
          title: 'Los grumos, como muy tarde…',
          from: 'Texturas grumosas como muy tarde',
          rows: [
            { who: 'AEP', what: 'a los 8–9 meses' },
            { who: 'ESPGHAN', what: 'entre los 8 y los 10 meses' },
          ],
        },
        { type: 'p', parts: [{ text: 'Hay tres formas de ofrecer los alimentos. En la ficha de cada uno veréis cuáles le van y cómo prepararlo.' }] },
        FORMAS,
        {
          type: 'p',
          parts: [
            { text: 'Purés, trozos (BLW) o una mezcla: ningún método respetuoso es mejor que otro. El BLW no se recomienda si hay fallo de medro o dificultades neurológicas o motoras.', from: 'BLW, purés o mixto' },
            { text: 'Se avanza según lo que maneja, no por el mes.', from: 'Ningún método es mejor que otro' },
          ],
        },
      ],
    },
    {
      id: 'seguridad',
      title: 'Seguridad en cada comida',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'El bebé, siempre sentado y erguido, en la trona o en el regazo, y con un adulto vigilando.', from: 'Que el bebé coma siempre sentado y erguido' },
            { text: 'Al aprender es normal que tenga arcadas; conviene saber distinguirlas.', from: 'Arcadas: normales al aprender' },
          ],
        },
        ARCADAS,
        { type: 'h3', text: 'Cada vez que come' },
        { type: 'meal' },
      ],
    },
    {
      id: 'cuanto',
      title: 'Cuánto y cuántas veces',
      blocks: [
        { type: 'p', parts: [{ text: 'Respetad sus señales de hambre y de saciedad. El reparto es sencillo:', from: 'Respetar las señales de hambre' }] },
        {
          type: 'pair',
          from: 'Respetar las señales de hambre',
          items: [
            { label: 'Vosotros decidís', title: 'qué y cuándo' },
            { label: 'El bebé decide', title: 'cuánto', tone: 'accent' },
          ],
        },
        { type: 'p', parts: [{ text: 'Como orientación, 4 o 5 tomas al día.', from: 'Como orientación, 4 o 5 tomas' }] },
        {
          type: 'figure',
          figure: 'veces',
          caption: 'Un alimento nuevo puede necesitar muchas veces',
          note: { text: 'Puede necesitar entre 10 y 15 veces para aceptar un alimento nuevo. En su registro veréis cuántas veces lo ha probado.', from: 'Puede necesitar 10-15 exposiciones' },
        },
      ],
    },
  ],
  next: 'comer-9-11',
}

export const COMER_9_11: Article = {
  id: 'comer-9-11',
  module: 'alimentacion',
  kicker: 'Por etapas · 9–11 meses',
  title: 'Más texturas y autonomía',
  deck: 'Toca avanzar en texturas, que coma con la mano y que el hierro siga presente cada día.',
  summary: 'Grumos, comer con la mano y hierro cada día',
  months: [9, 12],
  sections: [
    {
      id: 'texturas',
      title: 'Texturas',
      blocks: [
        { type: 'p', parts: [{ text: 'Las texturas con grumos tienen una fecha límite, y en esta etapa ya se alcanza:', from: 'Texturas grumosas como muy tarde' }] },
        {
          type: 'disagree',
          title: 'Los grumos, como muy tarde…',
          from: 'Texturas grumosas como muy tarde',
          rows: [
            { who: 'AEP', what: 'a los 8–9 meses' },
            { who: 'ESPGHAN', what: 'entre los 8 y los 10 meses' },
          ],
        },
      ],
    },
    {
      id: 'sola',
      title: 'Que coma sin ayuda',
      blocks: [
        { type: 'p', parts: [{ text: 'Alimentos para comer con la mano en cada comida, y dejar que coma sin ayuda.', from: 'Alimentos para comer con la mano en cada comida' }] },
        FORMAS,
      ],
    },
    {
      id: 'que',
      title: 'Qué ofrecer',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'Alimentos ricos en hierro, cada día.', from: 'Seguir ofreciendo alimentos ricos en hierro' },
            { text: 'Yogur natural y queso, en pequeñas cantidades; las fuentes no dan la misma edad.', from: 'Yogur natural y queso' },
          ],
        },
        {
          type: 'disagree',
          title: '¿Desde cuándo yogur y queso?',
          from: 'Yogur natural y queso',
          rows: [
            { who: 'AEP', what: 'desde los 9–10 meses, poca cantidad' },
            { who: 'NHS', what: 'queso pasteurizado, antes del año' },
            { who: 'CDC', what: 'yogur sin azúcar, antes del año' },
          ],
        },
      ],
    },
    {
      id: 'evitar',
      title: 'Todavía no',
      blocks: [
        { type: 'p', parts: [{ text: 'Espinacas, acelgas y borraja, no durante el primer año, por los nitratos.', from: 'Evitar espinacas, acelgas y borraja' }] },
        { type: 'link', label: 'Qué evitar y hasta cuándo', detail: 'Todo lo que todavía no conviene, por edades', to: to.guide('que-evitar') },
      ],
    },
  ],
  next: 'comer-12-23',
}

export const COMER_12_23: Article = {
  id: 'comer-12-23',
  module: 'alimentacion',
  kicker: 'Por etapas · 1–2 años',
  title: 'La comida de la familia',
  deck: 'Desde el año puede comer lo mismo que vosotros, adaptado. Cambian la leche y el vaso, y hay algunos límites que conviene conocer.',
  summary: 'Comida familiar adaptada, leche, vaso y límites',
  months: [12, 24],
  sections: [
    {
      id: 'mesa',
      title: 'En la mesa familiar',
      blocks: [
        {
          type: 'p',
          parts: [{ text: 'A los 12 meses puede comer lo mismo que la familia, adaptado: blando y en trozos seguros. Las excepciones son algunos pescados y los alimentos con riesgo de atragantamiento.', from: 'A los 12 meses puede comer lo mismo' }],
        },
        { type: 'link', label: 'Qué evitar y hasta cuándo', detail: 'Todo lo que todavía no conviene, por edades', to: to.guide('que-evitar') },
      ],
    },
    {
      id: 'leche',
      title: 'Leche y bebidas',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'Leche de vaca entera desde los 12 meses: unos 500 ml al día como máximo, contando los demás lácteos (2 o 3 raciones).', from: 'Leche de vaca entera desde los 12 meses' },
            { text: 'No necesita «leches de crecimiento».', from: 'No necesita "leches de crecimiento"' },
          ],
        },
        { type: 'p', parts: [{ text: 'Hacia los 12 meses, beber sobre todo en vaso, y dejar el biberón como muy tarde a los 2 años.', from: 'Beber principalmente de vaso' }] },
      ],
    },
    {
      id: 'azucar',
      title: 'Azúcar y sal',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'Nada de azúcares añadidos ni libres, zumos o bebidas azucaradas hasta al menos los 2 años.', from: 'Evitar azúcares añadidos y libres' },
            { text: 'De sal, como máximo unos 2 g al día de 1 a 3 años.', from: 'Sal: máximo orientativo 2 g/día' },
          ],
        },
      ],
    },
    {
      id: 'apetito',
      title: 'Si come menos',
      blocks: [{ type: 'p', parts: [{ text: 'Desde los 18 meses es habitual que tenga menos apetito, porque crece más despacio. No hay que forzar al bebé.', from: 'Desde los 18 meses es habitual una inapetencia' }] }],
    },
    {
      id: 'pescados',
      title: 'Pescados grandes',
      blocks: [{ type: 'p', parts: [{ text: 'Pez espada o emperador, atún rojo, tiburón (cazón, marrajo…) y lucio: nada hasta los 10 años.', from: 'Pez espada/emperador' }] }],
    },
  ],
  next: 'comer-24-60',
}

export const COMER_24_60: Article = {
  id: 'comer-24-60',
  module: 'alimentacion',
  kicker: 'Por etapas · 2–5 años',
  title: 'De 2 a 5 años',
  deck: 'Come casi de todo. Lo que queda son unos pocos alimentos con riesgo de atragantamiento y alguna bebida.',
  summary: 'Frutos secos, uvas, caramelos y bebidas',
  months: [24, 61],
  sections: [
    {
      id: 'atragantamiento',
      title: 'Riesgo de atragantamiento',
      blocks: [
        {
          type: 'checks',
          items: [
            { lead: 'Frutos secos enteros, no', text: '; molidos o en crema, sí.', from: 'Frutos secos enteros' },
            { lead: 'Uvas', text: ': peladas, sin semillas y cortadas en cuartos a lo largo, hasta al menos los 4 o 5 años.', from: 'Uvas: peladas' },
            { lead: 'Caramelos', text: ': ninguno es seguro antes de los 5 años.', from: 'Caramelos: ninguno' },
          ],
        },
        {
          type: 'disagree',
          title: '¿Hasta cuándo, frutos secos enteros no?',
          from: 'Frutos secos enteros',
          rows: [
            { who: 'NHS', what: 'hasta los 5 años' },
            { who: 'AEP', what: '4–5 años en una página; 5–6 en otra' },
          ],
        },
      ],
    },
    {
      id: 'bebidas',
      title: 'Bebidas',
      blocks: [{ type: 'p', parts: [{ text: 'Las bebidas de arroz no sustituyen a la leche antes de los 5 años, por el arsénico.', from: 'Bebidas de arroz' }] }],
    },
  ],
}

export const QUE_EVITAR: Article = {
  id: 'que-evitar',
  module: 'alimentacion',
  kicker: 'Guía de alimentación',
  title: 'Qué evitar y hasta cuándo',
  deck: 'Lo que todavía no conviene darle, ordenado por la edad hasta la que aplica. Tocad un alimento para ver el detalle.',
  summary: 'Todo lo que todavía no conviene, por edades',
  sections: [{ id: 'lista', title: 'Por edades', blocks: [{ type: 'avoid' }] }],
}

export const ALERGENOS: Article = {
  id: 'alergenos',
  module: 'alimentacion',
  kicker: 'Guía de alimentación',
  title: 'Alérgenos: cómo introducirlos',
  deck: 'Se introducen desde los 6 meses como cualquier otro alimento: de uno en uno y sin retrasarlos, sobre todo el huevo y el cacahuete.',
  summary: 'De uno en uno y sin retrasarlos',
  sections: [
    {
      id: 'como',
      title: 'Cómo',
      blocks: [
        {
          type: 'checks',
          items: [
            { lead: 'Desde los 6 meses', text: ', como cualquier otro alimento, y de uno en uno para poder ver si hay reacción.', from: 'Se introducen desde los ~6 meses' },
            { lead: 'Huevo y cacahuete, sin retrasarlos', text: ': hacerlo más allá de los 6–12 meses puede aumentar el riesgo de alergia. La EAACI sitúa la edad más eficaz entre los 4 y los 6 meses.', from: 'Huevo y cacahuete: retrasarlos' },
            { lead: 'Después, que sigan en su comida', text: ': si los tolera, que formen parte de lo que come habitualmente.', from: 'Una vez introducidos, si los tolera' },
          ],
        },
        INTERVALO,
      ],
    },
    {
      id: 'antes',
      title: 'Antes, con el pediatra',
      blocks: [
        { type: 'p', parts: [{ text: 'Con eccema, una alergia ya diagnosticada o antecedentes en la familia, conviene hablarlo antes con su pediatra.', from: 'Con eccema, una alergia ya diagnosticada' }] },
        { type: 'link', label: 'Los alérgenos que ha probado', detail: 'En su registro de alimentación', to: to.feeding },
      ],
    },
  ],
}

export const CADA_VEZ: Article = {
  id: 'cada-vez-que-come',
  module: 'alimentacion',
  kicker: 'Guía de alimentación',
  title: 'Cada vez que come',
  deck: 'Seis costumbres para que cada comida sea segura, desde la primera.',
  summary: 'El bebé, sentado, acompañado y con calma',
  sections: [
    { id: 'siempre', title: 'Siempre', blocks: [{ type: 'meal' }] },
    {
      id: 'arcadas',
      title: 'Arcada o atragantamiento',
      blocks: [{ type: 'p', parts: [{ text: 'Al aprender es normal que tenga arcadas; conviene saber distinguirlas.', from: 'Arcadas: normales al aprender' }] }, ARCADAS],
    },
  ],
}

export const FEEDING_STAGE_ARTICLES = [COMER_0_6, COMER_6_8, COMER_9_11, COMER_12_23, COMER_24_60]
export const FEEDING_TOPIC_ARTICLES = [QUE_EVITAR, ALERGENOS, CADA_VEZ]
export const FEEDING_ARTICLES: Article[] = [...FEEDING_STAGE_ARTICLES, ...FEEDING_TOPIC_ARTICLES]
