/** Qué es un percentil: comparar, sin valorar (D89). */
export const PERCENTILE_TEXT =
  'El percentil dice qué parte de los bebés sanos de su edad y sexo queda por debajo. No es una nota. Importa cómo sigue su curva, y eso lo interpreta vuestro pediatra.'

/**
 * Por qué el percentil puede no coincidir con el de la consulta (028). Lo verificado y su solidez están en
 * docs/investigacion/who-crecimiento.md («Otras curvas»). Las cifras de las curvas españolas no están en la app: sus autores
 * no permiten reproducirlas sin permiso.
 */
export const OTHER_CURVES = {
  reviewedAt: '2026-12-22',
  strength: 'consenso' as const,
  title: 'Si no coincide con el del pediatra',
  text: 'En España se usan varias curvas, como las de la OMS y las de la Fundación Orbegozo, y la misma medida da un percentil distinto en cada una. Cuaderno usa siempre las de la OMS. Preguntad en la consulta cuáles usan allí.',
  sources: [
    { title: 'Gráficas de crecimiento en España. Cuál y cómo utilizarlas', org: 'Pediatría Integral (SEPEAP)', url: 'https://www.pediatriaintegral.es/publicacion-2025-07/graficas-de-crecimiento-en-espana-cual-y-como-utilizarlas/', date: '2025' },
    { title: 'Programa de Salud Infantil y Adolescente: crecimiento físico', org: 'Junta de Andalucía', url: 'https://si.easp.es/psiaa/wp-content/uploads/2014/07/crecimiento_fisico_desarrollo_puberal.pdf', date: '2014' },
  ],
}
