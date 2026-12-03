/**
 * Regla de cada alimento para el «mapa» de Alimentación (MEJ-06). No añade información nueva: ordena
 * en cuatro niveles lo que ya dicen las cautelas verificadas de feeding.json (campo `caution`, con
 * sus fuentes) y la lista de «qué evitar». El texto que se enseña es siempre esa cautela.
 *
 * - libre: desde el inicio de la alimentación complementaria (~6 meses), sin nada especial.
 * - preparar: desde el inicio, pero con una forma de prepararlo (cocido, cortado, molido, bien hecho).
 * - limitar: se puede, con moderación o sin que sustituya a otra cosa.
 * - evitar: todavía no; `until` = edad en meses desde la que deja de aplicarse, `then` = nivel después.
 *
 * Revisado el 2026-10-09 contra feeding.json (alimentacion.md) y el 2026-10-11 contra los motivos de
 * feedingPrep.json (A2): «preparar» es solo para lo que tiene una línea propia de atragantamiento o de
 * preparación; el gluten, la etiqueta o la edad de los lácteos ya no cuentan como «prepararlo» (lo
 * comprueba un test). Lo que no aparece aquí es «libre».
 */
export type FoodLevel = 'libre' | 'preparar' | 'limitar' | 'evitar'

export interface FoodRule {
  level: FoodLevel
  until?: number
  then?: Exclude<FoodLevel, 'evitar'>
}

const evitar = (until: number, then: FoodRule['then'] = 'libre'): FoodRule => ({ level: 'evitar', until, then })
const preparar: FoodRule = { level: 'preparar' }
const limitar: FoodRule = { level: 'limitar' }

export const FOOD_RULES: Record<string, FoodRule> = {
  // Azúcares libres: la miel (botulismo hasta el año) y el zumo (AAP: no antes del año) son también
  // azúcares libres, y la guía de 12-23 meses dice evitarlos «hasta al menos los 2 años» (ver AVOID_LINKS).
  miel: evitar(24, 'limitar'),
  zumo: evitar(24, 'limitar'),
  // No antes del año
  sal: evitar(12, 'limitar'),
  'caldo-pastilla': evitar(12, 'limitar'),
  espinacas: evitar(12, 'limitar'),
  acelgas: evitar(12, 'limitar'),
  borraja: evitar(12),
  'jamon-serrano': evitar(12, 'limitar'),
  'jamon-cocido': evitar(12, 'limitar'),
  embutidos: evitar(12, 'limitar'),
  salchichas: evitar(12, 'preparar'),
  cacao: evitar(12, 'limitar'),
  galletas: evitar(12, 'limitar'),
  bolleria: evitar(12, 'limitar'),
  // Más adelante
  azucar: evitar(24, 'limitar'),
  caramelos: evitar(60, 'limitar'),
  'bebida-arroz': evitar(60, 'limitar'),
  palomitas: evitar(72, 'preparar'),
  'atun-rojo': evitar(120, 'limitar'),
  'pez-espada': evitar(120, 'limitar'),
  cazon: evitar(120, 'limitar'),
  lucio: evitar(120, 'limitar'),
  // Con preparación especial
  zanahoria: preparar,
  manzana: preparar,
  'tomate-cherry': preparar,
  melocoton: preparar,
  albaricoque: preparar,
  ciruela: preparar,
  uva: preparar,
  cereza: preparar,
  arandano: preparar,
  sandia: preparar,
  pina: preparar,
  datil: preparar,
  pasas: preparar,
  aceitunas: preparar,
  guisantes: preparar,
  sardina: preparar,
  gamba: preparar,
  mejillon: preparar,
  almeja: preparar,
  huevo: preparar,
  'huevo-codorniz': preparar,
  pan: preparar,
  'queso-moho': preparar,
  cacahuete: preparar,
  'crema-cacahuete': preparar,
  almendra: preparar,
  nuez: preparar,
  avellana: preparar,
  anacardo: preparar,
  pistacho: preparar,
  pinon: preparar,
  sesamo: preparar,
  'pipas-girasol': preparar,
  // Atragantamiento por la forma (CDC, AAP: A1)
  'maiz-dulce': preparar,
  fresa: preparar,
  alubias: preparar,
  garbanzos: preparar,
  habas: preparar,
  'queso-curado': preparar,
  // Ampliación del catálogo (A7, 19/10/2026): hueso, pepitas o forma, y el marisco bien cocinado
  frambuesa: preparar,
  mora: preparar,
  nectarina: preparar,
  paraguaya: preparar,
  papaya: preparar,
  chirimoya: preparar,
  nispero: preparar,
  membrillo: preparar,
  langostino: preparar,
  berberecho: preparar,
  salmorejo: preparar,
  // Con moderación
  'leche-vaca': limitar,
  'leche-cabra': limitar,
  arroz: limitar,
  'tortitas-arroz': limitar,
  'atun-lata': limitar,
  // Contenido medio en mercurio, como el atún en lata (AESAN)
  rape: limitar,
  rodaballo: limitar,
  salmonete: limitar,
  'bebida-soja': limitar,
  'bebida-almendra': limitar,
  'bebida-avena': limitar,
}

/**
 * Entradas de «qué evitar» (feeding.avoid, por su nombre) que explican la regla de un alimento cuando
 * su propia cautela no basta: por ejemplo, por qué la miel sigue en «todavía no» después del año.
 */
export const AVOID_LINKS: Record<string, string[]> = {
  miel: ['Miel (también en cereales o galletas)', 'Azúcar añadido y alimentos azucarados'],
  zumo: ['Zumos de fruta', 'Azúcar añadido y alimentos azucarados'],
}

/** Alimentos ricos en hierro, a priorizar al empezar (consenso AEP/OMS/ESPGHAN en feeding.json). */
export const IRON_GROUPS = new Set(['carne', 'legumbre', 'huevo', 'pescado'])
export const IRON_EXTRA = new Set(['cereales-infantiles'])
