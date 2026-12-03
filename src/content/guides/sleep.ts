import type { Article } from './model'
import { to } from '../../domain/paths'

/**
 * Guías de sueño (S8, D29). Cada frase dice de qué punto verificado de sleep.json sale (`from`).
 * Redactar es ordenar y unir; nunca añadir.
 */

export const DORMIR_SEGURO: Article = {
  id: 'dormir-seguro',
  module: 'sueno',
  kicker: 'Guía de sueño',
  title: 'Dormir seguro',
  deck: 'Casi todo se resume en cuatro gestos: boca arriba, en su cuna, sin nada blando alrededor y sin humo. Aquí está cada uno con detalle, y las situaciones en las que hay que tener más cuidado.',
  summary: 'Boca arriba, en su cuna, nada blando y sin humo',
  intro: [
    {
      type: 'essentials',
      title: 'Lo esencial',
      items: [
        { text: 'Siempre boca arriba, también en las siestas.', from: 'Boca arriba siempre' },
        { text: 'En su cuna, en vuestra habitación, al menos los primeros 6 meses.', from: 'Cuna en la habitación de los padres' },
        { text: 'Colchón firme, sábana ajustable y nada más en la cuna.', from: 'Colchón firme y plano' },
        { text: 'Sin humo de tabaco, alcohol ni drogas.', from: 'Sin humo de tabaco' },
      ],
    },
  ],
  sections: [
    {
      id: 'acostarla',
      title: 'Cómo acostar al bebé',
      blocks: [
        { type: 'p', parts: [{ text: 'Boca arriba siempre, en las siestas y por la noche. De lado tampoco es seguro.', from: 'Boca arriba siempre' }] },
        {
          type: 'figure',
          figure: 'cuna',
          caption: 'Así es una cuna segura',
          legend: [
            { lead: 'Boca arriba', text: ', en las siestas y por la noche.', from: 'Boca arriba siempre' },
            { lead: 'Colchón firme y plano', text: ', con sábana ajustable.', from: 'Colchón firme y plano' },
            { lead: 'Nada blando dentro', text: ': ni almohadas, edredones, mantas sueltas, protectores, peluches, nidos ni posicionadores.', from: 'Colchón firme y plano' },
            { lead: 'Sin gorro en casa', text: ' y sin abrigar de más al bebé.', from: 'Evitar el sobrecalentamiento' },
          ],
        },
        { type: 'p', parts: [{ text: 'Envolver al bebé no reduce el riesgo. Si lo envolvéis, dejad de hacerlo cuando intente darse la vuelta, que suele ser hacia los 3 o 4 meses, y nunca con nada que pese.', from: 'Envolver no reduce el riesgo' }] },
      ],
    },
    {
      id: 'donde',
      title: 'Dónde duerme: cuna, cama y sofá',
      blocks: [
        { type: 'p', parts: [{ text: 'Lo recomendado es que duerma en su cuna, en vuestra habitación: compartir la habitación, no la cama, al menos los primeros 6 meses.', from: 'Cuna en la habitación de los padres' }] },
        {
          type: 'options',
          items: [
            { mark: 'si', title: 'Su cuna, en vuestra habitación', text: { text: 'Lo recomendado, al menos los primeros 6 meses.', from: 'Cuna en la habitación de los padres' } },
            {
              mark: 'cuidado',
              title: 'Vuestra cama',
              text: { text: 'No, si se da cualquiera de estas situaciones:', from: 'No hacer colecho si' },
              list: [
                'Tiene menos de 3 meses.',
                'Fue prematura o nació con bajo peso.',
                'Algún adulto fuma o ha tomado alcohol, drogas o sedantes.',
                'Estáis muy cansados.',
                'La superficie es blanda.',
                'En la cama duermen otros niños, más personas o mascotas.',
              ],
            },
            { mark: 'no', title: 'Sofá o sillón', text: { text: 'Nunca dormir con el bebé en un sofá o un sillón.', from: 'Nunca dormir con el bebé en sofá' } },
          ],
        },
      ],
    },
    {
      id: 'protege',
      title: 'Lo que protege',
      blocks: [
        { type: 'p', parts: [{ text: 'Además de cómo y dónde duerme, hay cosas que reducen el riesgo por sí mismas.' }] },
        {
          type: 'checks',
          items: [
            { lead: 'La lactancia materna', text: ', si es posible.', from: 'Lactancia materna si es posible' },
            { lead: 'El chupete para dormir.', text: ' Si toma pecho, cuando la lactancia esté establecida. Si se le cae mientras duerme, no hace falta volver a ponérselo.', from: 'Chupete para dormir' },
            { lead: 'Las vacunas', text: ', al día.', from: 'Vacunas al día' },
            { lead: 'Un ambiente sin humo', text: ', en el embarazo y después, y sin alcohol ni drogas.', from: 'Sin humo de tabaco' },
          ],
        },
        { type: 'p', muted: true, parts: [{ text: 'Lo que no hace falta: monitores en casa de forma rutinaria.', from: 'No usar monitorización domiciliaria' }] },
      ],
    },
    {
      id: 'calor',
      title: 'Que no pase calor',
      blocks: [
        { type: 'p', parts: [{ text: 'Sin abrigar de más al bebé y sin gorro dentro de casa. Para la habitación, las fuentes dan cifras distintas.', from: 'Evitar el sobrecalentamiento' }] },
        { type: 'figure', figure: 'temperatura', caption: 'Temperatura de la habitación', from: 'Evitar el sobrecalentamiento' },
        {
          type: 'disagree',
          title: 'Las fuentes no coinciden',
          from: 'Evitar el sobrecalentamiento',
          rows: [
            { who: 'NHS', what: 'de 16 a 20 °C' },
            { who: 'AAP', what: 'de 20 a 22 °C' },
            { who: 'Las dos', what: 'que no pase calor' },
          ],
        },
      ],
    },
    {
      id: 'fuera',
      title: 'Fuera de la cuna',
      blocks: [
        {
          type: 'p',
          parts: [{ text: 'Si se duerme en la silla del coche, el carrito, la hamaca o el portabebés, pasad al bebé a una superficie plana y firme en cuanto podáis.', from: 'Si se duerme en silla de coche' }],
        },
        { type: 'p', parts: [{ text: 'Un rato boca abajo cada día, con el bebé despierto y siempre vigilado.', from: 'Tiempo boca abajo cada día' }] },
      ],
    },
    {
      id: 'en-cuenta',
      title: 'Para tener en cuenta',
      blocks: [
        { type: 'p', parts: [{ lead: 'Si fue prematura', text: ', estas pautas valen hasta un año después de la fecha prevista de parto.', from: 'Prematuros: seguir estas pautas' }] },
        { type: 'p', parts: [{ lead: 'Que las conozca todo el que cuide al bebé.', text: ' Compartidlas con todas las personas que se queden con el bebé.', from: 'Compartir estas pautas' }] },
      ],
    },
  ],
}

