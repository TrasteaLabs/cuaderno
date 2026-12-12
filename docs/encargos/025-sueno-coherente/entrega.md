# 025 · Entrega

10/12/2026 · en `main` (00e9255) · vuelta atrás: etiqueta `antes-025` · estable: 2.21.0 (12/12/2026)

## Qué hace ahora
Lo que la app propone sobre el sueño sale del rato que lleva sin dormir: «Próxima siesta en 60–80 min» o «Noche en…», con «suele aguantar 1 h 15 – 1 h 35 sin dormir» debajo, comparado con lo que ha aguantado estos días a esa misma hora. Si el rango sale ancho, no hay días suficientes o falta algo por apuntar, calla y dice solo «Lleva sin dormir». Lo sombreado en el arco, la cuenta atrás, el widget y la notificación dicen la misma hora. Noche y siesta se deciden al leer, mirando el día (el trozo de las 05:30 es de la noche y la siesta corta de las 19:30 es siesta), igual en todas las pantallas, sin tocar lo guardado. Es la decisión D111.

## Cómo verlo
1. Con la versión que salga con esto, abrir Hoy despierta tras una siesta: la cuenta atrás y la línea de debajo.
2. Tocar el arco (Sueño de hoy): la franja sombreada es la misma hora; el widget y la notificación dicen «siesta hacia» esa hora.
3. Sin datos de nadie, en «Cuaderno dev» o la web de desarrollo: `await __demo.sleepProfile('dos-meses')` (también `cinco-meses`, `diez-meses`, `ano-y-medio`).

Capturas: `sueno-de-hoy-dos-meses.jpg`, `hoy-dos-meses.jpg` (navegador, perfil de dos meses) y `notificacion-emulador.jpg` (la notificación fija en el emulador, con la misma hora que la app).

## Comprobado
- `check`: «Tests 2955 passed (2955)» · «Decisiones: 111 en 11 archivos, todas en el índice.» Tests de Java (`testDebugUnitTest`) en verde.
- Tests nuevos: coherencia con los cuatro perfiles inventados (`sleepCoherence.test.ts`; 20 fallaban antes del cambio), noche y siesta al leer (`sleepKinds.test.ts`), el centro del arco (`arcStatus.test.ts`) y el widget tras «Se ha despertado» (`widgetTaps.test.ts`).
- En el navegador: perfil de dos meses («Próxima siesta en 10–30 min», franja 13:06–13:28) y de diez meses (85–95 min).
- En el emulador con la APK `perf`: la notificación dice «siesta hacia 13:06–13:28 · desde las 11:52», igual que la app; con la siesta en marcha no lleva hora; tras «Se ha despertado», al abrir la app, «siesta hacia 13:18–13:44», igual que «Próxima siesta en 70–95 min».
- Revisión: `becario:revisor`, LISTO sin bloqueantes; `revisor-de-diseno`. Arreglado tras la revisión:
  - Una noche entera seguida de un hueco sin apuntar caía en la regla de la hora (ahora manda la madrugada).
  - El widget podía volver a decir la hora vieja tras «Se ha dormido» y «Se ha despertado» sin la app de por medio: ahora no dice nada hasta que se repinta.
  - El día más antiguo de cada página del Diario y la hoja del sueño leían una madrugada sin su noche.
  - «suele aguantar…» con la misma forma que la cuenta atrás y en dos líneas parejas que no mueven el interruptor.

## Pendiente
- Del usuario: mirar un par de días si lo que propone cuadra con lo que hace de verdad el bebé de la familia (en ESTADO).
- En el móvil real (el emulador no lo ve): el widget de la pantalla de inicio no se colocó; se comprobó la notificación fija, que sale del mismo estado. El repintado sin pantalla tras un toque se cubrió con un test: en el emulador ese modo lee el cuaderno real, no el de prueba.
- Para más adelante:
  - El formulario de edición dice «Se guardará como siesta» por la hora (lo guardado), aunque la app lo lea como parte de la noche. Habría que decir lo que se lee o quitar la frase.
  - El resumen de un registro suelto y lo que lee el asistente de un registro suelto enseñan el `kind` guardado.

## Decisiones tomadas por el camino
- Despertar corto de 45 min, no 60: con 60, la primera siesta de un bebé de dos meses que aguanta una hora despierto se leía como noche.
- Reglas añadidas para que los cuatro perfiles salgan bien: lo que toca la madrugada es noche si empezó desde las 16:00; al acostarse, noche si llega a las 23:00 o dura 2 h 30; si el sueño siguiente empieza más de 8 h después, la regla de la hora.
- El generador de perfiles vive en `src/dev/` y no en `src/test/`, porque lo usa `__demo`.
- El bloque 1 entró con los demás: sus tests fallaban hasta tener el cambio, y el `check` no deja hacer commit en rojo.
- El test dorado del Diario cambió solo en las etiquetas de noche y siesta de esos días, por la lectura nueva.

## Quién hizo qué
| Bloque | Quién | Modelo |
|---|---|---|
| 1 · Perfiles y tests | construcción | Opus |
| 2 · Noche y siesta al leer | construcción | Opus |
| 3 · Lo que propone | construcción | Opus |
| 4 · Pantallas y widget | construcción | Opus |
| 5 · Documentación | construcción (no rutinario: D111 necesitaba lo decidido en la sesión) | Opus |
| Revisión | `becario:revisor` y `revisor-de-diseno` | Opus y Sonnet |

Reparto por modelo (de `consumo.py`, últimos 2 días, todo el proyecto): opus 72 %, fable 23 %, sub-haiku 2 %, sub-opus 2 %, sub-sonnet 1 %; esta sesión, unos 6 M · Uso semanal: 38 % → 42 %
