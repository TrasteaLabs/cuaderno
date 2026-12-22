import type { AssistantSettings } from '../../assistant/settings'

/**
 * Dónde se ve la tortuga (005, plan › «Dónde se ve la tortuga»; diseno.md › «Dónde está, en cada pantalla»). Pura:
 * no importa las pantallas ni el asistente pesado. Va apoyada en el primer bloque con superficie de las cuatro
 * pestañas y de seis pantallas de consulta (con «Para el pediatra», 006); en el resto, no hay tortuga. Un test falla si una ruta de `ROUTES` no
 * está clasificada: una ruta nueva obliga a decidir.
 */
export type TurtleScreen = 'hoy' | 'diario' | 'recuerdos' | 'expediente' | 'vacunas' | 'crecimiento' | 'sueno' | 'alimentacion' | 'dudas' | 'pediatra' | 'recuerdo'

/**
 * `side`: a la derecha (`end`) salvo que la esquina de arriba a la derecha del bloque lleve un control (el expediente: «Copiar»),
 * y entonces a la izquierda con el dibujo en espejo. `bubble`: solo en las pestañas (la burbuja llega en P5b).
 */
export const TURTLE_SCREENS: Record<TurtleScreen, { side: 'end' | 'start'; bubble: boolean }> = {
  hoy: { side: 'end', bubble: true },
  diario: { side: 'end', bubble: true },
  recuerdos: { side: 'end', bubble: true },
  expediente: { side: 'start', bubble: true },
  vacunas: { side: 'end', bubble: false },
  crecimiento: { side: 'end', bubble: false },
  sueno: { side: 'end', bubble: false },
  alimentacion: { side: 'end', bubble: false },
  dudas: { side: 'end', bubble: false },
  // 006 P6: «Para el pediatra», de consulta y sin burbuja (P7 la apoya en el bloque de redactar).
  pediatra: { side: 'end', bubble: false },
  // 007 P1: el borrador de un pie o de un mes, dentro de un formulario (sin ruta ni burbuja: solo piensa mientras redacta).
  recuerdo: { side: 'end', bubble: false },
}

/** Las rutas de las pantallas de consulta con tortuga (las pestañas no son rutas). */
export const TURTLE_ROUTES: Partial<Record<TurtleScreen, string>> = {
  vacunas: '/vacunas',
  crecimiento: '/crecimiento',
  sueno: '/sueno',
  alimentacion: '/alimentacion',
  dudas: '/dudas',
  pediatra: '/pediatra',
}

/** Las rutas sin tortuga: hojas, cubiertas, formularios, Ajustes y lo suyo, los recuerdos, la conversación… */
export const NO_TURTLE_ROUTES: readonly string[] = [
  '/registro/:id',
  '/nuevo/:type',
  '/editar/:id',
  '/buscar',
  '/calendario',
  '/perfil',
  '/hijo-nuevo',
  '/papeles',
  '/ayudas',
  '/ayudas/:id',
  '/ficha',
  '/consultas',
  '/medicacion',
  '/contactos',
  '/sueno/guia',
  '/ajustes',
  '/avisos',
  '/alimentacion/guia',
  '/guia/:id',
  '/alimento/:id',
  '/recuerdos/meses',
  '/recuerdos/primer-mes',
  '/recuerdos/mes/:n',
  '/recuerdos/momentos',
  '/recuerdos/hitos',
  '/recuerdos/cartas',
  '/recuerdos/voz',
  '/recuerdos/palabras',
  '/recuerdos/entrevistas',
  '/recuerdos/albumes',
  '/recuerdos/album',
  '/recuerdos/juntas',
  '/recuerdos/camara',
  '/recuerdos/foto',
  '/ajustes/archivo',
  '/ajustes/copia',
  '/ajustes/sincronizar',
  '/ajustes/movil',
  '/ajustes/actualizaciones',
  '/ajustes/prueba',
  '/ajustes/almacenamiento',
  // La conversación: allí la tortuga va apoyada en el campo (P6), no en un bloque.
  '/asistente',
  // Sus ajustes y el aviso (P7): son de Ajustes. Apagado, Ajustes › Asistente la enseña como dibujo, sin apoyarla.
  '/ajustes/asistente',
  '/ajustes/asistente/aviso/:provider',
]

/** «Se ve»: con el asistente activado y la tortuga a la vista (H6, H9). */
export function turtleVisible(settings: Pick<AssistantSettings, 'enabled' | 'turtle'> | null): boolean {
  return !!settings && settings.enabled && settings.turtle
}