const VENTANAS = {
  id: 'ventanas',
  title: '¿Y las ventanas de sueño?',
  blocks: [
    {
      type: 'p' as const,
      parts: [
        {
          text: 'Las «ventanas de sueño» (cuánto tiempo aguanta despierto el bebé entre siestas) no aparecen en las guías de la AEP, la AAP, la AASM, la OMS, el NHS ni los CDC. Por eso la app no da cifras: en Tendencias, «Tiempo sin dormir», veréis solo las suyas.',
          from: 'Las «ventanas de sueño»',
        },
      ],
    },
  ],
}

export const SUENO_0_3: Article = {
  id: 'sueno-0-3',
  module: 'sueno',
  kicker: 'Guía de sueño · 0–3 meses',
  title: 'Cómo duerme en sus primeros meses',
  deck: 'En estas semanas no hay horario: duerme repartido entre el día y la noche y se despierta a menudo para comer. Es lo normal.',
  summary: 'Qué es normal de 0 a 3 meses',
  months: [0, 4],
  sections: [
    { id: 'cuanto', title: 'Cuánto duerme', blocks: [{ type: 'hours', band: '0-3 meses' }] },
    {
      id: 'horario',
      title: 'Sin horario todavía',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'Duerme repartido entre el día y la noche y se despierta cada 1 a 3 horas para comer; todavía no distingue el día de la noche.', from: 'Sin patrón regular' },
            { text: 'Que se despierte tan a menudo es normal: es para comer.', from: 'Despertares frecuentes y normales' },
          ],
        },
      ],
    },
    {
      id: 'ayuda',
      title: 'Lo que ayuda',
      blocks: [
        {
          type: 'checks',
          items: [
            { lead: 'No hace falta despertar al bebé para comer', text: ', salvo que su pediatra lo indique.', from: 'No despertar al bebé para comer' },
            { lead: 'Luz de día y oscuridad de noche', text: ': le ayudan a diferenciarlos.', from: 'Luz de día y oscuridad de noche' },
          ],
        },
        { type: 'link', label: 'Dormir seguro', detail: 'Boca arriba, en su cuna, nada blando y sin humo', to: to.guide('dormir-seguro') },
      ],
    },
    VENTANAS,
  ],
  next: 'sueno-4-12',
}

