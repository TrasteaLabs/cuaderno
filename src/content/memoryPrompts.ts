/**
 * Preguntas de la entrevista de cumpleaños (D32). Las de «para empezar un momento» se quitaron (U3-01).
 * No son información médica ni de desarrollo: son ideas para escribir, así que no llevan fuente.
 * Nunca valoran nada ni dicen lo que «debería» hacer a su edad.
 */



export interface InterviewQuestion {
  id: string
  text: string
  /** Etiqueta corta para el selector de «Cómo han cambiado sus respuestas». */
  short: string
}

/** Las mismas preguntas cada año. Solo se añaden al final: así se pueden comparar los años. */
export const INTERVIEW_QUESTIONS: InterviewQuestion[] = [
  { id: 'gusta-hacer', text: '¿Qué es lo que más te gusta hacer?', short: 'Lo que más le gusta' },
  { id: 'amigo', text: '¿Quién es tu mejor amigo o amiga?', short: 'Su mejor amistad' },
  { id: 'mayor', text: '¿Qué quieres ser de mayor?', short: 'De mayor' },
  { id: 'comida', text: '¿Cuál es tu comida favorita?', short: 'Su comida' },
  { id: 'color', text: '¿Cuál es tu color favorito?', short: 'Su color' },
  { id: 'cancion', text: '¿Qué canción te gusta cantar?', short: 'Su canción' },
  { id: 'juguete', text: '¿Cuál es tu juguete o juego favorito?', short: 'Su juego' },
  { id: 'feliz', text: '¿Qué te pone muy feliz?', short: 'Lo que le hace feliz' },
  { id: 'miedo', text: '¿Qué te da miedo?', short: 'Lo que le da miedo' },
  { id: 'mama-papa', text: '¿Qué es lo que más te gusta hacer con mamá y con papá?', short: 'Con mamá y papá' },
]
