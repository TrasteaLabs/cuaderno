# 023 · Entrega

03/12/2026 · en `main` (2968e50) · vuelta atrás: etiqueta `antes-023`

## Qué hace ahora
La app es la misma para la familia: mismas pantallas, textos y datos. Por dentro lleva menos: unas 330 líneas de código menos, unas 170 piezas que se ofrecían a todo el código y solo usaba su propio fichero, funciones que ya nadie llamaba, un script viejo y el diálogo de impresión en A4 de Android. La APK y la web pesan unos 100 KB menos (las fuentes de reserva que ningún navegador pedía). Y el `check` vigila desde ahora que no vuelva a quedar código sin uso (`check:sobras`, con knip).

## Cómo verlo
1. Instalar la próxima beta: se ve y se usa igual que la 2.19.0-beta.1.
2. `npm run check:sobras` no encuentra nada que sobre (corre dentro de `npm run check`).

Capturas (fuera del repo, en `entregas/023/`): `antes/` y `despues/` con las 57 pantallas en claro y oscuro, y las hojas `despues/hoja-claro.png` y `despues/hoja-oscuro.png`.

## Comprobado
- `check`: «Tests 2881 passed (2881)» · «Decisiones: 109 en 11 archivos, todas en el índice.» (137 s; antes, 147 s)
- Capturas antes y después comparadas píxel a píxel en el emulador con la compilación `perf`: solo cambian el reloj, la hora del formulario, la predicción de la siesta (depende de la hora) y la vista de la cámara.
- Números (antes → después): código de `src/` sin tests 77 040 → 76 708 líneas; Java 3 572 → 3 548; web 3,64 → 3,54 MB y 58 → 55 ficheros; APK `perf` 16,54 → 16,44 MB; arranque en frío (mediana de 5) 877 → 764 ms; fotogramas lentos al desplazar Hoy 0,9 → 0,0 % y Diario 0,1–2,2 → 0,2–2,6 % (ruido del emulador: en A/B seguidos, igual).
- A mano en el emulador: apuntar un sueño y un alimento nuevo (con «¿Cómo le sentó?» y «¿Le gustó?»), abrir una foto, el PDF de un álbum y abrirlo en el visor. En la web (`npm run dev`): alta desde cero, sincronizar con la nube falsa y traer ese cuaderno en otro navegador desde el alta, traer una copia desde el alta, y elegir la versión nueva de la lista del GitHub falso.
- Revisión: `becario:revisor`, LISTO, sin bloqueantes; arreglado: la regla de diseño decía que `tokenSpring` venía de `src/ui/motion.ts` (ahora, de `motion/spring.ts`). `revisor-de-datos`: sin fallos (en almacén, sincronización y actualizador solo se quitó `export`; `migrate.ts` y `crypto.ts` sin tocar).

## Pendiente
- Del usuario: nada.
- En el móvil real (el emulador no lo ve): nada que dependa de este encargo; el widget y el modo sin pantalla no se han tocado.
- Para más adelante:
  - El icono `monitor_heart` ya no lo usa ningún sitio (solo lo usaba un mapa de categorías que nadie leía); sigue en la fuente recortada porque quitarlo pide `build:fonts`.
  - `formNote` de cada alimento y `points` de los alérgenos están en el contenido pero la app no los enseña: decidir si se enseñan o se retiran (es contenido, fuera de este encargo).
  - El test «guardar allí…» de `ProposalCorrect.test` falló una vez por tiempo con el emulador abierto; pasa solo y en el `check` sin emulador.
  - Recursos de la plantilla de Capacitor sin uso aparente (`activity_main.xml`, algunos colores del tema): no se quitan sin probar el arranque en varios Android.

## Decisiones tomadas por el camino
- **Pantallas aparte (React.lazy) probado y revertido**: el trozo principal bajaba de 1,70 MB a 0,42 MB, pero el arranque en el emulador fue peor (primer pintado ~944 ms frente a ~620). El parche queda en `entregas/023/intento-pantallas-aparte.patch`.
- Se quedan las funciones que solo usan los tests cuando vigilan una regla (`versionCodeOf`, las del asistente que tocan `origin`, `cite` y `modelBlocks`, que piden probar con un modelo real si cambian).
- Caveat sigue con todos sus alfabetos: quitar el cirílico ahorraría peso, pero un nombre en otro alfabeto se vería distinto en un álbum.
- Los permisos del manifiesto se quedan todos: cada uno lo usa algo (cámara, micrófono, ubicación, avisos, widget, Drive, actualizador).

## Quién hizo qué
| Bloque | Quién | Modelo |
|---|---|---|
| 1 Medir antes | construcción | Opus |
| 2 Sobras de código y dependencias | construcción | Opus |
| 3 Scripts y documentación | construcción (pequeño, no se delegó) | Opus |
| 4 Simplificar | construcción | Opus |
| 5 Optimizar | construcción | Opus |
| 6 Android | construcción | Opus |
| 7 Medir después | construcción | Opus |
| Revisión | becario:revisor · revisor-de-datos | Opus · Sonnet |

Reparto por modelo (de `consumo.py`, últimos 2 días del proyecto): Opus 53 %, subagentes Opus 31 %, subagentes Sonnet 9 %, Fable 7 % · Uso semanal: 43 % → 51 %