export const SUENO_4_12: Article = {
  id: 'sueno-4-12',
  module: 'sueno',
  kicker: 'Guía de sueño · 4–12 meses',
  title: 'Cómo duerme de 4 a 12 meses',
  deck: 'Las siestas se van ordenando y las noches se alargan, aunque despertarse de noche sigue siendo normal todo el primer año.',
  summary: 'Siestas, noches y lo que ayuda en el primer año',
  months: [4, 12],
  sections: [
    { id: 'cuanto', title: 'Cuánto duerme', blocks: [{ type: 'hours', band: '4-12 meses' }] },
    {
      id: 'siestas',
      title: 'Las siestas',
      blocks: [{ type: 'p', parts: [{ text: 'Desde los 3 meses suelen hacer 2 o 3 siestas, de 30 minutos a 2 horas. Hacia los 6–7 meses se quedan en dos: una por la mañana y otra después del mediodía.', from: 'Desde los 3 meses suelen hacer' }] }],
    },
    {
      id: 'noches',
      title: 'Las noches',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'Despertarse por la noche es normal durante todo el primer año. Hacia los 6 meses muchos duermen hasta unas 5 horas seguidas; el NHS añade que algunos llegan a 5–8 horas entre los 3 y los 6 meses, pero no todos.', from: 'Despertarse por la noche es normal' },
            { text: 'Entre los 8 y los 12 meses, la angustia de separación puede hacer que se despierte más.', from: 'Despertarse por la noche es normal' },
          ],
        },
      ],
    },
    {
      id: 'ayuda',
      title: 'Lo que ayuda',
      blocks: [
        {
          type: 'checks',
          items: [
            { lead: 'Una rutina relajante que termine en la cuna', text: ', y acostar al bebé con sueño pero despierto cuando se pueda.', from: 'Rutina relajante que termine en la cuna' },
            { lead: 'Empezar a comer no hace que duerma más', text: ' por la noche, ni adelantarlo.', from: 'Empezar los sólidos (o adelantarlos)' },
          ],
        },
        { type: 'link', label: 'Rutinas que ayudan', detail: 'Luz de día, calma de noche y una rutina antes de dormir', to: to.guide('rutinas') },
      ],
    },
    VENTANAS,
  ],
  next: 'sueno-1-2',
}

export const SUENO_1_2: Article = {
  id: 'sueno-1-2',
  module: 'sueno',
  kicker: 'Guía de sueño · 1–2 años',
  title: 'Cómo duerme de 1 a 2 años',
  deck: 'De dos siestas se pasa a una, y aunque muchas noches son más largas, los despertares siguen siendo frecuentes.',
  summary: 'De dos siestas a una, y noches más largas',
  months: [12, 36],
  sections: [
    { id: 'cuanto', title: 'Cuánto duerme', blocks: [{ type: 'hours', band: '1-2 años' }] },
    {
      id: 'siestas',
      title: 'Las siestas',
      blocks: [{ type: 'p', parts: [{ text: 'Hasta los 18 meses, una siesta por la mañana y otra por la tarde; después, lo habitual es una sola, tras la comida.', from: 'Hasta los 18 meses, siesta' }] }],
    },
    {
      id: 'noches',
      title: 'Las noches',
      blocks: [
        {
          type: 'p',
          parts: [{ text: 'Los despertares siguen siendo frecuentes: se despiertan por la noche entre el 20 y el 40 % de los menores de 3 años. Desde el año, algunos duermen de 6 a 8 horas seguidas.', from: 'Siguen siendo frecuentes' }],
        },
      ],
    },
    {
      id: 'ayuda',
      title: 'Lo que ayuda',
      blocks: [
        {
          type: 'checks',
          items: [
            { lead: 'Horarios parecidos cada día', text: ' para acostarse y levantarse, y una rutina tranquila: baño, cuento.', from: 'Horarios de acostarse y levantarse' },
            { lead: 'Sin pantallas antes de los 2 años.', text: ' La OMS lo concreta: ningún rato de pantalla sedentario al año, y como mucho 1 hora a los 2 años.', from: 'Sin pantallas en menores de 2 años' },
          ],
        },
      ],
    },
  ],
  next: 'sueno-3-5',
}

