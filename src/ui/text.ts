/**
 * Que una cifra no se separe de su unidad ni el día de su mes al partirse la línea (DISENO): «23 oct», «2 años»,
 * «9,6 kg», «PC 45,9». Tampoco la cifra que cierra un trozo de lo que la nombra: el número de una dosis
 * («Varicela 2,») ni el año de su mes («oct 2025», «de 2026»).
 */
const NBSP = String.fromCharCode(0xa0)
export const keep = (s: string) => s.replace(/(\d|PC) /g, `$1${NBSP}`).replace(/(\p{L}) (\d+)(?=,|\s·|$)/gu, `$1${NBSP}$2`)

/** Lo que sigue a «No se ha podido leer…» en cualquier pantalla: los datos están bien y qué se hace. */
export const READ_FAILED = 'Vuestros datos no se han tocado: cerrad la app y volved a abrirla.'
