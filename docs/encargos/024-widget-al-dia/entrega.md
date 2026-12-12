# 024 · Entrega

04/12/2026 · en `main` (0357554) · vuelta atrás: etiqueta `antes-024` · estable: 2.21.0 (12/12/2026)

## Qué hace ahora
Con la sincronización conectada, el móvil Android mira la carpeta de Drive cada 15 minutos aunque la app esté cerrada. Si la otra persona ha apuntado algo, lo baja (solo los registros, nunca fotos), lo junta con el cuaderno y vuelve a pintar el widget y la notificación del sueño: si en el otro móvil empieza una siesta, el widget pasa a «dormida» con su hora en un rato (hasta unos 15 minutos). Si algo se tocó en el widget, también lo sube. Al abrir la app, ella trae las fotos que falten y lo deja todo igual que si lo hubiera bajado sola. Es la decisión D110.

## Cómo verlo
1. Instalar la versión que salga con esto en el Android y tener la sincronización conectada.
2. Cerrar la app. En el otro móvil (el iPhone), empezar o terminar un sueño.
3. En un rato (hasta ~15 min; más con el móvil en reposo), el widget y la notificación del sueño cambian solos.

Captura: `noche-desde-el-otro.png` (la notificación del emulador con la app cerrada, tras empezar la noche en el navegador).

## Comprobado
- `check`: «Tests 2903 passed (2903)» · «Decisiones: 110 en 11 archivos, todas en el índice.»
- Tests nuevos: `pullInBackground` con dos móviles (llega lo del otro; la app al abrirse queda igual y no devuelve nada; fallo a mitad sin adelantar el cursor; límite de paquetes por vuelta; lápidas; registro con foto sin la foto, que trae la app; bytes de lo borrado que quita la app; sin sincronizar, otra carpeta, versión más nueva; la app abierta a mitad) y el modo «al día» de la página sin pantalla (`src/headless/run.test.ts`).
- En el emulador con «Cuaderno dev» y la nube falsa, con el navegador como el otro móvil y la app cerrada del todo: el trabajo 6702 forzado bajó el despertar («Sin dormir desde las 18:40») y la noche («Noche desde las 18:41»); con la app delante no hizo nada; al desconectar la sincronización desapareció y al conectar volvió; tras reiniciar el emulador seguía programado y **corrió solo, sin forzarlo**, a los 15 min, y bajó el final de la noche. Un toque en la notificación subió el sueño al navegador y volvió a programar el de 15 min, que se había quitado a mano. Al abrir la app: mismos registros por tipo que el navegador y su vuelta trajo 0 y subió 0.
- Revisión: `becario:revisor`, LISTO sin bloqueantes; `revisor-de-datos`, cumple las ocho invariantes. Arreglado tras la revisión:
  - Si una vuelta bajaba la ficha de una foto del otro y se cortaba antes de subir, las siguientes dejaban de subir lo del widget hasta abrir la app: ahora la subida sin pantalla solo manda lo escrito en este móvil.
  - Si se abre la app mientras baja, ya no se fusiona nada: lo hace ella.
  - Detener la app a la fuerza borraba el trabajo de 15 min hasta abrirla: ahora cualquier vuelta sin pantalla (también la de un toque) lo vuelve a programar.
  - Sin nada nuevo, una vuelta hace una sola petición a Drive (sin derivar la clave).

## Pendiente
- **De la sesión que coordina o de quien mantiene la app**: tres líneas de `.claude/` dicen aún que el modo sin pantalla «nunca baja» (la app no deja a esta sesión tocar esa carpeta): `.claude/rules/datos-sagrados.md:16`, `.claude/rules/android-nativo.md:15` y `.claude/agents/revisor-de-datos.md:17`. El texto propuesto está en la nota `024-cambios-en-claude.md` de la carpeta de notas de la sesión.
- Del usuario, cuando salga la versión: con la app cerrada, que la otra persona apunte un sueño y ver que el widget cambia en un rato. Si en el móvil con ColorOS no cambia nunca, mirar en Ajustes › Batería que Cuaderno tenga permitida la actividad en segundo plano.
- En el móvil real (el emulador no lo ve): cuánto lo retrasa ColorOS en reposo, y si limpiar las apps recientes borra el trabajo (si pasa, vuelve al tocar el widget o abrir la app). El widget de la pantalla de inicio no se colocó en el emulador: se comprobó la notificación fija, que sale del mismo estado y del mismo repintado.
- Para más adelante:
  - «Crear la carpeta de nuevo» no reinicia los cursores (ni el de la app ni el nuevo); es lo que ya hacía la app.
  - En la web, al traer el cuaderno, la consola da «Current directory does already exist» al escribir miniaturas a la vez (`FilesystemWeb.mkdir`); no se ve en pantalla.
  - En el emulador, la hoja «Se ha levantado» de la web no terminó de subir con el panel del navegador oculto (no anima): solo afecta a las pruebas.
  - El test «guardar allí…» de `ProposalCorrect.test` volvió a fallar una vez por tiempo (con 20 s de espera ya): no es solo margen; habría que mirar qué lo frena.

## Decisiones tomadas por el camino
- Cursor propio para bajar (`sync_applied_bg`) en vez de compartir el de la app: así la app vuelve a bajar esos paquetes y hace lo que el modo sin pantalla no hace (traer fotos y quitar los bytes de lo borrado en el otro, D36). Coste: la app baja dos veces unos paquetes pequeños.
- Se fusionan también las fichas de las fotos (no sus bytes): la app las trae sola en su vuelta.
- En el modo «al día», si la última vuelta de la app dejó un aviso que necesita a la familia (permiso de Google, carpeta, frase, versión), no se baja nada: se espera a la app.
- Como mucho 60 paquetes por vuelta (el trabajo tiene 2 min).
- Un solo `JobService` con los dos trabajos (6701 tras un toque, 6702 cada 15 min), para compartir el WebView y la regla de «nunca dos a la vez».
- El plan nombraba el modelo del móvil de casa y el cazador de casa lo paraba (el `check` de `main` estaba en rojo): ahora dice «en un móvil con ColorOS».

## Quién hizo qué
| Bloque | Quién | Modelo |
|---|---|---|
| 1 · Bajar en segundo plano | construcción | Opus |
| 2 · Modo «al día» | construcción | Opus |
| 3 · Trabajo de Android | construcción | Opus |
| 4 · Decisión y documentación | rutinario (y la construcción, lo de la revisión) | Sonnet |
| Revisión | `becario:revisor` y `revisor-de-datos` | Opus y Sonnet |

Reparto por modelo (de `consumo.py`, últimos 2 días, todo el proyecto): opus 51 %, sub-opus 29 %, fable 11 %, sub-sonnet 9 %; esta sesión, unos 3,5 M · Uso semanal: 84 % → 86 %

## Para la casa
- Una sesión lanzada desde otra no puede editar `.claude/`: si el plan pide cambiar una regla, que lo haga la sesión que coordina, o decirlo en el plan.