export const SUENO_3_5: Article = {
  id: 'sueno-3-5',
  module: 'sueno',
  kicker: 'Guía de sueño · 3–5 años',
  title: 'Cómo duerme de 3 a 5 años',
  deck: 'La siesta se va dejando y los despertares son cada vez menos.',
  summary: 'La siesta se deja y los despertares bajan',
  months: [36, 61],
  sections: [
    { id: 'cuanto', title: 'Cuánto duerme', blocks: [{ type: 'hours', band: '3-5 años' }] },
    {
      id: 'siesta',
      title: 'La siesta',
      blocks: [{ type: 'p', parts: [{ text: 'La siesta es normal hasta los 3 o 4 años; muchos la dejan solos hacia los 4 o 5, y se cambia por un rato de descanso tranquilo.', from: 'Siesta normal hasta los 3-4 años' }] }],
    },
    {
      id: 'noches',
      title: 'Las noches',
      blocks: [{ type: 'p', parts: [{ text: 'Cada vez se despiertan menos: el 15 % a los 3 años y el 2 % a los 5.', from: '15 % a los 3 años' }] }],
    },
    {
      id: 'consultar',
      title: 'Cuándo comentarlo',
      blocks: [{ type: 'p', parts: [{ text: 'Si más allá de los 5 o 6 años sigue necesitando dormir de día de forma habitual, conviene comentarlo con su pediatra.', from: 'Consultar si sigue necesitando dormir de día' }] }],
    },
  ],
}

export const RUTINAS: Article = {
  id: 'rutinas',
  module: 'sueno',
  kicker: 'Guía de sueño',
  title: 'Rutinas que ayudan',
  deck: 'No hay un método único que funcione con todos los bebés, pero sí costumbres que ayudan: una rutina tranquila, horarios regulares y calma por la noche.',
  summary: 'Luz de día, calma de noche y una rutina antes de dormir',
  sections: [
    {
      id: 'antes',
      title: 'Antes de dormir',
      blocks: [
        {
          type: 'checks',
          items: [
            { lead: 'Una rutina relajante y predecible', text: ' (baño, masaje, cuento, canción) que termine en el dormitorio.', from: 'Rutina relajante y predecible' },
            { lead: 'Horarios', text: ' relativamente regulares.', from: 'Horarios relativamente regulares' },
            { lead: 'Acostar al bebé con sueño pero aún despierto', text: ', siempre que se pueda.', from: 'Acostar al bebé con sueño pero aún despierto' },
          ],
        },
      ],
    },
    {
      id: 'dia-noche',
      title: 'De día y de noche',
      blocks: [{ type: 'p', parts: [{ text: 'Luz natural de día. De noche, ambiente tranquilo: luz tenue, voz baja y sin juegos.', from: 'Luz natural de día' }] }],
    },
    {
      id: 'llanto',
      title: 'Cuando llora',
      blocks: [
        {
          type: 'p',
          parts: [
            { text: 'Responder con calma, comprobando qué necesita: hambre, temperatura, pañal o consuelo.', from: 'Responder al llanto con calma' },
            { text: 'No existe un método único que funcione para todos los bebés.', from: 'No existe un método único' },
          ],
        },
      ],
    },
    {
      id: 'biberon',
      title: 'Sin biberón en la cama',
      blocks: [{ type: 'p', parts: [{ text: 'No acostar al bebé con un biberón de leche o de zumo, por las caries.', from: 'No acostar al bebé con biberón' }] }],
    },
  ],
}

export const CONSULTAR_SUENO: Article = {
  id: 'consultar-sueno',
  module: 'sueno',
  kicker: 'Guía de sueño',
  title: 'Cuándo comentarlo con el pediatra',
  deck: 'Estas situaciones conviene comentarlas con su pediatra. No son un diagnóstico: son motivos para preguntar.',
  summary: 'Las señales para consultarlo',
  sections: [
    {
      id: 'senales',
      title: 'Conviene comentarlo si…',
      blocks: [
        {
          type: 'list',
          items: [
            { text: 'Ronca mucho de forma habitual, hace pausas al respirar o respira con ruido.', from: 'Ronca mucho de forma habitual' },
            { text: 'Le cuesta mucho dormir y además está mal.', from: 'Mucha dificultad para dormir' },
            { text: 'Duerme mucho peor que antes, después de haber dormido bien.', from: 'El sueño empeora de forma llamativa' },
            { text: 'Tiene mucho cansancio durante el día.', from: 'Mucho cansancio durante el día' },
            { text: 'Hace siestas muy largas o muy frecuentes para su edad.', from: 'Siestas muy largas o frecuentes' },
            { text: 'Os preocupa mucho su descanso, o el vuestro.', from: 'Preocupación importante por el descanso' },
          ],
        },
      ],
    },
  ],
}

export const SLEEP_ARTICLES: Article[] = [DORMIR_SEGURO, SUENO_0_3, SUENO_4_12, SUENO_1_2, SUENO_3_5, RUTINAS, CONSULTAR_SUENO]
export const SLEEP_AGE_ARTICLES = [SUENO_0_3, SUENO_4_12, SUENO_1_2, SUENO_3_5]
